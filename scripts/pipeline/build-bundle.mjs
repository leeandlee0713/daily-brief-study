// Builds a single atomic public/data/briefing-bundle.json with:
// 1. Reconciled market quotes & headline (zero timestamp/direction contradiction)
// 2. Precomputed relatedCards (max 3 per briefing topic) using curated concept dictionary
//    so the Briefing tab makes ZERO study JSON requests!
import fs from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';
import { reconcileTodayAndMarket } from './reconcile.mjs';

const ROOT = process.cwd();
const DATA_DIR = path.join(ROOT, 'public', 'data');
const BRIDGE_INDEX_PATH = path.join(ROOT, 'scripts', 'pipeline', '.bridge-index.json');

const CONCEPT_RULES = [
  { concept: '금리·통화정책', patterns: [/금리/, /연준/, /한은/, /중앙은행/, /기준금리/, /채권/, /국채/], keywords: ['금리', '통화', '중앙은행', '인플레이션', '케인스', '거시경제', '유동성', '채권'] },
  { concept: '환율·무역·관세', patterns: [/환율/, /달러/, /관세/, /무역/, /수출/, /보호무역/], keywords: ['환율', '무역', '관세', '비교우위', '세계화', '브레턴우즈', '자유무역'] },
  { concept: '반도체·AI·기술혁신', patterns: [/반도체/, /AI/, /인공지능/, /엔비디아/, /LLM/, /모델/, /에이전트/, /칩/], keywords: ['인공지능', '반도체', '알고리즘', '컴퓨팅', '기계학습', '트랜지스터', '과학혁명', '기술'] },
  { concept: '헌법·삼권분립·정치철학', patterns: [/탄핵/, /대법원/, /사법/, /국회/, /계엄/, /헌법/, /선거/, /대통령/], keywords: ['삼권분립', '헌법', '민주주의', '법치', '몽테스키외', '로크', '사회계약', '권력'] },
  { concept: '지정학·외교·안보', patterns: [/전쟁/, /미중/, /중국/, /러시아/, /우크라이나/, /중동/, /안보/, /규제/], keywords: ['냉전', '패권', '외교', '제국', '국제질서', '지정학', '조약'] },
  { concept: '기업전략·시장구조', patterns: [/실적/, /투자/, /주가/, /코스피/, /나스닥/, /S&P/, /배당/, /공시/], keywords: ['자본', '시장', '효율적 시장', '리스크', '포트폴리오', '기업', '독점', '경쟁'] },
  { concept: '물가·경기·노동', patterns: [/물가/, /인플레/, /고용/, /실업/, /경기/, /침체/, /소비/], keywords: ['인플레이션', '경기순환', '실업', '수요', '공급', '물가'] },
  { concept: '논증·비판적 사고', patterns: [/논쟁/, /쟁점/, /찬반/, /비판/, /주장/, /근거/], keywords: ['오류', '논증', '연역', '귀납', '비판적', '인과'] },
];

async function readJson(file, fallback = null) {
  try {
    return JSON.parse(await fs.readFile(path.join(DATA_DIR, file), 'utf8'));
  } catch {
    return fallback;
  }
}

function matchRelatedCards(text, candidates, max = 3) {
  if (!candidates.length || !text) return [];
  const activeRules = CONCEPT_RULES.filter((r) => r.patterns.some((p) => p.test(text)));
  if (!activeRules.length) return [];

  const scored = [];
  for (const c of candidates) {
    const hay = `${c.title} ${c.subtitle ?? ''} ${c.group} ${c.summary} ${(c.tags ?? []).join(' ')}`;
    let bestScore = 0;
    let bestReason = '';

    for (const rule of activeRules) {
      let hits = 0;
      const matchedTerms = [];
      for (const kw of rule.keywords) {
        if (hay.includes(kw)) {
          hits += c.title.includes(kw) ? 3 : 1;
          matchedTerms.push(kw);
        }
      }
      if (hits >= 2) {
        // Prefer business, philosophy, history, science, korean over pure English vocab
        const domainBoost = ['business', 'philosophy', 'history', 'science', 'korean'].includes(c.subject) ? 1.5 : 1;
        const score = hits * domainBoost;
        if (score > bestScore) {
          bestScore = score;
          bestReason = `${rule.concept} (${matchedTerms.slice(0, 2).join(' · ')})`;
        }
      }
    }

    if (bestScore >= 3) {
      scored.push({
        id: c.id,
        subject: c.subject,
        section: c.section,
        title: c.title,
        summary: c.summary,
        reason: bestReason,
        score: bestScore,
      });
    }
  }

  scored.sort((a, b) => b.score - a.score || a.title.length - b.title.length);

  // Deduplicate by subject diversity so up to 3 cards span varied domains when possible
  const picked = [];
  const usedIds = new Set();
  const subjectCounts = new Map();
  for (const item of scored) {
    if (picked.length >= max) break;
    if (usedIds.has(item.id)) continue;
    const count = subjectCounts.get(item.subject) ?? 0;
    if (count >= 2) continue;
    usedIds.add(item.id);
    subjectCounts.set(item.subject, count + 1);
    picked.push({
      id: item.id,
      subject: item.subject,
      section: item.section,
      title: item.title,
      summary: item.summary,
      reason: item.reason,
    });
  }
  return picked;
}

async function main() {
  const [todayRaw, marketRaw, deskRaw, issuesRaw, fearGreedRaw, aiTrendsRaw, statusRaw, briefingRaw] = await Promise.all([
    readJson('today.json', {}),
    readJson('market.json', { quotes: [] }),
    readJson('desk.json', { topics: [] }),
    readJson('issues.json', { domestic: [], global: [] }),
    readJson('fear-greed.json', null),
    readJson('ai-trends.json', null),
    readJson('status.json', {}),
    readJson('briefing.json', { top_insights: [] }),
  ]);

  let bridgeCandidates = [];
  try {
    bridgeCandidates = JSON.parse(await fs.readFile(BRIDGE_INDEX_PATH, 'utf8'));
  } catch {
    console.warn('[build-bundle] .bridge-index.json not found; run build:study first for relatedCards.');
  }

  const { quotes, today } = reconcileTodayAndMarket(todayRaw, marketRaw);

  // Precompute relatedCards for desk topics & today's headline
  const deskTopics = (deskRaw?.topics ?? []).map((t) => {
    const queryText = `${t.title ?? ''} ${t.plain ?? ''} ${t.why_today ?? ''} ${t.term ?? ''}`;
    return {
      ...t,
      relatedCards: matchRelatedCards(queryText, bridgeCandidates, 3),
    };
  });

  const todayRelatedCards = matchRelatedCards(
    `${today.headline ?? ''} ${today.summary ?? ''} ${(today.sources ?? []).map((s) => s.title).join(' ')}`,
    bridgeCandidates,
    3
  );

  const generatedAt = new Date().toISOString();
  const payloadWithoutId = {
    schema_version: 2,
    generated_at: generatedAt,
    status: statusRaw,
    market: {
      updatedAt: marketRaw?.updatedAt ?? Date.now(),
      updatedAtIso: new Date(marketRaw?.updatedAt ?? Date.now()).toISOString(),
      quotes,
    },
    today: {
      ...today,
      relatedCards: todayRelatedCards,
    },
    desk: {
      ...deskRaw,
      topics: deskTopics,
    },
    briefing: {
      briefing_id: briefingRaw?.briefing_id ?? null,
      generated_at: briefingRaw?.generated_at ?? null,
      top_insights: (briefingRaw?.top_insights ?? []).slice(0, 8),
    },
    issues: issuesRaw,
    fearGreed: fearGreedRaw,
    aiTrends: aiTrendsRaw,
  };

  const buildId = crypto
    .createHash('sha256')
    .update(JSON.stringify({ t: today.headline, m: quotes.map((q) => q.price), g: generatedAt }))
    .digest('hex')
    .slice(0, 12);

  const bundle = {
    build_id: buildId,
    ...payloadWithoutId,
  };

  const bundlePath = path.join(DATA_DIR, 'briefing-bundle.json');
  const tmpPath = `${bundlePath}.tmp`;
  await fs.writeFile(tmpPath, JSON.stringify(bundle), 'utf8');
  await fs.rename(tmpPath, bundlePath);

  console.log(
    `[build-bundle] Wrote briefing-bundle.json (build_id=${buildId}, quotes=${quotes.length}, deskTopics=${deskTopics.length}, headlineMode=${today.headline_mode}, mismatchesFixed=${today.mismatches.length})`
  );
}

main().catch((err) => {
  console.error('[build-bundle] FAILED:', err);
  process.exit(1);
});
