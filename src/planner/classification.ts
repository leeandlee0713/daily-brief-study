import type { Item } from './records';

export const frequencies = ['고정', '변동', '미지정'] as const;
export const incomeTypes = ['용돈', '자체수입', '미지정'] as const;
export type IncomeFields = {
  frequency: (typeof frequencies)[number];
  incomeType: (typeof incomeTypes)[number];
};

const key = (s: string) => s.normalize('NFKC').toLowerCase().replace(/\s+/g, '');
const rules: [string, RegExp][] = [
  ['구독·멤버십', /구독료|멤버십|멤버쉽/],
  ['기부', /기부|정기후원|후원금/],
  [
    '문화·여가',
    /네이버시리즈|시리즈쿠키|웹툰|웹소설|영화|팝콘티켓|넷플릭스|티빙|왓챠|콘서트|공연|게임|영화관|cgv|메가박스|스포티파이|유튜브프리미엄|관람권/,
  ],
  ['카페', /커피|카페|라떼|아메리카노|스타벅스|컴포즈|공차|이디야|투썸|coffee/],
  ['교통', /버스|지하철|기차|택시|교통|주유|주차|통행료|하이패스|ktx|srt|카카오티/],
  ['반려동물', /반려동물|동물병원|강아지사료|고양이사료/],
  ['건강', /의원|병원|약국|진료|치과|헬스|건강검진/],
  ['주거·통신', /월세|관리비|통신|인터넷요금|전기요금|도시가스|수도요금|휴대폰요금/],
  ['교육', /교재|수강료|학원|등록금|인강|강의료|응시료|학비/],
  [
    '식비',
    /식비|식사|음식|식당|아침|점심|저녁|밥|배달|김밥|편의점|음료|간식|식료|도시락|치킨|피자|버거|떡볶이|삼각김밥|레몬제로|과자|라면/,
  ],
  ['쇼핑', /쇼핑|의류|운동화|신발|티셔츠|화장품|생활용품/],
  // Distinct purposes become selectable categories only after the first matching expense.
  ['경조사', /축의금|부의금|조의금|경조사/],
  ['보험', /보험료/],
  ['세금', /자동차세|재산세|소득세|주민세/],
];

export function incomeFields(item: Item, last?: Item): IncomeFields {
  const text = key(item.title + ' ' + item.category);
  const frequency =
    frequencies.find((v) => v === item.frequency) ??
    (/비정기|불규칙|변동|일회성|일시금|성과급|상여금|건별/.test(text)
      ? '변동'
      : /정기|고정|매월|매달|매주|월급/.test(text)
        ? '고정'
        : (last?.frequency ?? '미지정'));
  const incomeType =
    incomeTypes.find((v) => v === item.incomeType) ??
    (/용돈/.test(text)
      ? '용돈'
      : /자체수입|급여|월급|아르바이트|알바|인건비|사업|배당|이자수입|이자·배당|원고료|외주|과외비|강의료|성과급|상여금|일당|근로소득/.test(
            text,
          )
        ? '자체수입'
        : (last?.incomeType ?? '미지정'));
  return { frequency, incomeType };
}

export const flowLabel = (i: Item) => {
  if (i.kind !== 'income') return i.category;
  const { frequency, incomeType } = incomeFields(i);
  return [
    frequency === '미지정' ? '주기 미지정' : frequency,
    incomeType === '미지정' ? '출처 미지정' : incomeType,
  ].join(' · ');
};

export function classifier(history: Item[]) {
  const previous = new Map<string, Item>();
  const categories = new Set<string>();
  for (const i of history) {
    if (i.kind !== 'expense' && i.kind !== 'income' && i.kind !== 'fixed') continue;
    if (i.kind !== 'income' && i.category && i.category !== '기타') categories.add(i.category);
    const id = (i.kind === 'fixed' ? 'expense' : i.kind) + key(i.title);
    const last = previous.get(id);
    if (!last || last.date + last.time <= i.date + i.time)
      previous.set(id, i.kind === 'income' ? { ...i, ...incomeFields(i) } : i);
  }
  function expense(title: string) {
    const name = key(title);
    const prior = previous.get('expense' + name)?.category;
    if (prior && prior !== '기타') return prior;
    const custom = [...categories].find((c) => key(c) === name);
    if (custom) return custom;
    return rules.find(([, re]) => re.test(name))?.[0] || '기타';
  }
  function apply(i: Item): Item {
    if (i.kind === 'income') return { ...i, ...incomeFields(i, previous.get('income' + key(i.title))) };
    if ((i.kind === 'expense' || i.kind === 'fixed') && (!i.category || i.category === '기타'))
      return { ...i, category: expense(i.title) };
    return i;
  }
  return { expense, apply, categories: [...categories].sort((a, b) => a.localeCompare(b, 'ko')) };
}

export function incomeTotals(rows: Item[]) {
  const frequency: Record<IncomeFields['frequency'], number> = { 고정: 0, 변동: 0, 미지정: 0 };
  const incomeType: Record<IncomeFields['incomeType'], number> = { 용돈: 0, 자체수입: 0, 미지정: 0 };
  for (const row of rows)
    if (row.kind === 'income') {
      const fields = incomeFields(row);
      frequency[fields.frequency] += row.amount;
      incomeType[fields.incomeType] += row.amount;
    }
  return { frequency, incomeType };
}
