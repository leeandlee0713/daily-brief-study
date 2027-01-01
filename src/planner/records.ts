import { classifier, incomeFields, incomeTotals, type IncomeFields } from './classification';

export const types = {
  event: '일정',
  expense: '지출',
  income: '수입',
  asset: '자산',
  debt: '부채',
  fixed: '고정지출',
} as const;
export type Kind = keyof typeof types;
const expenseGroups = [
  '식비',
  '카페',
  '교통',
  '쇼핑',
  '주거·통신',
  '건강',
  '교육',
  '문화·여가',
  '구독·멤버십',
  '기부',
  '기타',
];
export const groups: Record<Kind, string[]> = {
  event: ['개인', '약속', '업무', '학교', '운동', '여행', '기타'],
  expense: expenseGroups,
  fixed: expenseGroups,
  income: ['급여', '용돈', '사업', '이자·배당', '기타'],
  asset: ['입출금', '예금·적금', '주식·펀드', '현금', '부동산', '기타'],
  debt: ['대출', '카드 미결제', '기타'],
};
export const sources = ['직접 입력', 'Google 캘린더', 'Notion', '채팅', '캘린더 파일', '거래 파일'] as const;
export const repeats = { once: '반복 안 함', daily: '매일', weekly: '매주 같은 요일', mwf: '매주 월·수·금' };
export type Item = Partial<IncomeFields> & {
  id: string;
  kind: Kind;
  date: string;
  end: string;
  time: string;
  until: string;
  title: string;
  note: string;
  category: string;
  amount: number;
  source: (typeof sources)[number];
  repeat?: keyof typeof repeats;
  cadence?: 'monthly' | 'yearly';
  alternateDay?: number;
};
export type DisplayItem = Item & { go?: string; tag?: string };
export const krw = (v: number) => v.toLocaleString('ko-KR') + '원';
export const dayName = (s: string) => '일월화수목금토'[new Date(s + 'T00:00:00Z').getUTCDay()];
export const monthName = (s: string) => s.slice(0, 4) + '년 ' + Number(s.slice(5, 7)) + '월';
export const short = (s: string) => Number(s.slice(5, 7)) + '월 ' + Number(s.slice(8)) + '일';
export const dayKey = (d: Date) => d.toISOString().slice(0, 10);
export const shift = (date: string, n: number) =>
  dayKey(new Date(Date.parse(date + 'T00:00:00Z') + n * 86400000));
export const move = (month: string, n: number) => {
  const [y, m] = month.split('-').map(Number);
  return dayKey(new Date(Date.UTC(y, m - 1 + n, 1))).slice(0, 7);
};
export const validDate = (s: string) =>
  typeof s === 'string' &&
  /^(?:19|20|21)\d\d-\d\d-\d\d$/.test(s) &&
  Number.isFinite(Date.parse(s)) &&
  dayKey(new Date(s)) === s;
export function blank(kind: Kind, date: string): Item {
  return {
    id: crypto.randomUUID(),
    kind,
    date,
    end: date,
    time: '',
    until: '',
    title: '',
    note: '',
    category: kind === 'income' || kind === 'expense' || kind === 'fixed' ? '기타' : groups[kind][0],
    ...(kind === 'fixed' && { cadence: 'monthly' as const }),
    amount: 0,
    source: '직접 입력',
  };
}
export const isBalance = (kind: Kind) => kind === 'asset' || kind === 'debt';
export function issue(i: Item) {
  if (!Object.hasOwn(types, i.kind) || !i.title?.trim()) return '이름을 입력해 주세요.';
  if (i.title.length > 250 || i.note.length > 1200 || i.category.length > 60)
    return '이름은 250자, 메모는 1,200자까지 입력할 수 있어요.';
  if (!validDate(i.date)) return '날짜를 확인해 주세요.';
  if (i.kind === 'fixed') {
    if (i.cadence !== 'monthly' && i.cadence !== 'yearly') return '결제 주기를 확인해 주세요.';
    if (
      i.alternateDay !== undefined &&
      (!Number.isInteger(i.alternateDay) ||
        i.alternateDay < 1 ||
        i.alternateDay > 31 ||
        i.alternateDay === Number(i.date.slice(-2)))
    )
      return '다른 결제일은 기본 결제일과 다른 1~31일로 입력해 주세요.';
  }
  if (i.kind === 'event') {
    if (i.repeat && i.repeat !== 'once' && i.date !== i.end) return '반복 일정은 하루 단위로 등록해 주세요.';
    if (!validDate(i.end) || i.end < i.date) return '종료일을 시작일 이후로 정해 주세요.';
    if ([i.time, i.until].some((t) => t && !/^([01]\d|2[0-3]):[0-5]\d$/.test(t)))
      return '시간을 확인해 주세요.';
    if (i.until && (!i.time || (i.date === i.end && i.time >= i.until)))
      return '종료 시간을 시작 시간 이후로 정해 주세요.';
  } else if (
    !Number.isSafeInteger(i.amount) ||
    i.amount < (isBalance(i.kind) ? 0 : 1) ||
    i.amount > 999999999999999
  )
    return '금액을 원 단위로 확인해 주세요.';
  return '';
}
export function total(items: Item[], kind: Kind) {
  return items.reduce((sum, i) => sum + (i.kind === kind ? i.amount : 0), 0);
}
export function summary(items: Item[], month: string) {
  const flows = items.filter(
    (i) => i.date.startsWith(month) && (i.kind === 'expense' || i.kind === 'income'),
  );
  const balances = items.filter((i) => isBalance(i.kind));
  const out = total(flows, 'expense'),
    income = total(flows, 'income');
  const asset = total(balances, 'asset'),
    debt = total(balances, 'debt');
  const byGroup = new Map<string, number>();
  for (const i of flows)
    if (i.kind === 'expense') byGroup.set(i.category, (byGroup.get(i.category) || 0) + i.amount);
  return {
    flows,
    balances,
    out,
    income,
    incomeBreakdown: incomeTotals(flows),
    asset,
    debt,
    net: asset - debt,
    delta: income - out,
    categories: [...byGroup].sort((a, b) => b[1] - a[1]),
  };
}
const titleKey = (s: string) => s.normalize('NFKC').toLowerCase().replace(/\s/g, '');
export const fixedKey = (i: Item) => JSON.stringify(['fixed', titleKey(i.title), i.cadence]);

export function fixedOverview(items: Item[], month: string) {
  const plans = items.filter((i) => i.kind === 'fixed');
  const charges = items.filter((i) => i.kind === 'expense' && i.date.startsWith(month));
  const monthly = plans.filter((i) => i.cadence === 'monthly' && i.date.slice(0, 7) <= month);
  const annual = plans.filter((i) => i.cadence === 'yearly' && i.date.slice(0, 4) <= month.slice(0, 4));
  const end = Number(shift(move(month, 1) + '-01', -1).slice(-2));
  const at = (day: number) => month + '-' + String(Math.min(end, day)).padStart(2, '0');
  const rows = [...monthly, ...annual.filter((i) => i.date.slice(5, 7) === month.slice(5))]
    .map((plan) => {
      const first = at(Number(plan.date.slice(-2)));
      const dates = [...new Set([first, ...(plan.alternateDay ? [at(plan.alternateDay)] : [])])].sort();
      const paid = charges.find(
        (i) => titleKey(i.title) === titleKey(plan.title) && i.amount === plan.amount,
      );
      if (paid) charges.splice(charges.indexOf(paid), 1);
      return { plan, dates, paid };
    })
    .sort((a, b) => a.dates[0].localeCompare(b.dates[0]) || a.plan.title.localeCompare(b.plan.title, 'ko'));
  const other = plans
    .filter((i) => !rows.some((row) => row.plan.id === i.id))
    .sort((a, b) => a.date.localeCompare(b.date));
  return {
    rows,
    other,
    monthly: total(monthly, 'fixed'),
    annual: total(annual, 'fixed'),
    due: total(
      rows.map((r) => r.plan),
      'fixed',
    ),
    paid: total(
      rows.filter((r) => !!r.paid).map((r) => r.plan),
      'fixed',
    ),
  };
}
export const fingerprint = (i: Item) =>
  i.kind === 'fixed'
    ? fixedKey(i)
    : JSON.stringify([
        i.kind,
        i.date,
        i.time,
        i.end,
        i.until,
        i.title.trim().replace(/\s+/g, ' '),
        i.amount,
        i.repeat || 'once',
      ]);
export function inMonth(i: DisplayItem, first: string, last: string) {
  if (i.date > last) return [];
  if (!i.repeat || i.repeat === 'once' || i.kind !== 'event') return i.end >= first ? [i] : [];
  const list: DisplayItem[] = [];
  for (let date = i.date < first ? first : i.date; date <= last; date = shift(date, 1)) {
    const day = dayName(date);
    if (i.repeat === 'weekly' && day !== dayName(i.date)) continue;
    if (i.repeat === 'mwf' && !'월수금'.includes(day)) continue;
    list.push({ ...i, date, end: date });
  }
  return list;
}
export function additions(incoming: Item[], saved: Item[]) {
  const ids = new Set(saved.map((i) => i.id));
  const seen = new Map<string, number>();
  for (const i of saved) seen.set(fingerprint(i), (seen.get(fingerprint(i)) || 0) + 1);
  return incoming.filter((i) => {
    const key = fingerprint(i),
      n = seen.get(key) || 0;
    if (n && i.kind !== 'fixed') seen.set(key, n - 1);
    if (n || ids.has(i.id) || issue(i)) return false;
    if (i.kind === 'fixed') seen.set(key, 1);
    ids.add(i.id);
    return true;
  });
}

export function chatChanges(incoming: Item[], saved: Item[]) {
  const seen = new Set(saved.map(fingerprint));
  const changed: Item[] = [];
  const balances = new Set<string>();
  const suggestion = classifier(saved);
  const plans = new Map(saved.filter((i) => i.kind === 'fixed').map((i) => [fixedKey(i), i]));
  for (const raw of incoming) {
    const item = suggestion.apply(raw);
    const key = fingerprint(item);
    if (item.kind === 'fixed') {
      const prior = plans.get(key);
      const sameDay =
        prior &&
        (item.cadence === 'yearly'
          ? prior.date.slice(5) === item.date.slice(5)
          : prior.date.slice(-2) === item.date.slice(-2));
      if (prior && (prior.amount !== item.amount || !sameDay || prior.alternateDay !== item.alternateDay))
        throw Error('fixed');
      plans.set(key, item);
    }
    if (seen.has(key)) continue;
    seen.add(key);
    if (!isBalance(item.kind)) {
      changed.push(item);
      continue;
    }
    const name = item.title.replace(/\s/g, '');
    const matches = saved.filter((i) => i.kind === item.kind && i.title.replace(/\s/g, '') === name);
    if (matches.length > 1 || matches[0]?.date > item.date || balances.has(item.kind + name))
      throw Error('balance');
    balances.add(item.kind + name);
    changed.push(
      matches.length ? { ...matches[0], date: item.date, end: item.date, amount: item.amount } : item,
    );
  }
  return changed;
}

// Read, deduplicate and write within one transaction, even if two tabs submit at once.
export async function dbReadWrite(
  add: Item[] = [],
  remove: string[] = [],
  mode: 'edit' | 'reset' | 'undo' | 'chat' = 'edit',
): Promise<Item[]> {
  const db = await new Promise<IDBDatabase>((resolve, reject) => {
    const r = indexedDB.open('daily-brief-study:planner', 1);
    r.onupgradeneeded = () => r.result.createObjectStore('records', { keyPath: 'id' });
    r.onsuccess = () => resolve(r.result);
    r.onerror = () => reject(r.error);
  });
  try {
    return await new Promise<Item[]>((resolve, reject) => {
      const tx = db.transaction(
        'records',
        add.length || remove.length || mode !== 'edit' ? 'readwrite' : 'readonly',
      );
      const store = tx.objectStore('records');
      let result: Item[] = [];
      function write(saved: Item[]) {
        try {
          if (mode === 'chat') {
            result = chatChanges(add, saved);
            for (const i of result) store.put(i);
            return;
          }
          if (mode === 'reset') {
            const events = new Set(saved.filter((i) => i.kind === 'event').map((i) => i.id));
            if (events.size !== remove.length || remove.some((id) => !events.has(id))) throw Error('changed');
          }
          if (mode === 'undo' && additions(add, saved).length !== add.length) throw Error('changed');
          for (const id of remove) store.delete(id);
          for (const i of add) store.put(i);
          const items = store.getAll();
          items.onsuccess = () => {
            result = (items.result as Item[]).map((i) =>
              i.kind === 'income' ? { ...i, ...incomeFields(i) } : i,
            );
          };
        } catch (err) {
          tx.abort();
          reject(err);
        }
      }
      if (mode === 'edit') write([]);
      else {
        const current = store.getAll();
        current.onsuccess = () => write(current.result);
      }
      tx.oncomplete = () => resolve(result);
      tx.onabort = () => reject(tx.error);
    });
  } finally {
    db.close();
  }
}
