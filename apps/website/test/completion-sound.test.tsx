// @vitest-environment jsdom
import React, { act, createRef } from 'react';
import { createRoot } from 'react-dom/client';
import { beforeAll, describe, expect, it, vi } from 'vitest';

beforeAll(() => {
  Object.defineProperty(globalThis, 'IS_REACT_ACT_ENVIRONMENT', {
    value: true,
    configurable: true,
  });
});
import { CompletionScreen } from '../app/components/CompletionScreen';

const sound = vi.hoisted(() => ({ prime: vi.fn(), play: vi.fn() }));
vi.mock('../app/completion-sound', () => ({
  primeCompletionSound: sound.prime,
  playCompletionSound: sound.play,
}));

async function mount(enabled: boolean) {
  const rootEl = document.createElement('div');
  document.body.append(rootEl);
  const root = createRoot(rootEl);
  await act(async () =>
    root.render(
      <CompletionScreen
        secondary={null}
        soundEnabled={enabled}
        pendingReviewCount={0}
        reviewSyncBlocked={false}
        headingRef={createRef<HTMLHeadingElement>()}
        onToday={() => {}}
        onLeague={() => {}}
        onDismissOffer={() => {}}
      />,
    ),
  );
  return {
    rootEl,
    root,
    async unmount() {
      await act(async () => root.unmount());
      rootEl.remove();
    },
  };
}

describe('completion sound control', () => {
  it('autoplays once when enabled; replay retriggers the visual and sound', async () => {
    const ui = await mount(true);
    expect(sound.play).toHaveBeenCalledTimes(1);
    const art = ui.rootEl.querySelector('.completion-art');
    await act(async () =>
      (ui.rootEl.querySelector('.completion-replay') as HTMLButtonElement).click(),
    );
    expect(sound.play).toHaveBeenCalledTimes(2);
    expect(sound.prime).toHaveBeenCalledTimes(1);
    expect(ui.rootEl.querySelector('.completion-art')).not.toBe(art);
    await ui.unmount();
  });
  it('never autoplays or exposes replay when disabled', async () => {
    sound.play.mockClear();
    sound.prime.mockClear();
    const ui = await mount(false);
    expect(sound.play).not.toHaveBeenCalled();
    expect(ui.rootEl.querySelector('.completion-replay')).toBeNull();
    await ui.unmount();
  });
});
