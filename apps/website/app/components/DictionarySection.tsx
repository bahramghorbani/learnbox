import { useEffect, useRef, useState } from 'react';
import { toPersianDigits } from '../persian-digits';

type Article = 'der' | 'die' | 'das' | null;
type Hit = { lemma: string; article: Article; fa: string };
type SearchResult = { head: string; hits: Hit[] };
type SearchState = 'idle' | 'loading' | 'ready' | 'error';

const ARTC: Record<string, string> = { der: '#3b82f6', die: '#ef4444', das: '#22c55e' };

/**
 * The shared dictionary result group for the learner's single vocabulary search.
 * Searches use the authenticated proxy so the public dictionary reader remains server-side,
 * while saved words continue to use the learner-owned dictionary_saved_words store.
 */
export function DictionarySection({
  ownedGerman,
  query,
}: {
  ownedGerman: Set<string>;
  query: string;
}) {
  const [result, setResult] = useState<SearchResult | null>(null);
  const [searchState, setSearchState] = useState<SearchState>('idle');
  const [retry, setRetry] = useState(0);
  const [saved, setSaved] = useState<Hit[]>([]);
  const [loadingSaved, setLoadingSaved] = useState(true);
  const abortRef = useRef<AbortController | null>(null);

  const loadSaved = async () => {
    setLoadingSaved(true);
    try {
      const listRes = await fetch('/api/learner/saved-words');
      if (!listRes.ok) {
        setSaved([]);
        return;
      }
      const { lemmas } = (await listRes.json()) as { lemmas: string[] };
      if (!lemmas.length) {
        setSaved([]);
        return;
      }
      const briefRes = await fetch(
        `/api/learner/dictionary/search?words=${encodeURIComponent(lemmas.join(','))}`,
      );
      const items = briefRes.ok ? ((await briefRes.json()) as Hit[]) : [];
      setSaved(
        lemmas.map(
          (lemma) => items.find((item) => item.lemma === lemma) ?? { lemma, article: null, fa: '' },
        ),
      );
    } catch {
      setSaved([]);
    } finally {
      setLoadingSaved(false);
    }
  };

  useEffect(() => {
    void loadSaved();
  }, []);

  useEffect(() => {
    const normalizedQuery = query.trim();
    abortRef.current?.abort();

    if (!normalizedQuery) {
      setResult(null);
      setSearchState('idle');
      return;
    }

    const controller = new AbortController();
    abortRef.current = controller;
    setSearchState('loading');
    const timer = window.setTimeout(() => {
      void (async () => {
        try {
          const response = await fetch(
            `/api/learner/dictionary/search?q=${encodeURIComponent(normalizedQuery)}`,
            { signal: controller.signal },
          );
          if (!response.ok) throw new Error(`Dictionary search failed: ${response.status}`);
          const payload = (await response.json()) as SearchResult;
          if (!Array.isArray(payload.hits))
            throw new Error('Dictionary search returned an invalid response.');
          setResult(payload);
          setSearchState('ready');
        } catch {
          if (controller.signal.aborted) return;
          setResult(null);
          setSearchState('error');
        }
      })();
    }, 200);

    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [query, retry]);

  const save = async (lemma: string) => {
    try {
      const response = await fetch('/api/learner/saved-words', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ lemma }),
      });
      if (response.ok) await loadSaved();
    } catch {
      // The button stays available so a learner can retry a transient failure.
    }
  };

  const remove = async (lemma: string) => {
    setSaved((current) => current.filter((word) => word.lemma !== lemma));
    try {
      const response = await fetch(
        `/api/learner/saved-words/remove?lemma=${encodeURIComponent(lemma)}`,
        {
          method: 'DELETE',
          headers: { 'content-type': 'application/json' },
        },
      );
      if (!response.ok) await loadSaved();
    } catch {
      await loadSaved();
    }
  };

  const savedSet = new Set(saved.map((word) => word.lemma));
  const hasQuery = Boolean(query.trim());

  return (
    <section className="words-dictionary-section" aria-labelledby="dictionary-results-title">
      <div className="words-dictionary-heading">
        <div>
          <h2 id="dictionary-results-title" className="words-dictionary-title">
            {hasQuery ? 'نتایج دیکشنری' : 'واژه‌های ذخیره‌شده'}
          </h2>
          <p className="words-dictionary-description">
            {hasQuery
              ? 'معنی آلمانی و فارسی را جستجو کن و واژه‌های دلخواهت را ذخیره کن.'
              : 'واژه‌هایی که از دیکشنری برای مرور بعدی نگه داشته‌ای.'}
          </p>
        </div>
        {hasQuery && searchState === 'ready' && (
          <span className="words-dictionary-result-count">
            {toPersianDigits(result?.hits.length ?? 0)} نتیجه
          </span>
        )}
      </div>

      {hasQuery ? (
        <div className="words-dictionary-results" aria-live="polite">
          {searchState === 'loading' ? (
            <p className="words-dictionary-status">در حال جستجو در دیکشنری…</p>
          ) : searchState === 'error' ? (
            <div className="words-dictionary-error" role="alert">
              <p>جستجو در دیکشنری انجام نشد.</p>
              <button type="button" onClick={() => setRetry((current) => current + 1)}>
                تلاش دوباره
              </button>
            </div>
          ) : searchState === 'ready' && (result?.hits.length ?? 0) === 0 ? (
            <p className="words-v2-empty">نتیجه‌ای پیدا نشد؛ املای آلمانی یا فارسی را بررسی کن.</p>
          ) : (
            result?.hits.map((hit) => {
              const isOwned = ownedGerman.has(hit.lemma.toLocaleLowerCase());
              const isSaved = savedSet.has(hit.lemma);
              return (
                <div key={hit.lemma} className="words-dictionary-row">
                  <span className="words-v2-word-info">
                    <span className="words-dictionary-lemma">
                      {hit.article && <em style={{ color: ARTC[hit.article] }}>{hit.article}</em>}
                      <strong lang="de" dir="ltr">
                        {hit.lemma}
                      </strong>
                    </span>
                    <span className="words-v2-persian">{hit.fa}</span>
                  </span>
                  {isOwned ? (
                    <span className="words-dictionary-owned">در واژه‌های من</span>
                  ) : (
                    <button
                      type="button"
                      className="words-dictionary-save"
                      aria-pressed={isSaved}
                      onClick={() => (isSaved ? remove(hit.lemma) : save(hit.lemma))}
                    >
                      {isSaved ? 'ذخیره شد' : 'ذخیره'}
                    </button>
                  )}
                </div>
              );
            })
          )}
        </div>
      ) : (
        <div className="words-dictionary-saved">
          <p className="words-v2-count">{toPersianDigits(saved.length)} واژهٔ ذخیره‌شده</p>
          {loadingSaved ? (
            <p className="words-dictionary-status">در حال دریافت واژه‌های ذخیره‌شده…</p>
          ) : saved.length === 0 ? (
            <p className="words-v2-empty">هنوز واژه‌ای از دیکشنری ذخیره نکرده‌ای.</p>
          ) : (
            saved.map((word) => (
              <div key={word.lemma} className="words-dictionary-row">
                <span className="words-v2-word-info">
                  <span className="words-dictionary-lemma">
                    {word.article && <em style={{ color: ARTC[word.article] }}>{word.article}</em>}
                    <strong lang="de" dir="ltr">
                      {word.lemma}
                    </strong>
                  </span>
                  <span className="words-v2-persian">{word.fa}</span>
                </span>
                <button
                  type="button"
                  className="words-dictionary-save"
                  aria-label={`حذف ${word.lemma}`}
                  onClick={() => remove(word.lemma)}
                >
                  حذف
                </button>
              </div>
            ))
          )}
        </div>
      )}
    </section>
  );
}
