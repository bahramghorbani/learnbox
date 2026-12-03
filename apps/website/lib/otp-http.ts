import { guardMutation } from './mutation-guard';
import { inactivityWindowSeconds } from './server-session';
import type { WebLearnerIdentityOutcome } from './web-identity';

type OtpPurpose = 'sign_in' | 'checkout_sign_in';

type RequestChallengeInput = {
  phoneE164: string;
  clientIpHash: string;
  purpose: OtpPurpose;
};

type RequestChallengeOutcome =
  | {
      status: 'created';
      challengeId: string;
      expiresAt: Date;
      resendAvailableAt: Date;
    }
  | { status: 'rate_limited'; scope: 'phone' | 'ip'; retryAfterMs: number };

type VerifyChallengeInput = {
  challengeId: string;
  code: string;
  purpose: OtpPurpose;
};

type ResolveSessionSubjectInput = {
  phoneE164: string;
  phoneHash: string;
};

type VerifyChallengeOutcome = { status: 'verified'; phoneHash: string } | { status: 'rejected' };

export type OtpHttpDependencies = {
  hashClientIp(clientIp: string): string;
  requestChallenge(input: RequestChallengeInput): Promise<RequestChallengeOutcome>;
  verifyChallenge(input: VerifyChallengeInput): Promise<VerifyChallengeOutcome>;
  resolveSessionSubject(input: ResolveSessionSubjectInput): Promise<WebLearnerIdentityOutcome>;
  createSession(subject: string): string;
  purpose?: OtpPurpose;
  serializeSessionCookie?(token: string, request: Request): string;
  guardMutation?(request: Request): Response | null;
};

const jsonHeaders = {
  'cache-control': 'no-store',
  'content-type': 'application/json; charset=utf-8',
};

export async function handleOtpRequest(
  request: Request,
  dependencies: OtpHttpDependencies,
): Promise<Response> {
  const rejected = dependencies.guardMutation
    ? dependencies.guardMutation(request)
    : guardMutation(request, { method: 'POST' });
  if (rejected) return rejected;

  const body = await readJsonObject(request);
  const phoneE164 = normalizeIranianPhone(body?.phone);
  const clientIp = readClientIp(request);
  if (!phoneE164 || !clientIp) return jsonResponse({ error: 'request_invalid' }, 400);

  try {
    const outcome = await dependencies.requestChallenge({
      phoneE164,
      clientIpHash: dependencies.hashClientIp(clientIp),
      purpose: dependencies.purpose ?? 'sign_in',
    });
    if (outcome.status === 'rate_limited') {
      return jsonResponse({ error: 'request_limited' }, 429, {
        'retry-after': String(Math.ceil(outcome.retryAfterMs / 1000)),
      });
    }
    return jsonResponse(
      {
        challengeId: outcome.challengeId,
        expiresAt: outcome.expiresAt.toISOString(),
        resendAvailableAt: outcome.resendAvailableAt.toISOString(),
      },
      201,
    );
  } catch {
    return jsonResponse({ error: 'delivery_unavailable' }, 503);
  }
}

export async function handleOtpVerification(
  request: Request,
  dependencies: OtpHttpDependencies,
): Promise<Response> {
  const rejected = dependencies.guardMutation
    ? dependencies.guardMutation(request)
    : guardMutation(request, { method: 'POST' });
  if (rejected) return rejected;

  const body = await readJsonObject(request);
  const challengeId = typeof body?.challengeId === 'string' ? body.challengeId : '';
  const phoneE164 = normalizeIranianPhone(body?.phone);
  const code = normalizeDigits(body?.code);
  if (!phoneE164 || !/^[a-zA-Z0-9_-]{16,128}$/.test(challengeId) || !/^\d{5}$/.test(code)) {
    return jsonResponse({ error: 'verification_failed' }, 400);
  }

  try {
    const outcome = await dependencies.verifyChallenge({
      challengeId,
      code,
      purpose: dependencies.purpose ?? 'sign_in',
    });
    if (outcome.status !== 'verified') {
      return jsonResponse({ error: 'verification_failed' }, 400);
    }

    const identity = await dependencies.resolveSessionSubject({
      phoneE164,
      phoneHash: outcome.phoneHash,
    });
    // A suspended account is told so, with its own code and status: the OTP was correct, and
    // pretending otherwise would send a learner round the sign-in loop forever. No session is
    // issued, so this is the sign-in half of the same server-side suspension the authenticated
    // request path enforces (M3.1).
    if (identity.status === 'suspended') return jsonResponse({ error: 'account_suspended' }, 403);
    if (identity.status !== 'ok') return jsonResponse({ error: 'verification_failed' }, 400);

    const token = dependencies.createSession(identity.userId);
    const cookie = dependencies.serializeSessionCookie
      ? dependencies.serializeSessionCookie(token, request)
      : serializeSessionCookie(token, request);
    return new Response(null, {
      status: 204,
      headers: { 'cache-control': 'no-store', 'set-cookie': cookie },
    });
  } catch {
    return jsonResponse({ error: 'verification_unavailable' }, 503);
  }
}

async function readJsonObject(request: Request): Promise<Record<string, unknown> | null> {
  try {
    const value: unknown = await request.json();
    return value !== null && typeof value === 'object' && !Array.isArray(value)
      ? (value as Record<string, unknown>)
      : null;
  } catch {
    return null;
  }
}

function normalizeIranianPhone(value: unknown): string | null {
  const digits = normalizeDigits(value).replace(/\D/g, '');
  const national = digits.startsWith('0') ? digits.slice(1) : digits;
  return /^9\d{9}$/.test(national) ? `+98${national}` : null;
}

function normalizeDigits(value: unknown): string {
  if (typeof value !== 'string') return '';
  return value
    .replace(/[۰-۹]/g, (digit) => String('۰۱۲۳۴۵۶۷۸۹'.indexOf(digit)))
    .replace(/[٠-٩]/g, (digit) => String('٠١٢٣٤٥٦٧٨٩'.indexOf(digit)));
}

function readClientIp(request: Request): string | null {
  const forwarded =
    request.headers.get('x-vercel-forwarded-for') ?? request.headers.get('x-forwarded-for');
  const first = forwarded?.split(',')[0]?.trim();
  return first && first.length <= 128 ? first : null;
}

function serializeSessionCookie(token: string, request: Request): string {
  const secure = new URL(request.url).protocol === 'https:' ? '; Secure' : '';
  // Cookie lifetime follows the session inactivity window (LB-B26). It is the
  // sliding bound, not the absolute one: an active learner's cookie is re-issued
  // with a fresh window on each renewal, and the token itself still enforces the
  // 30-day absolute cap, so a long-lived cookie cannot outlive its session.
  return `learnbox_alpha_session=${token}; Path=/; Max-Age=${inactivityWindowSeconds}; HttpOnly${secure}; SameSite=Lax`;
}

function jsonResponse(
  body: Record<string, unknown>,
  status: number,
  extraHeaders: Record<string, string> = {},
): Response {
  return Response.json(body, { status, headers: { ...jsonHeaders, ...extraHeaders } });
}
