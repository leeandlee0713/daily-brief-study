import {
  additions,
  blank,
  groups,
  issue,
  shift,
  sources,
  types,
  validDate,
  repeats,
  type Kind,
  type Item,
} from './records';
import { parse } from 'csv-parse/browser/esm/sync';
import { classifier, frequencies, incomeTypes } from './classification';

export function won(raw: string) {
  const text = raw.replace(/[ ,₩원]/g, '');
  if (!/^(?:\d+(?:\.\d+)?[억만천])*\d*$/.test(text)) return NaN;
  let sum = 0;
  for (const [, n, u] of text.matchAll(/(\d+(?:\.\d+)?)([억만천]?)/g))
    sum += Number(n) * (u === '억' ? 1e8 : u === '만' ? 10000 : u === '천' ? 1000 : 1);
  return sum;
}
const pad = (s: string | number) => String(s).padStart(2, '0');
const clean = (s: unknown) => (typeof s === 'string' ? s.trim() : '');
const asKst = (ms: number) => new Date(ms + 32400000).toISOString().slice(0, 16);
const clock = (s: string) =>
  /Z$|[+-]\d\d:?\d\d$/.test(s) && Number.isFinite(Date.parse(s)) ? asKst(Date.parse(s)) : s;
const nameToKind = (s: string) => (Object.keys(types) as Kind[]).find((k) => s === k || s === types[k]);
function kindOf(s: string): Kind {
  return (
    nameToKind(s) ||
    (/부채|대출|빚/.test(s)
      ? 'debt'
      : /자산|잔액|적금|예금|보유/.test(s)
        ? 'asset'
        : /수입|급여|월급|용돈|입금|받았|원고료|성과급|상여금|아르바이트비/.test(s)
          ? 'income'
          : 'expense')
  );
}
function groupFor(kind: Kind, s: string) {
  if (kind === 'income' && /월급|급여|연봉/.test(s)) return '급여';
  if (kind === 'asset' && /적금|예금/.test(s)) return '예금·적금';
  if (kind === 'asset' && /증권|주식|펀드|ETF/.test(s)) return '주식·펀드';
  if (kind === 'asset' && /통장|입출금/.test(s)) return '입출금';
  if (kind === 'expense') return '기타';
  return groups[kind].find((x) => s.includes(x)) || '기타';
}
function dateInLine(line: string, base: string) {
  const m = line.match(
    /(?:((?:19|20|21)\d\d)[년./-] *)?(\d{1,2})[월./-] *(\d{1,2})(?:일)?(?!\d| *[천만억원])|오늘|내일|모레|어제/,
  );
  if (!m) return { date: base, rest: line, has: false };
  const date = m[2]
    ? (m[1] || base.slice(0, 4)) + '-' + pad(m[2]) + '-' + pad(m[3])
    : shift(base, m[0] === '내일' ? 1 : m[0] === '모레' ? 2 : m[0] === '어제' ? -1 : 0);
  return { date, rest: line.replace(m[0], ' ').trim(), has: true };
}
export function parseLine(line: string, base: string, finance: boolean, fromHistory = false): Item | null {
  if (line.length > 400 || !line.trim() || /https?:\/\/|^\s*[|#]/.test(line)) return null;
  const { date, rest, has } = dateInLine(line.trim(), base);
  if (!validDate(date)) return null;
  if (finance) {
    const money = rest.match(
      /(?:₩\s*)?(\d[\d,]*(?:\.\d+)?(?:\s*[억만천]\s*(?:\d[\d,]*(?:\.\d+)?)?)*\s*원|\d[\d,]*(?:\.\d+)?[억만천](?:\s*\d+[만천]?)?|\d[\d,]*)(?=\s|$|[.을를])/,
    );
    if (
      !money ||
      (fromHistory && (!money[0].includes('원') || !/지출|결제|입금|수입|자산|부채|잔액|썼/.test(rest)))
    )
      return null;
    const kind = nameToKind(rest.split(/\s+/)[0]) || kindOf(rest);
    const title = rest
      .replace(money[0], '')
      .replace(/^(지출|수입|자산|부채|결제|입금|출금)[\s:·-]+| +(지출|수입|자산|부채|결제|입금|출금)$/g, '')
      .trim();
    if (!title) return null;
    return {
      ...blank(kind, date),
      title,
      amount: won(money[1]),
      category: groupFor(kind, title),
      source: '채팅',
    };
  }
  const t = rest.match(/(오전|오후|저녁|아침)? *(\d{1,2})(?:시(?: *(\d{1,2})분| *(반))?|:(\d{2}))/);
  if (!has && (!t || fromHistory)) return null;
  if (
    fromHistory &&
    !t &&
    !/일정|시험|예약|미팅|약속|회의|출근|방문|수업|제출|마감|면접|모임|참석|훈련|예매/.test(rest)
  )
    return null;
  const after = t ? rest.slice((t.index || 0) + t[0].length) : '';
  const range = after.match(
    /^\s*(?:~|–|-|부터)\s*(오전|오후)?\s*(\d{1,2})(?:시(?:\s*(\d{1,2})분)?|:(\d{2}))\s*(?:까지)?/,
  );
  const title = (t ? rest.slice(0, t.index) + ' ' + after.slice(range?.[0].length || 0) : rest)
    .replace(/^일정[\s:·-]+/, '')
    .replace(/\s+/g, ' ')
    .trim();
  if (!title) return null;
  let time = '';
  if (t) {
    const h = Number(t[2]);
    time =
      pad(t[1] && h <= 12 ? (h % 12) + (/오후|저녁/.test(t[1]) ? 12 : 0) : h) +
      ':' +
      pad(t[3] || t[5] || (t[4] ? 30 : 0));
  }
  let until = '';
  if (range && t) {
    const h = Number(range[2]),
      part = range[1] || t[1];
    until =
      pad(part && h <= 12 ? (h % 12) + (/오후|저녁/.test(part) ? 12 : 0) : h) +
      ':' +
      pad(range[3] || range[4] || 0);
  }
  return { ...blank('event', date), title, time, until, source: '채팅' };
}
function event(title: string, from: string, to: string, source: Item['source']) {
  const start = clock(from),
    finish = clock(to || from);
  const date = start.slice(0, 10),
    time = start.slice(11, 16);
  const item = { ...blank('event', date), title, time, source };
  if (to && finish > start) {
    item.end = finish.slice(0, 10);
    if (!time && validDate(item.end)) item.end = shift(item.end, -1);
    else item.until = finish.slice(11, 16);
  }
  return item;
}
function restore(x: Partial<Item>): Item | null {
  if (!x || !x.kind || !Object.hasOwn(types, x.kind) || !x.date || !validDate(x.date)) return null;
  const b = blank(x.kind, x.date);
  return {
    ...b,
    title: clean(x.title),
    date: x.date,
    end: clean(x.end) || x.date,
    time: clean(x.time),
    until: clean(x.until),
    category: clean(x.category) || b.category,
    ...(x.kind === 'fixed' && { cadence: x.cadence, alternateDay: x.alternateDay }),
    ...(x.kind === 'income' && {
      frequency: frequencies.find((k) => k === x.frequency),
      incomeType: incomeTypes.find((k) => k === x.incomeType),
    }),
    note: clean(x.note),
    amount: x.kind === 'event' ? 0 : Number(x.amount),
    source: x.source && sources.includes(x.source) ? x.source : b.source,
    repeat: x.repeat && Object.hasOwn(repeats, x.repeat) ? x.repeat : 'once',
    id: typeof x.id === 'string' && /^[a-z0-9-]{1,80}$/i.test(x.id) ? x.id : b.id,
  };
}
export function parseChat(raw: string): Item[] {
  const rows = JSON.parse(raw)?.items;
  if (!Array.isArray(rows) || !rows.length || rows.length > 100) throw Error('format');
  return rows.map((row) => {
    if (
      typeof row?.title !== 'string' ||
      (row.kind !== 'event' && typeof row.amount !== 'number') ||
      (row.kind === 'income' &&
        ((row.frequency !== undefined && !frequencies.includes(row.frequency)) ||
          (row.incomeType !== undefined && !incomeTypes.includes(row.incomeType))))
    )
      throw Error('format');
    const item = restore({
      ...row,
      id: undefined,
      source: '채팅',
      note: '',
      category: row.category || '기타',
    });
    if (
      !item ||
      issue(item) ||
      (item.kind !== 'event' &&
        (item.end !== item.date ||
          item.until ||
          item.repeat !== 'once' ||
          (item.time && !/^([01]\d|2[0-3]):[0-5]\d$/.test(item.time))))
    )
      throw Error('format');
    return item;
  });
}
async function ics(raw: string, base: string) {
  const { default: ICAL } = await import('ical.js');
  const cal = new ICAL.Component(ICAL.parse(raw));
  for (const zone of cal.getAllSubcomponents('vtimezone'))
    ICAL.TimezoneService.register(new ICAL.Timezone(zone));
  const arr: Item[] = [];
  const limitYear = Number(base.slice(0, 4)) + 2;
  let truncated = false;
  const fmt = (d: InstanceType<typeof ICAL.Time>) =>
    d.isDate || d.zone.tzid === 'floating' ? d.toString() : d.toJSDate().toISOString();
  for (const part of cal.getAllSubcomponents('vevent')) {
    if (part.hasProperty('recurrence-id') || !part.hasProperty('dtstart')) continue;
    const a = new ICAL.Event(part);
    function add(e: typeof a, start: typeof a.startDate, end: typeof a.endDate) {
      if (e.component.getFirstPropertyValue('status') !== 'CANCELLED')
        arr.push(event(e.summary || '일정', fmt(start), fmt(end), '캘린더 파일'));
    }
    if (!a.isRecurring()) add(a, a.startDate, a.endDate);
    else {
      const it = a.iterator();
      for (let j = 0; j < 5000; j++) {
        const next = it.next();
        if (!next) break;
        if (next.year > limitYear || j === 4999) {
          truncated = true;
          break;
        }
        const d = a.getOccurrenceDetails(next);
        add(d.item, d.startDate, d.endDate);
      }
    }
    if (arr.length > 30000) throw Error('large');
  }
  return { arr, truncated };
}
function csv(raw: string) {
  const table: string[][] = parse(raw, {
    bom: true,
    trim: true,
    skip_empty_lines: true,
    delimiter: raw.split('\n')[0].includes('\t') ? '\t' : ',',
  });
  const head = (table.shift() || []).map((n) => n.replace(/\s|\(원\)/g, ''));
  return table.map((r) => {
    const get = (...names: string[]) => clean(r[head.findIndex((x) => names.includes(x))]);
    const d = get('날짜', '일자', '이용일', '거래일', '거래일시', '승인일자', 'date').replace(
      /^(\d{4})(\d\d)(\d\d)$/,
      '$1-$2-$3',
    );
    const date = dateInLine(d, '').date;
    if (!validDate(date)) return null;
    const title = get('항목', '이름', '내용', '제목', '가맹점', '가맹점명', '적요', '거래내용', 'title');
    const type = get('구분', '유형', '종류', 'kind');
    const deposit = get('입금', '입금액');
    const k = type ? kindOf(type) : won(deposit) > 0 ? 'income' : 'expense';
    const amount = won(
      (
        get('금액', '거래금액', '이용금액', '승인금액', 'amount') ||
        (k === 'income' ? deposit : get('출금', '출금액'))
      ).replace(/^[-+]/, ''),
    );
    return {
      ...blank(k, date),
      title,
      amount: k === 'event' ? 0 : amount,
      note: get('메모', 'note'),
      category: get('분류', '카테고리', 'category') || groupFor(k, title),
      ...(k === 'income' && {
        frequency: frequencies.find((v) => v === get('고정/변동', '지급주기', '주기', 'frequency')),
        incomeType: incomeTypes.find((v) => v === get('용돈/자체수입', '수입출처', '출처', 'incomeType')),
      }),
      time: get('시간', 'time').slice(0, 5),
      source: '거래 파일' as const,
    };
  });
}
export async function ingest(raw: string, base: string, finance: boolean, existing: Item[], filename = '') {
  raw = raw.trim();
  const arr: (Item | null)[] = [];
  let truncated = false,
    history = false;
  const lines = (s: string, date: string) =>
    s
      .split(/\r?\n/)
      .filter((x) => x.trim())
      .forEach((l) => arr.push(parseLine(l, date, finance, history)));
  if (raw.startsWith('BEGIN:VCALENDAR')) {
    const result = await ics(raw, base);
    arr.push(...result.arr);
    truncated = result.truncated;
  } else if (/\.(csv|tsv)$/i.test(filename)) {
    for (const item of csv(raw)) arr.push(item);
  } else if (/^[\[{]/.test(raw) && (/\.json$/i.test(filename) || /^(\[\s*\{|\{\s*")/.test(raw))) {
    const json = JSON.parse(raw);
    const data = Array.isArray(json) ? json : json?.items;
    if (!Array.isArray(data)) throw Error('format');
    for (const x of data) {
      if (x?.mapping) {
        history = true;
        const seen = new Set<string>();
        let node = x.mapping[x.current_node];
        const messages = [];
        if (node)
          while (node && !seen.has(node.id)) {
            seen.add(node.id);
            messages.push(node.message);
            node = x.mapping[node.parent];
          }
        else for (const v of Object.values(x.mapping) as { message: unknown }[]) messages.push(v?.message);
        for (const msg of messages) {
          if (msg?.author?.role !== 'user' || !Array.isArray(msg.content?.parts)) continue;
          const when = Number(msg.create_time);
          for (const p of msg.content.parts)
            if (typeof p === 'string') lines(p, when > 0 ? asKst(when * 1000).slice(0, 10) : base);
        }
      } else if (x?.start && x?.status !== 'cancelled') {
        const from = x.start.dateTime || x.start.date || x.start;
        const to = x.end?.dateTime || x.end?.date || x.end || '';
        arr.push(event(clean(x.summary || x.title), from, to, 'Google 캘린더'));
      } else arr.push(restore(x));
    }
  } else lines(raw, base);
  const suggestion = classifier(existing);
  const valid = arr.filter((i): i is Item => Boolean(i && !issue(i))).map(suggestion.apply);
  const items = additions(valid, existing);
  return {
    items,
    truncated,
    history,
    invalid: arr.length - valid.length,
    duplicates: valid.length - items.length,
  };
}
