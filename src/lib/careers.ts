import type { CareerTab } from '../components/CategoryTabs';

export type CareerCategory = Exclude<CareerTab, 'explore' | 'saved'>;
export interface CareerEntry {
  id: string;
  category: CareerCategory;
  tags: string[];
  title: string;
  source: string;
  summary: string;
  audience: string;
  steps: string;
  schedule: string;
  url: string;
  extra?: { title: string; url: string };
}

// Stable IDs are also used in local backups. Do not infer an open application from a guide.
export const checkedOn = '2026. 12. 30.';
export const guides: CareerEntry[] = [
  {
    id: 'sports-coach', category: 'certificates', tags: ['스포츠'],
    title: '2급 생활스포츠지도사', source: '국민체육진흥공단',
    summary: '축구·풋살 등 종목별 생활체육 지도 자격',
    audience: '일반과정은 만 18세 이상이에요. 기존 지도자 자격이 있다면 특별과정 대상인지 확인해 보세요.',
    steps: '종목을 선택하고 필기, 실기·구술, 연수 순으로 준비해요. 축구와 풋살은 별도 종목이에요.',
    schedule: '필기와 실기·구술은 접수 기간이 달라요. 응시할 종목의 연간 일정을 확인하세요.',
    url: 'https://sqms.kspo.or.kr/info/licenseInfoLsc2.kspo',
    extra: { title: '시험 일정', url: 'https://sqms.kspo.or.kr/info/schedPlan.kspo?QF_GRADE_CD=LSC2' },
  },
  {
    id: 'it-engineer', category: 'certificates', tags: ['IT·데이터'],
    title: '정보처리기사', source: '한국산업인력공단',
    summary: '소프트웨어 설계부터 개발·테스트까지',
    audience: '소프트웨어 개발이나 시스템 운영을 준비하며 기사 응시자격을 갖춘 사람이 대상이에요.',
    steps: '큐넷에서 학력·경력으로 응시자격을 진단하고, 필기와 실기 출제기준을 각각 확인하세요.',
    schedule: '기사 회차별 접수일과 응시자격 서류 제출 기한을 함께 확인하세요.',
    url: 'https://www.q-net.or.kr/crf005.do?id=crf00503&jmCd=1320',
  },
  {
    id: 'sport-management', category: 'certificates', tags: ['스포츠', '창업'],
    title: '스포츠경영관리사', source: '한국산업인력공단',
    summary: '스포츠 구단 운영과 마케팅·시설 관리',
    audience: '스포츠 산업의 기획·경영 분야를 준비하는 사람에게 적합해요.',
    steps: '스포츠 산업과 경영 이론을 공부한 뒤 실제 구단의 관중 유치나 시설 운영 사례에 적용해 보세요.',
    schedule: '큐넷 종목 페이지에서 해당 연도 시행 회차와 필기·실기 일정을 확인하세요.',
    url: 'https://www.q-net.or.kr/crf005.do?id=crf00503&jmCd=9546',
  },
  {
    id: 'survey', category: 'certificates', tags: ['IT·데이터'],
    title: '사회조사분석사 2급', source: '한국산업인력공단',
    summary: '설문 설계와 통계 분석을 활용한 시장조사',
    audience: '리서치, 공공정책 조사, 고객 분석을 준비하는 사람에게 적합해요.',
    steps: '조사 목적에 맞게 표본을 정하고 설문지를 만든 뒤 통계 프로그램으로 분석하는 연습을 해 보세요.',
    schedule: '종목별 접수일과 실기시험에서 사용할 수 있는 프로그램을 확인하세요.',
    url: 'https://www.q-net.or.kr/crf005.do?id=crf00503&jmCd=9521',
  },
  {
    id: 'counselor', category: 'certificates', tags: ['교육', '취업'],
    title: '직업상담사 2급', source: '한국산업인력공단',
    summary: '직업 정보 분석과 구직자 상담',
    audience: '고용 서비스나 진로 상담 분야에서 일하려는 사람에게 적합해요.',
    steps: '상담 이론과 노동관계법규를 익히고 구직자의 경력에 맞춰 직업을 제안하는 사례를 연습하세요.',
    schedule: '검정형 응시자는 큐넷에서 필기·실기 접수 기간을 따로 확인하세요.',
    url: 'https://www.q-net.or.kr/crf005.do?gSite=Q&id=crf00503&jmCd=9511',
  },
  {
    id: 'convention', category: 'certificates', tags: ['기획'],
    title: '컨벤션기획사 2급', source: '한국산업인력공단',
    summary: '국제회의·전시·행사 기획과 운영',
    audience: '행사 운영사, 전시 기획사, 국제회의 분야를 준비할 때 살펴보세요.',
    steps: '행사 목적과 예산에 맞춰 일정표와 기획안을 만들고 큐넷의 실기 공개 자료를 확인하세요.',
    schedule: '시행 회차, 원서접수 기간과 실기시험 준비물을 확인하세요.',
    url: 'https://www.q-net.or.kr/crf005.do?gSite=Q&id=crf00503&jmCd=9536',
  },
  {
    id: 'work-experience', category: 'activities', tags: ['취업', '기획'],
    title: '미래내일 일경험', source: '고용노동부',
    summary: '기업 인턴이나 팀 프로젝트로 쌓는 직무 경험',
    audience: '실무 경험이 필요한 미취업 청년이 대상이에요. 연령과 취업 상태는 각 공고에서 확인하세요.',
    steps: '인턴형은 기업에서 업무를 맡고, 프로젝트형은 팀으로 기업 과제를 해결해 피드백을 받아요.',
    schedule: '청년일경험 포털에서 지역과 직무를 골라 모집일, 실제 참여 기간과 수당을 비교하세요.',
    url: 'https://yw.work24.go.kr/',
  },
  {
    id: 'public-contest', category: 'activities', tags: ['기획', 'IT·데이터'],
    title: '공공기관 공모전', source: '소통24',
    summary: '정부·지자체의 아이디어, 디자인, 콘텐츠 공모',
    audience: '개인, 팀, 학생 등 지원 범위가 공모전마다 달라요.',
    steps: '기관별 주제에 맞춰 기획안이나 작품을 준비하세요. 출품 규격과 저작권 이용 조건을 먼저 확인하세요.',
    schedule: '공모전 공고에서 주최 기관의 마감 시각과 실제 제출처를 확인하세요.',
    url: 'https://sotong.go.kr/front/epilogue/epilogueBbsListPage.do',
  },
  {
    id: 'sport-intern', category: 'activities', tags: ['스포츠', '취업'],
    title: '체육분야 인턴지원', source: '국민체육진흥공단',
    summary: '스포츠 기업과 협회에서 쌓는 현장 경험',
    audience: '스포츠 산업체나 협·단체에서 일해 보고 싶은 구직자에게 적합해요.',
    steps: '참여 기업의 인턴 채용 공고를 찾아 직무와 근로조건을 확인하세요. 사업의 인건비 지원 대상은 기업이에요.',
    schedule: '기업 선정 일정과 인턴 채용 일정이 달라요. 개별 채용 공고를 기준으로 지원하세요.',
    url: 'https://spobiz.kspo.or.kr/front/html/html.do?sitePage=supportInfoDetail05&tab=tab1&topMenuSeq=1',
  },
  {
    id: 'mentoring', category: 'activities', tags: ['교육', '대학생'],
    title: '대학생 청소년교육지원장학금', source: '한국장학재단',
    summary: '초·중·고 학생 멘토링과 활동 장학금',
    audience: '사업에 참여하는 대학의 재학생 중 소속 대학 선발 기준을 충족해야 해요.',
    steps: '학습 지도와 상담이 가능한 과목·시간대를 정하고 활동 기관과 일정을 조율해요.',
    schedule: '한국장학재단의 사업 기간과 소속 대학의 멘토 모집 기간을 구분하세요.',
    url: 'https://www.kosaf.go.kr/ko/mkinfo.do?pg=PTMKKsSrvMntoringGive_01M&ttab1=1',
  },
  {
    id: 'koica', category: 'activities', tags: ['해외', '교육'],
    title: 'KOICA 해외봉사단', source: '한국국제협력단',
    summary: '현지 기관에서 전공과 경력을 나누는 국제협력 활동',
    audience: '파견 국가와 직종에서 요구하는 전공·자격·경력 등을 갖춘 지원자가 대상이에요.',
    steps: '모집 직종별 업무와 언어 요건을 비교하고 관련 경험을 증빙할 서류를 준비하세요.',
    schedule: '기수별 접수, 선발, 교육과 파견 일정을 함께 확인하세요.',
    url: 'https://kov.koica.go.kr/intro/process.koica',
    extra: { title: '모집 소식', url: 'https://kov.koica.go.kr/' },
  },
  {
    id: 'volunteer', category: 'activities', tags: ['교육', '스포츠'],
    title: '1365 자원봉사', source: '1365 자원봉사포털',
    summary: '지역별 봉사활동 검색과 실적 관리',
    audience: '개인이나 단체로 봉사에 참여할 수 있어요. 활동별 연령·자격 제한을 먼저 살펴보세요.',
    steps: '지역과 관심 분야로 활동을 찾고 담당 기관에 필요한 사전 교육과 실적 인증 방식을 확인하세요.',
    schedule: '모집 마감일과 실제 활동일을 비교한 뒤 참여 가능한 일정을 선택하세요.',
    url: 'https://www.1365.go.kr/vols/main.do',
  },
  {
    id: 'training-card', category: 'grants', tags: ['취업', 'IT·데이터'],
    title: '국민내일배움카드', source: '고용24',
    summary: '직업훈련 수강료 지원',
    audience: '구직자와 재직자 등이 신청할 수 있어요. 직업·소득·재학 상태 등에 따라 발급 제한이 있어요.',
    steps: '카드를 발급받고 훈련 과정을 선택해요. 계좌로 받는 현금과 달리 훈련비 결제에 사용하며 자부담이 생길 수 있어요.',
    schedule: '발급에 걸리는 시간을 고려해 과정별 수강 신청 마감일 전에 준비하세요.',
    url: 'https://www.work24.go.kr/hr/h/a/1100/selectIssuGudn.do',
  },
  {
    id: 'job-aid', category: 'grants', tags: ['취업'],
    title: '국민취업지원제도 구직촉진수당', source: '고용24',
    summary: '구직활동 중 생계 부담을 덜어 주는 수당',
    audience: '국민취업지원제도 Ⅰ유형 참여자 중 구직촉진수당 수급 자격을 인정받은 사람이 대상이에요.',
    steps: '상담을 거쳐 취업활동계획을 세우고 정해진 구직활동을 이행해요. 소득이나 취업 사실은 신고해야 해요.',
    schedule: '개인별 지정일과 회차별 이행 보고·지급 신청 절차를 확인하세요.',
    url: 'https://www.work24.go.kr/ua/z/z/1300/selectEmssRqutIntro.do?intro=8',
  },
  {
    id: 'scholarship', category: 'grants', tags: ['대학생', '교육'],
    title: '국가장학금 Ⅰ유형', source: '한국장학재단',
    summary: '학자금 지원구간에 따른 대학 등록금 지원',
    audience: '국내 대학에 다니는 대한민국 국적 학생 중 지원구간과 성적 등 심사 기준을 충족해야 해요.',
    steps: '신청서를 제출하고 가구원 정보제공 동의와 추가 서류 제출이 필요한지 확인하세요.',
    schedule: '학기별 신청 기간과 서류 마감일이 달라요. 재학생은 원칙적으로 1차에 신청해요.',
    url: 'https://www.kosaf.go.kr/ko/scholar.do?pg=scholarship05_12_01_01_01p',
  },
  {
    id: 'earned-income', category: 'grants', tags: ['생활', '취업'],
    title: '근로장려금', source: '국세청',
    summary: '일하는 저소득 가구의 소득 지원',
    audience: '근로·사업·종교인 소득이 있는 가구 중 소득·재산 등 요건을 충족해야 해요.',
    steps: '가구 유형, 부부 합산 소득과 가구원 재산을 각각 확인하세요. 신청 안내문을 받았더라도 심사를 거쳐요.',
    schedule: '근로소득만 있는 경우와 사업·종교인 소득이 있는 경우의 정기·반기 신청 구분을 확인하세요.',
    url: 'https://www.nts.go.kr/nts/cm/cntnts/cntntsView.do?cntntsId=7783&mi=2452',
  },
  {
    id: 'work-study', category: 'grants', tags: ['대학생', '취업'],
    title: '국가근로장학금', source: '한국장학재단',
    summary: '교내외 근로 시간에 따른 장학금',
    audience: '참여 대학 재학생 중 학자금 지원구간과 성적 등 선발 기준을 충족한 학생이 대상이에요.',
    steps: '장학금을 신청한 뒤 학교 절차에 따라 희망 근로지를 선택하고 선발 결과를 확인해요.',
    schedule: '학기별 장학금 신청과 대학별 근로지 신청 기간을 각각 확인하세요.',
    url: 'https://www.kosaf.go.kr/ko/scholar.do?pg=scholarship05_04_01p',
  },
  {
    id: 'overseas-aid', category: 'grants', tags: ['해외', '취업'],
    title: '해외취업정착지원금', source: '월드잡플러스',
    summary: '해외 취업 초기 현지 정착 비용 지원',
    audience: '해외 취업자 중 해당 연도의 연령·소득·근로계약·취업비자 등 조건을 충족해야 해요.',
    steps: '출국 전 월드잡플러스 가입과 구직 등록 요건을 확인하고 근로계약과 재직 증빙을 준비하세요.',
    schedule: '취업일을 기준으로 적용 연도와 회차별 신청 기간을 확인하세요.',
    url: 'https://www.worldjob.or.kr/ovsea/sbsd.do?menuId=1000000041',
  },
  {
    id: 'startup', category: 'programs', tags: ['창업', '기획'],
    title: '예비창업패키지', source: '창업진흥원',
    summary: '아이디어 검증부터 시제품 제작까지 사업화 지원',
    audience: '기술 창업을 준비하는 예비창업자가 대상이에요. 공고 기준일의 사업자등록·법인 설립 이력을 확인하세요.',
    steps: '고객의 문제, 해결 방법, 시장 검증 계획과 필요한 비용을 사업계획서로 정리하세요.',
    schedule: 'K-Startup에서 해당 연도 예비창업자 모집 공고와 주관기관별 안내를 확인하세요.',
    url: 'https://www.kised.or.kr/menu.es?mid=a10205010000',
    extra: { title: '모집 공고', url: 'https://www.k-startup.go.kr/web/contents/bizpbanc-ongoing.do' },
  },
  {
    id: 'digital-training', category: 'programs', tags: ['IT·데이터', '취업'],
    title: 'K-디지털 트레이닝', source: '고용24',
    summary: 'AI·클라우드·반도체 등 실무 중심 직업훈련',
    audience: '첨단산업이나 디지털 직무로 진입하려는 사람이 대상이에요. 카드 발급 요건과 과정별 선발 기준을 확인하세요.',
    steps: '기관별 프로젝트 주제, 훈련 시간, 자부담과 수료 조건을 비교하세요.',
    schedule: '훈련기관마다 개강일과 선발 일정이 달라요. 서류·면접 일정까지 확인하세요.',
    url: 'https://www.work24.go.kr/cm/c/f/1100/selecSystInfo.do?currentPageNo=1&recordCountPerPage=10&systClId=SC00000197&systId=SI00000621',
  },
  {
    id: 'sport-startup', category: 'programs', tags: ['스포츠', '창업'],
    title: '스포츠산업 창업 지원', source: '국민체육진흥공단',
    summary: '스포츠 분야 창업교육·멘토링과 사업화 지원',
    audience: '스포츠 분야의 예비창업자와 초기 기업 등을 대상으로 해요. 설립 시점에 맞춰 지원 단계를 고르세요.',
    steps: '종목이나 시설의 현장 문제, 첫 고객과 시제품 계획을 정리하고 센터별 보육 내용과 자기부담금을 비교하세요.',
    schedule: '예비초기창업지원센터와 창업도약센터의 모집 기간·업력 기준을 구분하세요.',
    url: 'https://spobiz.kspo.or.kr/front/html/html.do?sitePage=supportInfoDetail04&tab=tab1&topMenuSeq=1',
  },
  {
    id: 'youth-challenge', category: 'programs', tags: ['취업', '생활'],
    title: '청년도전지원사업', source: '고용24',
    summary: '상담과 직무 체험으로 취업 준비 재개',
    audience: '구직을 멈춘 청년, 자립준비청년 등 유형별 참여 요건을 충족해야 해요.',
    steps: '지역 운영기관과 상담하고 자신의 상황에 맞는 단기·중기·장기 프로그램을 선택해요.',
    schedule: '주민등록지와 참여 가능한 지역을 확인한 뒤 운영기관별 모집 일정과 출석 조건을 살펴보세요.',
    url: 'https://www.work24.go.kr/wk/g/b/1100/busiIntro.do',
  },
  {
    id: 'move', category: 'programs', tags: ['해외', '취업'],
    title: 'K-Move 스쿨', source: '월드잡플러스',
    summary: '해외 취업을 위한 어학·직무 연수와 취업 연계',
    audience: '해외 취업을 희망하며 연령과 취업 상태 등 과정별 기준을 충족하는 청년이 대상이에요.',
    steps: '희망 국가의 비자 요건, 연수비 중 본인 부담액, 취업 연계 직종을 비교해요.',
    schedule: '과정별 모집과 연수 개시일, 국내외 교육 기간을 함께 확인하세요.',
    url: 'https://www.worldjob.or.kr/ovsea/sdytrn.do?menuId=1000000042',
  },
  {
    id: 'founder-school', category: 'programs', tags: ['창업'],
    title: '청년창업사관학교', source: '중소벤처기업진흥공단',
    summary: '기술 창업을 위한 코칭·사업화·공간 지원',
    audience: '기술과 사업 아이디어를 보유한 청년 창업자 대상이에요. 대표자 나이와 업력은 해당 모집 공고를 기준으로 해요.',
    steps: '사업계획에 고객 검증 결과와 시제품 제작 일정, 사업비 사용 계획을 포함하세요.',
    schedule: '지역별 입교자 모집 공고에서 접수 기간과 발표평가 일정을 확인하세요.',
    url: 'https://start.kosmes.or.kr/yh_mbi011_001.do',
    extra: { title: '모집 공고', url: 'https://www.k-startup.go.kr/web/contents/bizpbanc-ongoing.do' },
  },
];

export function careerList(tab: CareerTab, saved: string[]) {
  if (tab === 'saved') {
    const byId = new Map(guides.map(g => [g.id, g]));
    return saved.flatMap(id => byId.get(id) ?? []);
  }
  if (tab !== 'explore') return guides.filter(g => g.category === tab);
  // Interleave categories so that all four are represented on the first screen.
  const groups = [...new Set(guides.map(g => g.category))].map(category => guides.filter(g => g.category === category));
  return Array.from({ length: Math.max(...groups.map(group => group.length)) }, (_, i) =>
    groups.flatMap(group => group[i] ?? [])).flat();
}

const normalize = (value: string) => value.toLowerCase().replace(/[\s·-]/g, '');
export function matchesCareer(entry: CareerEntry, query: string, tag: string) {
  if (tag && !entry.tags.includes(tag)) return false;
  const text = normalize([entry.title, entry.source, entry.summary, entry.audience, entry.steps, ...entry.tags].join(' '));
  return query.trim().split(/\s+/).every(term => text.includes(normalize(term)));
}
