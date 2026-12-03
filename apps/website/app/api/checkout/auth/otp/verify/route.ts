import { handleOtpVerification } from '../../../../../../lib/otp-http';
import { otpHttpDependenciesFromEnvironment } from '../../../../../../lib/otp-runtime';
import { guardCheckoutMutation } from '../../../../../../lib/checkout-boundary';
import {
  createCheckoutSession,
  serializeCheckoutSessionCookie,
} from '../../../../../../lib/checkout-session';

export const runtime = 'nodejs';

export async function POST(request: Request): Promise<Response> {
  const rejected = guardCheckoutMutation(request);
  if (rejected) return rejected;
  const dependencies = otpHttpDependenciesFromEnvironment(process.env, {
    createSession: createCheckoutSession,
    purpose: 'checkout_sign_in',
    serializeSessionCookie: serializeCheckoutSessionCookie,
    guardMutation: guardCheckoutMutation,
  });
  if (!dependencies)
    return Response.json(
      { error: 'otp_unavailable' },
      { status: 503, headers: { 'cache-control': 'no-store' } },
    );
  return handleOtpVerification(request, dependencies);
}
