// Quote normalization & Headline-Market Timestamp Reconciliation Engine
// Implements v2 cross-review contract:
// - Exchange-local tradingDate + session ('pre' | 'open' | 'closed')
// - Explicit instrument-level direction verification with +/- 0.05% flat band
// - Never converts missing/stale quotes into 0%; never allows contradictory yesterday headline

export const FLAT_BAND_PCT = 0.05;

const EXCHANGE_META = {
  '^KS11': { tz: 'Asia/Seoul', openMin: 540, closeMin: 930, aliases: ['코스피', 'KOSPI'] },
  '^KQ11': { tz: 'Asia/Seoul', openMin: 540, closeMin: 930, aliases: ['코스닥', 'KOSDAQ'] },
  '^GSPC': { tz: 'America/New_York', openMin: 570, closeMin: 960, aliases: ['S&P 500', 'S&P500', '스탠더드앤드푸어스'] },
  '^IXIC': { tz: 'America/New_York', openMin: 570, closeMin: 960, aliases: ['나스닥', 'NASDAQ'] },
  '^DJI': { tz: 'America/New_York', openMin: 570, closeMin: 960, aliases: ['다우', '다우존스'] },
  '^N225': { tz: 'Asia/Tokyo', openMin: 540, closeMin: 930, aliases: ['닛케이', '니케이'] },
  'KRW=X': { tz: 'Asia/Seoul', openMin: 540, closeMin: 1200, aliases: ['원/달러', '환율', '달러 환율'] },
  '^TNX': { tz: 'America/New_York', openMin: 480, closeMin: 1020, aliases: ['미 국채 10년', '미국채 10년', '10년물 금리'] },
  'GC=F': { tz: 'America/New_York', openMin: 0, closeMin: 1440, aliases: ['금 선물', '국제 금값', '금값'] },
  'CL=F': { tz: 'America/New_York', openMin: 0, closeMin: 1440, aliases: ['WTI', '국제유가', '유가'] },
  'BTC-USD': { tz: 'UTC', openMin: 0, closeMin: 1440, aliases: ['비트코인', 'BTC'] },
};

export function toLocalParts(tsMs, timeZone) {
  const fmt = new Intl.DateTimeFormat('en-CA', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    weekday: 'short',
    hour12: false,
  });
  const parts = Object.fromEntries(fmt.formatToParts(new Date(tsMs)).map((p) => [p.type, p.value]));
  const hour = Number(parts.hour === '24' ? 0 : parts.hour);
  const minute = Number(parts.minute);
  return {
    date: `${parts.year}-${parts.month}-${parts.day}`,
    minutes: hour * 60 + minute,
    weekday: parts.weekday,
  };
}

export function normalizeQuote(raw, fallbackFetchedAtMs = Date.now()) {
  const meta = EXCHANGE_META[raw.symbol] ?? { tz: 'America/New_York', openMin: 570, closeMin: 960, aliases: [raw.label] };
  const marketTimeMs = typeof raw.marketTime === 'number' && Number.isFinite(raw.marketTime) ? raw.marketTime : null;
  const fetchedAtMs = typeof raw.fetchedAt === 'number' && Number.isFinite(raw.fetchedAt) ? raw.fetchedAt : fallbackFetchedAtMs;
  const hasPrice = typeof raw.price === 'number' && Number.isFinite(raw.price);
  const changePct = typeof raw.changePct === 'number' && Number.isFinite(raw.changePct) ? raw.changePct : null;

  let tradingDate = '';
  let session = 'closed';
  if (marketTimeMs) {
    const local = toLocalParts(marketTimeMs, meta.tz);
    tradingDate = local.date;
    const isWeekend = local.weekday === 'Sat' || local.weekday === 'Sun';
    if (raw.symbol === 'BTC-USD') {
      session = 'open';
    } else if (isWeekend || local.minutes >= meta.closeMin - 1) {
      session = 'closed';
    } else if (local.minutes < meta.openMin) {
      session = 'pre';
    } else {
      session = 'open';
    }
  } else {
    tradingDate = toLocalParts(fetchedAtMs, meta.tz).date;
  }

  let status = 'valid';
  if (!hasPrice) status = 'missing';
  else if (raw.stale || !marketTimeMs) status = 'stale';

  const direction =
    changePct === null
      ? 'unknown'
      : changePct > FLAT_BAND_PCT
      ? 'up'
      : changePct < -FLAT_BAND_PCT
      ? 'down'
      : 'flat';

  return {
    symbol: raw.symbol,
    label: raw.label,
    unit: raw.unit ?? '',
    group: raw.group ?? 'equities',
    currency: raw.currency ?? '',
    price: hasPrice ? raw.price : null,
    prev: typeof raw.prev === 'number' ? raw.prev : null,
    change: typeof raw.change === 'number' ? raw.change : null,
    changePct,
    direction,
    exchangeTimeZone: meta.tz,
    tradingDate,
    session,
    marketTime: marketTimeMs ? new Date(marketTimeMs).toISOString() : null,
    fetchedAt: new Date(fetchedAtMs).toISOString(),
    status,
    fiftyTwoWeekHigh: typeof raw.fiftyTwoWeekHigh === 'number' ? raw.fiftyTwoWeekHigh : null,
    drawdownPct: typeof raw.drawdownPct === 'number' ? raw.drawdownPct : null,
    series: Array.isArray(raw.series) ? raw.series.slice(-24) : [],
  };
}

const UP_WORDS = /(상승|올랐|오른|오르|반등|강세|급등|뛰었|플러스)/;
const DOWN_WORDS = /(하락|내렸|내린|내리|약세|급락|떨어|빠졌|마이너스)/;

export function detectHeadlineContradiction(headlineText, normalizedQuotes, headlineGeneratedAtIso) {
  const text = String(headlineText || '');
  const mismatches = [];
  const headlineMs = headlineGeneratedAtIso ? Date.parse(headlineGeneratedAtIso) : NaN;

  for (const q of normalizedQuotes) {
    if (q.status !== 'valid' || q.changePct === null || q.direction === 'flat') continue;
    const meta = EXCHANGE_META[q.symbol];
    const aliases = meta ? meta.aliases : [q.label];
    for (const alias of aliases) {
      let idx = text.indexOf(alias);
      while (idx >= 0) {
        const snippet = text.slice(idx, idx + alias.length + 28).split(/[,.]|\s(?:과|와|고|며|반면)\s/)[0];
        const saysUp = UP_WORDS.test(snippet);
        const saysDown = DOWN_WORDS.test(snippet);
        const marketMs = q.marketTime ? Date.parse(q.marketTime) : NaN;
        const quoteNewerThanHeadline = Number.isFinite(marketMs) && Number.isFinite(headlineMs) && marketMs > headlineMs;

        if ((saysUp && q.direction === 'down') || (saysDown && q.direction === 'up')) {
          mismatches.push({
            symbol: q.symbol,
            label: q.label,
            claimedDirection: saysUp ? 'up' : 'down',
            actualDirection: q.direction,
            actualChangePct: q.changePct,
            tradingDate: q.tradingDate,
            session: q.session,
            quoteNewerThanHeadline,
            snippet: snippet.trim(),
          });
          break;
        }
        idx = text.indexOf(alias, idx + alias.length);
      }
    }
  }
  return mismatches;
}

export function buildRuleHeadline(normalizedQuotes) {
  const priority = ['^KS11', '^GSPC', '^IXIC', '^KQ11', 'KRW=X', '^TNX'];
  const valid = normalizedQuotes.filter((q) => q.status === 'valid' && q.changePct !== null);
  const core = priority.map((sym) => valid.find((q) => q.symbol === sym)).filter(Boolean);
  const pool = core.length ? core : valid;

  if (!pool.length) {
    return {
      headline: '주요 시장 시세 갱신을 기다리고 있습니다.',
      summary: '현재 유효한 시세 스냅샷이 없어 직전 브리핑과 뉴스 원문을 기준으로 표시합니다.',
      instrumentId: null,
      direction: 'unknown',
      claimType: 'stale',
    };
  }

  const mover = [...pool].sort((a, b) => Math.abs(b.changePct) - Math.abs(a.changePct))[0];
  const ks = valid.find((q) => q.symbol === '^KS11');
  const sp = valid.find((q) => q.symbol === '^GSPC');
  const sign = (v) => (v > 0 ? '+' : v < 0 ? '−' : '');
  const fmtPct = (v) => `${sign(v)}${Math.abs(v).toFixed(2)}%`;
  const fmtPrice = (q) => q.price.toLocaleString('en-US', { maximumFractionDigits: q.unit === '%' ? 3 : 2 });
  const dirWord = (q) => (q.direction === 'up' ? '상승' : q.direction === 'down' ? '하락' : '보합');
  const stateWord = (q) => (q.session === 'closed' ? '마감' : q.session === 'open' ? '장중' : '직전 종가 기준');

  const headline = `${mover.label} ${fmtPct(mover.changePct)} ${dirWord(mover)} (${mover.tradingDate} ${stateWord(mover)})`;

  const parts = [];
  if (ks) {
    parts.push(`코스피는 ${fmtPrice(ks)}로 전일 대비 ${fmtPct(ks.changePct)} ${dirWord(ks)}했습니다.`);
  }
  if (sp) {
    parts.push(`S&P 500은 ${fmtPrice(sp)} (${fmtPct(sp.changePct)})입니다.`);
  }
  if (!parts.length) {
    parts.push(`${mover.label} 지수가 ${fmtPrice(mover)} (${fmtPct(mover.changePct)})를 기록했습니다.`);
  }

  return {
    headline,
    summary: parts.join(' '),
    instrumentId: mover.symbol,
    direction: mover.direction,
    claimType: mover.session === 'closed' ? 'close' : 'intraday',
  };
}

export function reconcileTodayAndMarket(todayRaw, marketRaw) {
  const fetchedAtMs = typeof marketRaw?.updatedAt === 'number' ? marketRaw.updatedAt : Date.now();
  const quotes = (marketRaw?.quotes ?? []).map((q) => normalizeQuote(q, fetchedAtMs));
  const rawText = `${todayRaw?.headline ?? ''} ${todayRaw?.summary ?? ''}`;
  const mismatches = detectHeadlineContradiction(rawText, quotes, todayRaw?.generated_at);

  const keySymbols = ['^KS11', '^KQ11', '^GSPC', '^IXIC', 'KRW=X', '^TNX'];
  const quoteSnapshot = keySymbols
    .map((s) => quotes.find((q) => q.symbol === s))
    .filter(Boolean)
    .map((q) => ({
      symbol: q.symbol,
      label: q.label,
      price: q.price,
      changePct: q.changePct,
      direction: q.direction,
      tradingDate: q.tradingDate,
      session: q.session,
      marketTime: q.marketTime,
      status: q.status,
    }));

  const latestMarketTimeMs = quotes
    .map((q) => (q.marketTime ? Date.parse(q.marketTime) : 0))
    .reduce((a, b) => Math.max(a, b), 0);
  const marketAsOf = latestMarketTimeMs ? new Date(latestMarketTimeMs).toISOString() : new Date(fetchedAtMs).toISOString();

  if (mismatches.length > 0 || !todayRaw?.headline) {
    const rule = buildRuleHeadline(quotes);
    return {
      quotes,
      today: {
        ...todayRaw,
        headline: rule.headline,
        summary: rule.summary,
        headline_mode: 'rule',
        instrumentId: rule.instrumentId,
        direction: rule.direction,
        claimType: rule.claimType,
        market_as_of: marketAsOf,
        editorial_generated_at: todayRaw?.generated_at ?? null,
        reconciled_at: new Date().toISOString(),
        reconciliation_note:
          mismatches.length > 0
            ? `기존 브리핑 문구(${mismatches[0].label} ${mismatches[0].claimedDirection === 'down' ? '하락' : '상승'})가 최신 시세(${mismatches[0].tradingDate} ${mismatches[0].actualChangePct > 0 ? '+' : '−'}${Math.abs(mismatches[0].actualChangePct).toFixed(2)}%)와 불일치하여 시세 기반 자동 요약으로 교체했습니다.`
            : '시세 기반 자동 요약으로 생성했습니다.',
        previous_editorial_headline: todayRaw?.headline ?? null,
        mismatches,
        quote_snapshot: quoteSnapshot,
      },
    };
  }

  return {
    quotes,
    today: {
      ...todayRaw,
      headline_mode: 'editorial',
      market_as_of: marketAsOf,
      editorial_generated_at: todayRaw.generated_at ?? marketAsOf,
      reconciled_at: new Date().toISOString(),
      reconciliation_note: null,
      mismatches: [],
      quote_snapshot: quoteSnapshot,
    },
  };
}
