import countries from './countries.json';

export type Brief = {
  head: string;
  summary: string;
  figures: [string, string][];
  history: string[];
  people: [string, string][];
  question: string;
  issue: string;
  next: string;
  mode: 'edition' | 'auto';
};
export type Story = {
  brief?: Brief;
  title: string;
  url: string;
  source: string;
  at: string;
  tags: string[];
  scope: string;
};
export type Member = { name: string; party: string; district: string; committee: string; won: string };
export type Roll = { date: string; url: string; members: Member[] };
export type Feed = {
  updated: string;
  checked?: Partial<Record<'polls' | 'bills' | 'elections', string>>;
  top?: Story[];
  topDate?: string;
  priorBriefs?: Story[];
  items: Story[];
  history: Record<string, Story[]>;
  polls: {
    period: string;
    sample: string;
    margin: string;
    response: string;
    date: string;
    values: number[];
    url: string;
  }[];
  papers: { title: string; source: string; date: string; url: string }[];
  bills: { number: string; stage: string; title: string; url: string; date: string; detail: string }[];
  schedule: { title: string; date: string; url: string; source: string }[];
  elections: { country: string; date: string; title: string; url: string; tentative: boolean }[];
};
export type Nation = {
  name: string;
  region: string;
  id?: number;
  capital: string;
  people: string[];
  history: string[];
  system?: string;
  chamber?: string;
  parties?: string;
  metrics: Record<string, number[]>;
};
// Profile coverage also controls map links, story links, comparisons and IFES election names.
const coverage = {
  KOR: ['South Korea', 'Korea, South', 'Republic of Korea'],
  PRK: ['North Korea', 'Korea, North'],
  CHN: ['China'],
  JPN: ['Japan'],
  TWN: ['Taiwan'],
  IND: ['India'],
  PAK: ['Pakistan'],
  IDN: ['Indonesia'],
  VNM: ['Vietnam', 'Viet Nam'],
  PHL: ['Philippines'],
  THA: ['Thailand'],
  MYS: ['Malaysia'],
  SGP: ['Singapore'],
  MMR: ['Myanmar', 'Burma'],
  AUS: ['Australia'],
  NZL: ['New Zealand'],
  USA: ['United States', 'United States of America'],
  CAN: ['Canada'],
  MEX: ['Mexico'],
  BRA: ['Brazil'],
  ARG: ['Argentina'],
  CHL: ['Chile'],
  CUB: ['Cuba'],
  RUS: ['Russia', 'Russian Federation'],
  UKR: ['Ukraine'],
  GBR: ['United Kingdom'],
  DEU: ['Germany'],
  FRA: ['France'],
  ITA: ['Italy'],
  ESP: ['Spain'],
  NLD: ['Netherlands'],
  BEL: ['Belgium'],
  CHE: ['Switzerland'],
  POL: ['Poland'],
  SWE: ['Sweden'],
  FIN: ['Finland'],
  NOR: ['Norway'],
  DNK: ['Denmark'],
  TUR: ['Turkey', 'Türkiye'],
  IRN: ['Iran'],
  IRQ: ['Iraq'],
  SAU: ['Saudi Arabia'],
  ARE: ['United Arab Emirates'],
  ISR: ['Israel'],
  PSE: ['Palestine', 'Palestinian Territories'],
  YEM: ['Yemen'],
  EGY: ['Egypt'],
  SDN: ['Sudan'],
  NGA: ['Nigeria'],
  ZAF: ['South Africa'],
} satisfies Partial<Record<keyof typeof countries, string[]>>;
export const nations: Record<string, Nation> = Object.fromEntries(
  Object.entries(countries).filter(([code]) => Object.hasOwn(coverage, code)),
);
export const codes = Object.keys(nations).sort((a, b) =>
  nations[a].name.localeCompare(nations[b].name, 'ko'),
);
export const uri = (part: string) => '#/briefing/policy' + (part ? '/' + part : '');
export const dateKey = (d: Date) => d.toLocaleDateString('sv-SE', { timeZone: 'Asia/Seoul' });
export const day = 86400000;
export const ago = (date: string, n: number) =>
  new Date(Date.parse(date) - n * day).toISOString().slice(0, 10);
export const normal = (s: string) => s.toLowerCase().replace(/[\s·\[\]]/g, '');
export const keyOf = (s: Story) =>
  s.at.slice(0, 10) + '/' + encodeURIComponent(Array.from(s.title).slice(0, 72).join(''));
export const number = (n: number) => n.toLocaleString('ko-KR', { maximumFractionDigits: 3 });
export const byCount = (names: string[]) =>
  Object.entries(
    names.reduce<Record<string, number>>((o, n) => {
      if (n) o[n] = (o[n] || 0) + 1;
      return o;
    }, {}),
  ).sort((a, b) => b[1] - a[1]);
export const pages: Record<string, string> = {
  today: 'TODAY',
  dom: '국내정치',
  world: '국제정치',
  data: '데이터센터',
  lab: '정세분석실',
};
export const sections = {
  dom: ['실시간 정치 동향', '정치 프로필', '여론·언론·민심', '정책·입법·정세'],
  world: ['글로벌 정세', '국가별 정치 프로필', '외교·안보·지정학', '국제경제·전략·전망'],
};
export const lists = {
  dom: [
    '오늘의 정치 이슈 TOP 5',
    '대통령 동향',
    '정부 부처별 동향',
    '여야 정당 동향',
    '국회 동향',
    '정치권 돌발 이슈',
    '정치인 프로필',
    '정당별 프로필',
    '정치권 계파·세력 관계도',
    '정부 조직도',
    '국회 구성도',
    '지역별 정치 지도',
    '여론조사 통합 대시보드',
    '차기 정치 지도자 동향',
    '주요 언론사 1면 비교',
    '사설·칼럼 논조 비교',
    '온라인 화제 분석',
    '민생 체감 이슈',
    '주요 법안 추적기',
    '공약 이행 추적기',
    '국가 예산 대시보드',
    '정치·사법 사건 타임라인',
    '정치인 발언 팩트체크',
    '향후 정국 시나리오',
  ],
  world: [
    '세계 정치 이슈 TOP 5',
    '세계 정세 지도',
    '주요국 정상 동향',
    '세계 선거 캘린더',
    '정권 교체 및 정치 위기',
    '주요 외교 일정',
    '국가별 정치 프로필',
    '세계 지도자 프로필',
    '국가별 정당 지도',
    '국가별 권력 관계도',
    '국가별 정치사',
    '국가별 정치·경제 지표',
    '글로벌 동맹 관계도',
    '세계 분쟁 지도',
    '미중 패권 경쟁',
    '국제기구 프로필',
    '세계 군사력 대시보드',
    '북한 정세 브리핑',
    '경제제재 추적기',
    '글로벌 통상 전쟁',
    '세계 자원 패권 지도',
    '지정학적 요충지',
    '국제정세 전망',
    '대한민국 영향 분석',
  ],
};
export type Scope = keyof typeof lists;
export const label = (path: string) => {
  const [s, i] = path.split('/');
  if (s === 'elections') return '선거 데이터';
  if (s === 'weekly') return '주간 정세보고';
  return s === 'country' ? nations[i]?.name : lists[s as Scope]?.[+i] || pages[s];
};
const names: Record<string, RegExp> = {
  KOR: /대한민국|한국(?!당)|한미|한일|한중|국회|여야|더불어민주당|국민의힘|이재명|청와대|Seoul|South Korea/i,
  JPN: /일본|도쿄|다카이치|한일|日[ ,·]|미일|중일|자민당|Japan/i,
  USA: /미국|워싱턴|트럼프|미중|중미|한미|북미|백악관|미일|美|Trump|United States/i,
  CHN: /중국|시진핑|미중|중미|한중|베이징|중일|中[· ,]|China/i,
  PRK: /북한|평양|김정은|북미|北|남북|North Korea/i,
  RUS: /러시아|푸틴|러·우|러,|러군|러시아군|러·북|Russia/i,
  UKR: /우크라|젤렌스키|키이우|Ukraine/i,
  IRN: /(?<![가-힣])이란(?:이|과|의|에|은|,| |$)|테헤란|호르무즈|Iran/i,
  ISR: /이스라엘|네타냐후|Israel/i,
  PSE: /가자지구|팔레스타인|하마스/,
  SDN: /(?<![가-힣])수단(?:군| 내전| 정부|,|의|에서|$)|하르툼/,
  TWN: /대만|타이완|타이베이/,
  ARE: /UAE|아랍에미리트/,
  GBR: /영국|런던|버넘/,
  DEU: /독일|베를린|메르츠/,
  FRA: /프랑스|마크롱/,
  CAN: /캐나다|카니/,
  IND: /인도(?!네시아|적|주의|하|받)|모디/,
  CUB: /쿠바/,
  AUS: /호주|오스트레일리아/,
};
export function matches(title: string, code: string) {
  return names[code]?.test(title) ?? (nations[code]?.name.length > 1 && title.includes(nations[code].name));
}
const linkOrder = [...Object.keys(names).filter((c) => nations[c]), ...codes.filter((c) => !names[c])];
export const linked = (title: string) => linkOrder.filter((c) => matches(title, c));
export const topicRules: [string, RegExp, string, string][] = [
  [
    '국회·입법',
    /국회|상임위|법안|필리버스터|특별법|일몰법|법사위|본회의/,
    'dom/18',
    '표결 결과와 공포일, 시행일이 어떻게 다른지 확인하세요.',
  ],
  [
    '한반도',
    /김정은|북한|평양|비핵화|北|남북/,
    'world/17',
    '공식 담화 이후 회담 일정이나 실제 정책이 바뀌었는지 살펴보세요.',
  ],
  [
    '외교·정상',
    /정상회담|외교|순방|정상회의|(?<!국무)총리|다카이치|한일/,
    'world/5',
    '공동발표에 후속 일정과 담당 기관이 명시됐는지 확인하세요.',
  ],
  [
    '사법',
    /법원|재판|수사|특검|탄핵|검찰|헌재|기소|판결|공소/,
    'dom/21',
    '수사·기소·선고·확정은 서로 다른 단계입니다. 다음 절차와 결정 주체를 확인하세요.',
  ],
  [
    '안보·분쟁',
    /휴전|공습|전쟁|우크라|쿠바|군사|분쟁|가자|미사일/,
    'world/13',
    '합의 발표와 현장 이행을 나눠 보고 운송·에너지 비용의 변화를 확인하세요.',
  ],
  [
    '통상',
    /관세|무역|수출|반도체|희토류|공급망|수입규제/,
    'world/19',
    '적용 품목과 원산지 기준에 따라 한국 기업이 부담할 비용이 달라집니다.',
  ],
  ['제재', /제재|동결/, 'world/18', '제재 대상 명단과 거래 예외, 발효 시점을 확인하세요.'],
  [
    '여론',
    /지지율|여론조사|긍정평가|선호도/,
    'dom/12',
    '같은 조사기관과 방식 안에서 비교하고 표본오차를 확인하세요.',
  ],
  [
    '정당',
    /여야|국민의힘|민주당|당대표|원내대표|공천|개혁신당|비대위/,
    'dom/7',
    '개인 발언이 당론으로 채택됐는지, 의안 처리에 연결되는지 확인하세요.',
  ],
  ['재정', /예산|지출|재정|세금|소득세|과표/, 'dom/20', '정부안과 국회 확정액, 실제 집행액을 구분해 보세요.'],
  [
    '인사',
    /임명|인사청문회|지명|장관|청와대|국무회의|대통령실/,
    'dom/9',
    '후보자 지명과 임명 사이의 검증 절차를 살펴보세요.',
  ],
  [
    '민생',
    /물가|집값|부동산|일자리|의료|연금|교육|주택|고용/,
    'dom/17',
    '대상과 시행 시점이 누구의 생활비에 영향을 주는지 확인하세요.',
  ],
  ['선거', /선거|총선|대선|투표/, 'world/3', '확정된 투표일과 후보 등록, 당선 확정을 나눠 보세요.'],
];
export function topics(s: Story) {
  const world = scopeOf(s) === 'world';
  return topicRules
    .filter(([, r]) => r.test(s.title))
    .map(([name, rule, to, hint]): [string, RegExp, string, string] => {
      if (world && to.startsWith('dom/')) to = name === '정당' ? 'world/8' : 'world/6';
      if (!world && name === '선거') to = 'elections';
      if (name === '국회·입법' && /일몰/.test(s.title))
        hint = '일몰 시한 전 연장안이 가결되는지, 기한을 넘기면 어떤 조항의 효력이 사라지는지 확인하세요.';
      return [name, rule, to, hint];
    });
}
export const tag = (s: Story) => topics(s)[0]?.[0] || (scopeOf(s) === 'dom' ? '국내정치' : '국제정치');
export function scopeOf(s: Story): Scope {
  if (s.brief) return s.scope === 'world' ? 'world' : 'dom';
  if (
    /미중|미·중|한일 정상|한미 정상|프랑스|영국 |독일 |가자지구|시진핑|북미 |대북제재|쿠데타|해외 정상|유럽연합|對中/.test(
      s.title,
    )
  )
    return 'world';
  if (
    /트럼프|중국|일본|북한|러시아|쿠바|김정은|우크라|외교장관|외무장관|이스라엘|유엔|전쟁|공습|관세|미국|다카이치|푸틴|외무부|美|동유럽|대만|베이징|日총리|젤렌스키|미 민주당/.test(
      s.title,
    )
  )
    return 'world';
  if (
    /의총|여야|청와대|국민의힘|민주당|이재명|국회|대법원장|국무총리|법사위|특검|공소청|장동혁|정부|전남광주|한동훈|공천|국민연금|과표|이 대통령|李|李대통령|헌재/.test(
      s.title,
    )
  )
    return 'dom';
  return s.scope === 'world' ? 'world' : 'dom';
}
function terms(title: string) {
  return new Set(
    title
      .replace(/\[.*?\]/g, '')
      .match(/[가-힣]{2,}|[A-Za-z]{3,}/g)
      ?.map((x) => x.slice(0, 3)),
  );
}
export function diverse(rows: Story[], limit = 10) {
  const result: Story[] = [];
  for (const n of rows) {
    const a = terms(n.title);
    if (
      result.some((r) => {
        const b = terms(r.title);
        const shared = [...a].filter((w) => b.has(w)).length;
        return shared >= 3 || (shared >= 2 && shared / Math.min(a.size, b.size) >= 0.4) || r.url === n.url;
      })
    )
      continue;
    result.push(n);
    if (result.length >= limit) break;
  }
  return result;
}
export function rank(feed: Feed, scope: Scope) {
  if (feed.top?.length) return feed.top.filter((s) => s.scope === scope && s.brief).slice(0, 5);
  const rows = feed.items.filter(
    (n) =>
      scopeOf(n) === scope &&
      !n.tags.some((t) => ['media', 'abroad', 'social', 'check'].includes(t)) &&
      !/석권|정부 평가|특교세|공모사업|최우수|마케팅|[가-힣]{2,}(군|시|구), |[가-힣]시청|지역위원회|기업인상|주유소|인증 획득/.test(
        n.title,
      ) &&
      !/유치 기원|기자수첩|뉴스포커스|리포트\]|칼럼\]|탐구\]|전망\]|여행|예능|방송인|논평\]|사설\]|연예인|증시|유가증권|표창|훈장|수상식|시상|수여|오찬|기념식|K팝|공모전|관련주|상한가|유치 성공|신년인사/.test(
        n.title,
      ) &&
      (scope === 'world'
        ? /우크라|젤렌스키|트럼프|중국|일본|북한|러시아|쿠바|김정은|외교장관|외무장관|이스라엘|유엔|전쟁|공습|관세|미국|다카이치|푸틴|외무부|美|대만|베이징|시진핑|이란|가자|유럽|총리|대사관|EU|APEC|NATO|프랑스|인도 |영국|대만|독일/.test(
            n.title,
          )
        : /정부|여야|국회|청와대|국민의힘|민주당|이재명|정당|국무총리|대통령|법안|국무회의|선거|헌재|국민연금|교육부|복지부|특검|대법원/.test(
            n.title,
          )) &&
      !/^\[?(사설|칼럼|영상|기고|만평|기자수첩|포토|시론|동정|부고)|오늘의 일정|운세|복권|총정리|선정한|연예|주식|하이라이트|신년사 모음|선출직|보도자료/.test(
        n.title,
      ),
  );
  const score = (n: Story) =>
    Math.min(2, topics(n).length) * 0.7 +
    (/가결|합의|부결|공포|선고|개정|서명|타결|휴전|대치|무산|임명|승인|공습|결의|취임|철회|회담|시행|제재|선출/.test(
      n.title,
    )
      ? 2.8
      : 0) +
    (/정상회담|조약|의결|예산안|국무회의|국제법|포로|연내 처리|비핵화|한일 정상|개정안|시행령|안보리|관세|소득세|과표|공소청|입법|수출통제/.test(
      n.title,
    )
      ? 2
      : 0) +
    (/연합뉴스|KBS|한겨레|SBS|MBC|YTN|경향신문|중앙일보|한국일보|동아일보|조선일보|JTBC/.test(n.source)
      ? 0.7
      : 0) -
    (Date.parse(feed.updated) - Date.parse(n.at)) / 36000000;
  const sorted = diverse(
    rows.sort((a, b) => score(b) - score(a)),
    55,
  );
  const top: Story[] = [];
  for (const cap of [1, 2, 5])
    for (const n of sorted) {
      if (
        top.includes(n) ||
        top.filter((x) => tag(n) === tag(x)).length >= cap ||
        top.filter((x) => x.source === n.source).length > cap
      )
        continue;
      top.push(n);
      if (top.length === 5) return top;
    }
  return top;
}
const electionCountries = new Map(
  Object.entries(coverage).flatMap(([code, aliases]) =>
    [code, nations[code].name, ...aliases].map((key) => [normal(key), nations[code].name] as const),
  ),
);
export function agenda(feed: Feed) {
  const dates = feed.schedule.map((s) => ({ ...s, kind: '국내' }));
  const meetings = [
    {
      date: '2027-01-11',
      title: '공해 해양생물다양성 협정 첫 당사국 총회 개막',
      source: '유엔',
      url: 'https://indico.un.org/event/1025501/overview',
      kind: '외교',
    },
    {
      date: '2027-01-18',
      title: '다보스 세계경제포럼 연차총회 개막',
      source: 'WEF',
      url: 'https://events.weforum.org/en/events/world-economic-forum-annual-meeting-2027/home',
      kind: '외교',
    },
  ];
  const elections = feed.elections.flatMap((e) => {
    const name = electionCountries.get(normal(e.country));
    if (!name) return [];
    return [{ date: e.date, title: electionName(e, name), source: 'IFES', url: e.url, kind: '선거' }];
  });
  return [...dates, ...meetings, ...elections].sort((a, b) => a.date.localeCompare(b.date));
}
function electionName(e: Feed['elections'][number], name: string) {
  const type = /Presiden/.test(e.title)
    ? '대통령 선거'
    : /Referendum/.test(e.title)
      ? '국민투표'
      : /Senate/.test(e.title)
        ? '상원 선거'
        : /House of Representatives/.test(e.title)
          ? '하원 선거'
          : /Parliament|Assembly/.test(e.title)
            ? '의회 선거'
            : e.title;
  return name + ' ' + type + (e.tentative ? ' (잠정)' : '');
}
