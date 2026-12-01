import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { runInNewContext } from 'node:vm';
import { describe, expect, it, vi } from 'vitest';

const source = readFileSync(resolve(process.cwd(), 'public/sw.js'), 'utf8');

function offlineWorker() {
  const handlers = new Map<string, (event: unknown) => void>();
  const stored = new Map<string, Map<string, Response>>();
  const cacheFor = (name: string) => {
    if (!stored.has(name)) stored.set(name, new Map());
    return {
      match: vi.fn(async (request: { url: string } | string) =>
        stored
          .get(name)!
          .get(typeof request === 'string' ? request : request.url)
          ?.clone(),
      ),
      put: vi.fn(async (request: { url: string }, response: Response) => {
        stored.get(name)!.set(request.url, response);
      }),
    };
  };
  const caches = {
    open: vi.fn(async (name: string) => cacheFor(name)),
    match: vi.fn(async (request: { url: string } | string) => {
      for (const name of stored.keys()) {
        const response = await cacheFor(name).match(request);
        if (response) return response;
      }
      return undefined;
    }),
  };
  const network = vi.fn(async () => {
    throw new TypeError('offline');
  });
  runInNewContext(source, {
    URL,
    Response,
    caches,
    fetch: network,
    self: {
      location: { origin: 'https://learnbox.example' },
      addEventListener: (name: string, handler: (event: unknown) => void) =>
        handlers.set(name, handler),
    },
  });
  async function fetchThroughWorker(
    path: string,
    init: { method?: string; authorization?: boolean; mode?: string } = {},
  ) {
    const request = {
      url: new URL(path, 'https://learnbox.example').href,
      method: init.method ?? 'GET',
      mode: init.mode ?? 'cors',
      headers: new Headers(init.authorization ? { Authorization: 'Bearer synthetic' } : {}),
    };
    let handled: Promise<Response> | undefined;
    handlers.get('fetch')!({
      request,
      respondWith: (response: Promise<Response>) => {
        handled = response;
      },
    });
    return handled ?? network();
  }
  return { stored, caches, fetchThroughWorker };
}

describe('service worker offline read boundary (executed worker)', () => {
  it.each([
    ['/api/content-media/subscription-test/image', {}],
    ['/api/learner/cards', {}],
    ['/_next/image?url=%2Fapi%2Fcontent-media%2Ftest%2Fimage', {}],
    ['https://unrelated.example/icons/test.png', {}],
    ['/images/private-fixture.png', { authorization: true }],
  ] as const)(
    'never reuses a legacy cached protected/non-public response: %s',
    async (path, init) => {
      const worker = offlineWorker();
      worker.stored.set(
        'synthetic-legacy-cache',
        new Map([
          [
            new URL(path, 'https://learnbox.example').href,
            new Response('synthetic protected bytes'),
          ],
        ]),
      );
      await expect(worker.fetchThroughWorker(path, init)).rejects.toThrow('offline');
      expect(worker.caches.match).not.toHaveBeenCalled();
      expect(worker.caches.open).not.toHaveBeenCalled();
    },
  );

  it('still serves the current public shell cache while offline', async () => {
    const worker = offlineWorker();
    const version = source.match(/CACHE_PREFIX\}v(\d+)/)![1];
    worker.stored.set(
      `learnbox-public-shell-v${version}`,
      new Map([
        ['https://learnbox.example/images/bobo/recovery-v2.png', new Response('public mascot')],
        ['/offline.html', new Response('public offline page')],
      ]),
    );
    expect(await (await worker.fetchThroughWorker('/images/bobo/recovery-v2.png')).text()).toBe(
      'public mascot',
    );
    expect(
      await (await worker.fetchThroughWorker('/unavailable', { mode: 'navigate' })).text(),
    ).toBe('public offline page');
  });

  it('does not read an unrelated cache even for a public-looking path', async () => {
    const worker = offlineWorker();
    worker.stored.set(
      'synthetic-other-cache',
      new Map([
        ['https://learnbox.example/images/stale.png', new Response('unrelated stale data')],
      ]),
    );
    expect((await worker.fetchThroughWorker('/images/stale.png')).type).toBe('error');
  });
});
