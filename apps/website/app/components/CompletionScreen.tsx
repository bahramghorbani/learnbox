'use client';
import React, { useEffect, useState } from 'react';
import { fa, type LeagueData } from './LeagueScreen';
import { TierCrest, tierName } from './LeagueArt';
import { playCompletionSound, primeCompletionSound } from '../completion-sound';

export type CompletionSecondary =
  { kind: 'league'; data: LeagueData } | { kind: 'offer'; checkoutUrl: string } | null;

export function CompletionScreen({
  detail,
  secondary,
  soundEnabled,
  onToday,
  onLeague,
  onDismissOffer,
  pendingReviewCount,
  reviewSyncBlocked,
  headingRef,
}: {
  detail?: string;
  secondary: CompletionSecondary;
  soundEnabled: boolean;
  onToday: () => void;
  onLeague: () => void;
  onDismissOffer: () => void;
  pendingReviewCount: number;
  reviewSyncBlocked: boolean;
  headingRef: React.RefObject<HTMLHeadingElement | null>;
}) {
  const [replay, setReplay] = useState(0);
  useEffect(() => {
    if (soundEnabled) playCompletionSound();
  }, []); // once per completed session
  const league = secondary?.kind === 'league' ? secondary.data.league : null;
  return (
    <main className="app-shell completion-shell" data-testid="learnbox-app">
      <section className="completion" aria-labelledby="completion-title">
        <div className="completion-art" aria-hidden="true" key={replay}>
          <span className="completion-orbit completion-orbit-one" />
          <span className="completion-orbit completion-orbit-two" />
          <span className="completion-star completion-star-one">✦</span>
          <span className="completion-star completion-star-two">✦</span>
          <span className="completion-seal">
            <svg viewBox="0 0 90 90" fill="none" aria-hidden="true">
              <path
                d="M22 45 38 60 69 28"
                stroke="currentColor"
                strokeWidth="9"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
          </span>
        </div>
        <p className="completion-kicker">مرور امروز ثبت شد</p>
        <h1 id="completion-title" ref={headingRef} tabIndex={-1}>
          آفرین، ثبت شد.
        </h1>
        <p className="completion-detail">{detail || 'یک قدم دیگر در مسیر یادگیری پیش رفتی.'}</p>
        {soundEnabled ? (
          <button
            className="completion-replay"
            type="button"
            onClick={() => {
              setReplay((n) => n + 1);
              primeCompletionSound();
              playCompletionSound();
            }}
            aria-label="پخش دوبارهٔ صدای موفقیت"
          >
            ↻ دیدن دوباره
          </button>
        ) : null}
        {secondary?.kind === 'offer' ? (
          <aside
            className="completion-secondary completion-offer"
            aria-label="پیشنهاد بسته‌های اشتراکی"
          >
            <span className="completion-label">برای قدم‌های بعدی</span>
            <h2>آماده‌ای مسیرت را ادامه بدهی؟</h2>
            <p>
              اگر دوست داشتی، مجموعه‌های اشتراکی لرن‌باکس را ببین. بستهٔ رایگان تو همچنان در دسترس
              است.
            </p>
            <a className="completion-card-link" href={secondary.checkoutUrl}>
              دیدن بسته‌ها <span aria-hidden="true">←</span>
            </a>
            <button type="button" className="completion-dismiss" onClick={onDismissOffer}>
              فعلاً نه
            </button>
          </aside>
        ) : league?.state === 'live' && league.me ? (
          <aside className="completion-secondary completion-league" aria-label="وضعیت لیگ">
            <span className="completion-label">جای تو در لیگ</span>
            <div className="completion-league-body">
              <TierCrest tier={league.tier} size={56} />
              <div>
                <h2>لیگ {tierName(league.tier)}</h2>
                <p>
                  رتبهٔ {fa(league.me.rank)} ·{' '}
                  {fa(secondary?.kind === 'league' ? secondary.data.xp.weekly : 0)} امتیاز این هفته
                </p>
              </div>
            </div>
            <p className="completion-league-hint">
              {league.me.gapToNext !== null && league.me.gapToNext > 0
                ? `فقط ${fa(league.me.gapToNext)} امتیاز تا رتبهٔ بالاتر`
                : 'این هفته، هر قدمت ارزشمند است.'}
            </p>
            <button type="button" className="completion-card-link" onClick={onLeague}>
              دیدن جدول لیگ <span aria-hidden="true">←</span>
            </button>
          </aside>
        ) : league?.state === 'forming' ? (
          <aside
            className="completion-secondary completion-league"
            aria-label="لیگ در حال شکل‌گیری"
          >
            <span className="completion-label">لیگ لرن‌باکس</span>
            <h2>گروه این هفته در حال شکل‌گیری است</h2>
            <p>امتیازهای تو ثبت می‌شود؛ به‌زودی کنار هم‌گروهی‌هایت قرار می‌گیری.</p>
            <button type="button" className="completion-card-link" onClick={onLeague}>
              دیدن لیگ <span aria-hidden="true">←</span>
            </button>
          </aside>
        ) : null}
        <button className="primary-button completion-primary" type="button" onClick={onToday}>
          بازگشت به امروز
        </button>
        {pendingReviewCount ? (
          <p className="sync-status" role="status">
            {reviewSyncBlocked
              ? 'پاسخ‌های شما روی همین دستگاه ذخیره شده است، ولی در حال حاضر ثبت نمی‌شود. لطفاً بعداً دوباره تلاش کنید.'
              : `${pendingReviewCount} پاسخ برای همگام‌سازی امن نگه‌داری شد.`}
          </p>
        ) : null}
      </section>
    </main>
  );
}
