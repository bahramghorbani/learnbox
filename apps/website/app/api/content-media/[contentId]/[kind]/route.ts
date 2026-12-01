import path from 'node:path';
import { accessSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import { NextResponse } from 'next/server';
import { authenticateLearner } from '../../../../../lib/learner-auth';
import { readPublishedCardMedia } from '../../../../../lib/published-card-media';
import {
  canLearnerAccessStartContentId,
  readLearnerStartContentAccess,
} from '../../../../../lib/published-start-card';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const validContentId = /^[a-z0-9-]+$/;
const validKinds = new Set(['image', 'word-audio', 'sentence-audio']);

function contentBase(): string {
  // In standalone mode, process.cwd() is /app/apps/website/
  // Content lives at /app/content/ (copied by Dockerfile)
  // Walk up from cwd to find the content directory
  let dir = process.cwd();
  for (let i = 0; i < 5; i++) {
    const candidate = path.join(dir, 'content', 'packs', 'learnbox-start');
    try {
      accessSync(candidate);
      return candidate;
    } catch {
      dir = path.dirname(dir);
    }
  }
  // Fallback: absolute path for Docker production
  return '/app/content/packs/learnbox-start';
}

async function tryReadFile(candidates: string[]): Promise<{ data: Buffer; ext: string } | null> {
  for (const filePath of candidates) {
    try {
      const data = await readFile(filePath);
      const ext = path.extname(filePath).slice(1);
      return { data, ext };
    } catch {
      // not found — try next
    }
  }
  return null;
}

const mimeTypes: Record<string, string> = {
  jpg: 'image/jpeg',
  png: 'image/png',
  webp: 'image/webp',
  mp3: 'audio/mpeg',
};

export async function GET(
  req: Request,
  context: { params: Promise<{ contentId: string; kind: string }> },
): Promise<NextResponse> {
  // SECURITY: vocabulary/card content is protected — requires valid authenticated session
  const session = await authenticateLearner(req);
  if (!session) {
    return NextResponse.json(
      { error: 'unauthorized' },
      {
        status: 401,
        headers: { 'cache-control': 'no-store', 'www-authenticate': 'Cookie' },
      },
    );
  }

  const { contentId, kind } = await context.params;

  if (!validContentId.test(contentId) || !validKinds.has(kind)) {
    return NextResponse.json({ error: 'not found' }, { status: 404 });
  }

  let cacheControl = 'private, max-age=31536000, immutable';
  try {
    // Keep the flag-off path unchanged; temporary rights must not populate a fresh HTTP cache.
    let allowed: boolean;
    if (process.env.LEARNBOX_SUBSCRIPTION_ACCESS_ENABLED === 'true') {
      const access = await readLearnerStartContentAccess(contentId, session.subject);
      allowed = access.allowed;
      if (!access.lasting) cacheControl = 'private, no-store';
    } else {
      allowed = await canLearnerAccessStartContentId(contentId, session.subject);
    }
    if (!allowed)
      return NextResponse.json(
        { error: 'not found' },
        { status: 404, headers: { 'Cache-Control': 'no-store' } },
      );
  } catch {
    // Never expose a file when publication cannot be verified.
    return NextResponse.json(
      { error: 'unavailable' },
      { status: 503, headers: { 'Cache-Control': 'no-store' } },
    );
  }

  const base = contentBase();
  let candidates: string[];

  if (kind === 'image') {
    const imgDir = path.join(base, 'images');
    candidates = [
      path.join(imgDir, `${contentId}-image-v2.webp`),
      path.join(imgDir, `${contentId}-image-v1.webp`),
      path.join(imgDir, `${contentId}-image-v2.jpg`),
      path.join(imgDir, `${contentId}-image-v1.jpg`),
      path.join(imgDir, `${contentId}-image-v1.png`),
    ];
  } else {
    const suffix = kind === 'word-audio' ? 'word-audio' : 'sentence-audio';
    const audioDir = path.join(base, 'audio');
    candidates = [
      path.join(audioDir, `${contentId}-${suffix}-v2.mp3`),
      path.join(audioDir, `${contentId}-${suffix}-v1.mp3`),
    ];
  }

  const result = await tryReadFile(candidates);
  if (!result) {
    // Not a Starter file: Admin-generated packs serve the media pinned at publication from the
    // database, behind the same per-learner access check above. Never a public URL.
    let stored: Awaited<ReturnType<typeof readPublishedCardMedia>>;
    try {
      stored = await readPublishedCardMedia(
        contentId,
        kind === 'image' ? 'image' : kind === 'word-audio' ? 'word_audio' : 'sentence_audio',
      );
    } catch {
      return NextResponse.json(
        { error: 'unavailable' },
        { status: 503, headers: { 'Cache-Control': 'no-store' } },
      );
    }
    if (!stored) return NextResponse.json({ error: 'not found' }, { status: 404 });
    return new NextResponse(new Uint8Array(stored.bytes), {
      status: 200,
      headers: {
        'Content-Type': stored.mediaType,
        // Preserve the legacy free/permanent policy; temporary-only access is no-store.
        // Existing unversioned-URL cache entries are not revoked by a new response header.
        'Cache-Control': cacheControl,
        'X-Content-Type-Options': 'nosniff',
      },
    });
  }

  const contentType = mimeTypes[result.ext] ?? 'application/octet-stream';
  return new NextResponse(new Uint8Array(result.data), {
    status: 200,
    headers: {
      'Content-Type': contentType,
      // Preserve lasting-right behavior; temporary access must not create a reusable cache entry.
      // A new header cannot remove bytes already cached under this historical URL.
      'Cache-Control': cacheControl,
    },
  });
}
