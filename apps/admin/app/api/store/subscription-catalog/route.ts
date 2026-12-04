import { getAdminContentPacksServer } from '../../../../lib/server/admin-content-packs-server';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(request: Request) {
  const server = getAdminContentPacksServer();
  if (!server.enabled)
    return new Response('Not found', { status: 404, headers: { 'Cache-Control': 'no-store' } });
  return server.subscriptionCatalog.GET(request);
}

export async function POST(request: Request) {
  const server = getAdminContentPacksServer();
  if (!server.enabled)
    return new Response('Not found', { status: 404, headers: { 'Cache-Control': 'no-store' } });
  return server.subscriptionCatalog.POST(request);
}
