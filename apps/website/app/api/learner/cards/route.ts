import { Pool } from 'pg';
import { authenticateLearner } from '../../../../lib/learner-auth';
import {
  packAccessSql,
  permanentPackAccessSql,
  subscriptionAccessRemainingMsSql,
} from '../../../../lib/pack-access';
import { requireVerifiedDatabaseTls } from '../../../../../api/dist/database/migration-runner.js';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const headers = { 'Cache-Control': 'private, no-store', 'X-Content-Type-Options': 'nosniff' };
const posMap: Record<string, string> = {
  noun: 'اسم',
  verb: 'فعل',
  adjective: 'صفت',
  adverb: 'قید',
  interjection: 'حرف ندا',
  phrase: 'عبارت',
};

type Content = {
  id?: string;
  article?: string;
  lemma?: string;
  simpleGermanDefinition?: string;
  persianMeanings?: string[];
  examples?: Array<{ german?: string; persian?: string }>;
  pronunciation?: { ipa?: string };
  cefr?: string;
  partOfSpeech?: string;
  grammarNote?: string;
  essentialInflection?: string;
  topicTags?: string[];
};

/** Authenticated, published DB faces only; draft JSON is never bundled into client JS. */
export async function GET(request: Request): Promise<Response> {
  const session = await authenticateLearner(request);
  if (!session) return Response.json({ error: 'unauthorized' }, { status: 401, headers });
  const expectedOwner = request.headers.get('x-learnbox-read-owner');
  if (expectedOwner !== null && expectedOwner !== session.subject)
    return Response.json({ error: 'unauthorized' }, { status: 401, headers });
  if (process.env.WEB_LEARNER_STATE_ENABLED !== 'true' || !process.env.DATABASE_URL)
    return Response.json({ error: 'unavailable' }, { status: 503, headers });
  const pool = new Pool({
    connectionString: requireVerifiedDatabaseTls(process.env.DATABASE_URL),
    max: 1,
    connectionTimeoutMillis: 5000,
  });
  try {
    const subscriptionAware = process.env.LEARNBOX_SUBSCRIPTION_ACCESS_ENABLED === 'true';
    const accessFields = subscriptionAware
      ? `, bool_or(${permanentPackAccessSql('p', '$1')}) OVER (PARTITION BY c.id) AS lasting,
            ${subscriptionAccessRemainingMsSql('$1')} AS remaining_ms`
      : '';
    const result = await pool.query<{
      content_id: string;
      content_json: Content;
      lasting?: boolean;
      remaining_ms?: string | number | null;
    }>(
      `SELECT cv.content_json->>'id' AS content_id, cv.content_json ${accessFields}
         FROM cards c
         JOIN pack_cards pc ON pc.card_id = c.id
         JOIN packs p ON p.id = pc.pack_id
         JOIN LATERAL (
           SELECT content_json FROM card_versions
           WHERE card_id = c.id AND status = 'published'
           ORDER BY version DESC LIMIT 1
         ) cv ON true
        WHERE ${packAccessSql('p', '$1')}
        ORDER BY content_id`,
      [session.subject],
    );
    // Every published card of a pack the learner may open (free, or bought — archived packs stay
    // open to buyers). A card in two accessible packs is returned once.
    const seen = new Set<string>();
    const temporaryContentIds: string[] = [];
    let validForMs = Infinity;
    const items = result.rows.flatMap(({ content_id, content_json: c, lasting, remaining_ms }) => {
      if (
        !/^[a-z0-9-]+$/.test(content_id ?? '') ||
        seen.has(content_id) ||
        !c ||
        !c.lemma ||
        !c.persianMeanings?.[0] ||
        !c.examples?.[0]?.german
      )
        return [];
      seen.add(content_id);
      if (subscriptionAware && lasting !== true) {
        const remaining = remaining_ms == null ? NaN : Number(remaining_ms);
        if (!Number.isFinite(remaining) || remaining <= 0)
          throw new Error('invalid temporary access window');
        temporaryContentIds.push(content_id);
        validForMs = Math.min(validForMs, remaining);
      }
      return [
        {
          id: content_id,
          article: c.article ?? '',
          german: c.lemma,
          germanDefinition: c.simpleGermanDefinition ?? '',
          persian: c.persianMeanings[0],
          exampleGerman: c.examples[0].german,
          examplePersian: c.examples[0].persian ?? '',
          ipa: c.pronunciation?.ipa ?? '',
          cefr: c.cefr ?? '',
          partOfSpeech: posMap[c.partOfSpeech ?? ''] ?? '',
          grammarNote: c.grammarNote ?? '',
          inflection: c.essentialInflection ?? '',
          topicTags: c.topicTags ?? [],
        },
      ];
    });
    return Response.json(
      {
        items,
        ...(temporaryContentIds.length
          ? { temporaryAccess: { contentIds: temporaryContentIds, validForMs } }
          : {}),
      },
      { headers },
    );
  } catch {
    return Response.json({ error: 'unavailable' }, { status: 503, headers });
  } finally {
    await pool.end();
  }
}
