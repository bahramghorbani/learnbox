import { NextResponse } from 'next/server';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/** Legacy learner-origin route: intentionally never offers subscription checkout. */
export async function POST(_request: Request): Promise<Response> {
  return NextResponse.json({ error: 'unavailable' }, { status: 404 });
}
