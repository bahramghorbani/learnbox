import { createElement, createRef } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
vi.mock('../app/components/LeagueArt', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../app/components/LeagueArt')>()),
  TierCrest: () => createElement('span', { 'aria-hidden': true }, 'crest'),
}));
import { CompletionScreen, type CompletionSecondary } from '../app/components/CompletionScreen';
import type { LeagueData } from '../app/components/LeagueScreen';
import { completionOfferChannelVerified } from '../lib/completion-offer-channel';

function data(state: LeagueData['league']['state']): LeagueData {
  return {
    xp: {
      total: 320,
      level: 2,
      levelFloorXp: 100,
      nextLevelXp: 400,
      weekly: 90,
      today: 20,
      todayReviewXp: 20,
      dailyReviewCap: 800,
    },
    badges: [],
    league: {
      state,
      weekStart: '2026-12-12',
      endsAt: '2026-12-18',
      tier: 0,
      promotionSlots: 3,
      me: state === 'live' ? { rank: 8, gapToNext: 30, zone: 'safe' } : null,
      group: [],
      global: null,
    },
  };
}
function html(secondary: CompletionSecondary, soundEnabled = true) {
  return renderToStaticMarkup(
    createElement(CompletionScreen, {
      secondary,
      soundEnabled,
      detail: 'پاسخ ثبت شد',
      pendingReviewCount: 0,
      reviewSyncBlocked: false,
      headingRef: createRef<HTMLHeadingElement>(),
      onToday: () => {},
      onLeague: () => {},
      onDismissOffer: () => {},
    }),
  );
}

describe('completion scenarios', () => {
  it('never shows Bobo and shows a real live league position without an offer', () => {
    const markup = html({ kind: 'league', data: data('live') });
    expect(markup).toContain('رتبهٔ ۸');
    expect(markup).toContain('۳۰ امتیاز تا رتبهٔ بالاتر');
    expect(markup).not.toContain('دیدن بسته‌ها');
    expect(markup).not.toContain('bobo');
    expect(markup).toContain('بازگشت به امروز');
  });
  it('forming has no invented rank; opted-out and errors have no league card', () => {
    expect(html({ kind: 'league', data: data('forming') })).toContain('در حال شکل‌گیری');
    expect(html({ kind: 'league', data: data('forming') })).not.toContain('رتبهٔ');
    expect(html({ kind: 'league', data: data('opted_out') })).not.toContain('completion-secondary');
    expect(html(null)).not.toContain('completion-secondary');
  });
  it('offer replaces the league; sound preference removes replay', () => {
    const markup = html(
      { kind: 'offer', checkoutUrl: 'https://checkout.learnboxapp.com/checkout' },
      false,
    );
    expect(markup).toContain('دیدن بسته‌ها');
    expect(markup).not.toContain('دیدن جدول لیگ');
    expect(markup).not.toContain('دیدن دوباره');
    expect(markup).toContain('بستهٔ رایگان تو همچنان در دسترس است');
    expect(html(null)).toContain('دیدن دوباره');
  });
  it('never enables the shared-origin Myket/native commercial channel by configuration', () => {
    expect(completionOfferChannelVerified()).toBe(false);
  });
});
