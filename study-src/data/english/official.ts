import { answerRows } from './readingIndex.ts';
import type { StudyQuestion } from '../../../src/types/app';

// Public preview page numbers (PDF index, starting at 1). Solutions are our own.
// Keep the book and audio files at their publishers, including all source credits.
type Preview = [year:number, file:string, exercises:number, answers:string, notes:string[]];
const previews: Preview[] = [
  [2026, '2026학년도_수능특강_영어영역_영어독해연습미리보기_보안[20250109145138842].pdf', 1, '25', [
    '색과 맛, 모양이 바뀐 뒤에도 레몬으로 분류한다. 전형적인 특징에 기대지 않는 판단의 예다.',
    '봉사자가 일할 시간을 관리자가 일방적으로 정하는 방식에 이의를 제기하는 편지다.',
  ]],
  [2025, '2025학년도수능특강영어영역영어독해연습미리보기(해설제외)[20240207103548108].pdf', 2, '4322', [
    '검색 결과의 상위에 오르는 것이 제작 목적이 됐다. 핵심은 콘텐츠를 얼마나 쉽게 찾을 수 있느냐다.',
    '지식을 책에서 쉽게 찾을 수 있으면 스스로 익히는 노력을 덜 하게 된다는 주장이다.',
    '이름은 달라졌지만 같은 사람이니 계속 연락해 달라는 마지막 문장이 편지의 목적을 드러낸다.',
    '불안할 때 나타난 신체 반응이 햇볕을 쬐며 느끼는 평온함으로 바뀐다.',
  ]],
  [2024, '2024학년도_수능특강_영어영역_영어독해연습_미리보기[20230111182250193].pdf', 1, '4', [
    '마땅한 대우를 해야 한다는 원칙을 따르면 용서할 수 없다는 결론에 이른다. 여기서 역설이 생긴다.',
  ]],
  [2023, '2023학년도_EBS_수능특강_영어영역_영어독해연습_미리보기[20220120140938555].pdf', 5, '22334', [
    '자연과학에서 전문가들이 의견을 같이하는 경우와 역사학에서 여러 가설이 공존하는 경우를 대비한다.',
    '어린 물고기가 정착할 때 특정 환경을 고르므로 성체의 서식지만 보호해서는 부족하다.',
    '자기 집단의 신념을 의심하지 않으면 자신과 타인의 생각을 공정하게 검토하기 어렵다.',
    '감각 정보의 일부만 주의를 끌고 신경 자원을 더 배정받아 의식에 떠오른다.',
    '초파리는 걸어도 결과가 달라지지 않는다고 학습한 뒤 덜 걷는다. 예상되는 결과가 행동을 좌우한다.',
  ]],
  [2022, '2022학년도_EBS_수능특강_영어독해연습_미리보기[20210118170335812].pdf', 6, '331554', [
    '창업한 곳에 따라 성장에 필요한 자원을 확보하기가 쉬워지거나 어려워진다.',
    '언론사 합병으로 누가 매체를 통제하고 누구의 이익을 대변하는지가 쟁점이 된다. 경제력과 이념적 영향력이 모두 걸려 있다.',
    '어린 시절의 기억에는 한 개인의 인간관계에 맞추어 수정된 규칙이 담겨 있다.',
    '지도자들이 어떤 관계를 맺고 유지하는 데 힘을 쏟는다는 점이 앞의 리더십 설명을 뒷받침한다.',
    '성격이 겪는 사건에도 영향을 준다는 결과는 두 요인이 따로 작용한다는 가정을 뒤집는다.',
    '웹사이트 제작비를 아끼다가 고객을 잃는 사례다. 작은 돈을 아끼려다 더 큰 손해를 본다는 뜻이다.',
  ]],
  [2021, 'LB00000003965[20200108154353001].pdf', 6, '242432', [
    '음악을 사람들이 함께 만들고 즐기는 장면이 거듭 나온다. 빈칸에는 집단 활동이 어울린다.',
    '교사가 다음 수업에서 무엇을 바꿀지 정하려면 우선 개선할 부분을 구체적으로 찾아야 한다.',
    '단어 하나를 달리 골라도 독자가 받아들이는 인상이 바뀐다.',
    '사회마다 도덕적 판단의 기준이 다르다는 상대주의 관점을 설명한다.',
    '소셜 미디어에 좋은 순간만 골라 보여 주면 실제보다 더 좋은 삶을 사는 듯이 보인다.',
    '금지된 것을 오히려 더 원하게 되는 심리를 가리킨다.',
  ]],
  [2020, 'EBS 2020학년도 수능특강 영어독해연습_미리보기[20190118100627616].pdf', 5, '31211', [
    '얼음은 물보다 밀도가 낮다. 물 위에 뜨는 현상을 나타내는 동사가 필요하다.',
    '침팬지가 물건을 원래 주인에게 돌려주는 행동에 주목하면 상황을 바로잡는다는 뜻이 맞는다.',
    '행동이 무엇을 이루려는 것인지 묻는 대목이 단서다. 그 목표를 나타내는 단어가 들어간다.',
    '관행이 시작된 이유와 그 이유가 사라진 뒤에도 관행이 이어지는 상황을 비교하면 된다.',
    '관객이 지켜보는 가운데 실수가 드러난다는 점을 강조한다.',
  ]],
];

// Map printed pages to question numbers. A shared passage belongs to every question
// in the set, including when a session starts in the middle of that set.
export function readingPages(year:number, unit:number): number[][] {
  if (unit>12) {
    const p=150+26*(unit-13);
    return Array.from({length:28},(_,i)=>i<23?[p+i]:i<25?[p+23]:[p+24,p+25]);
  }
  const start=6+12*(unit-1);
  const shared = year===2026 ? (unit>8?2:0) : (unit>8?3:unit>4?2:0);
  if (!shared) return Array.from({length:12},(_,i)=>[start+i]);
  return [start,start+6].flatMap(p=>[
    [p],[p+1],[p+2],[p+3],...Array.from({length:shared},()=>[p+4,p+5]),
  ]);
}

const reading = previews.flatMap(([year,file,exercises,answers,notes]) => {
  const previewURL = 'https://lwdw.ebsi.co.kr/UpDown/LZ/bookimages/preview/' + encodeURIComponent(file);
  return answerRows[year].flatMap((row,u)=>{
    const unit = u<12 ? String(u+1).padStart(2,'0')+'강' : 'Mini Test '+(u-11);
    const pages = readingPages(year,u+1);
    if (row.length!==pages.length) throw new Error(year+' '+unit+' 문항 수 불일치');
    return Array.from(row, (key,i):StudyQuestion=>{
      const prev = u===0 && i<exercises ? i : u===12 && i+exercises<answers.length ? i+exercises : -1;
      const preview = prev>=0 ? {url:previewURL,page:(year===2020?7:6)+prev} : undefined;
      if (preview && answers[prev]!==key) throw new Error(year+' '+unit+' 미리보기 정답 불일치');
      const prompt = unit+' · '+(u<12?'Exercise '+(i+1):(i+1)+'번');
      return {
        id:'ebs-reading-'+year+'-'+(preview ? prev+1 : 'u'+(u+1)+'-'+(i+1)),
        subject:'english', section:'독해', group:year+'학년도', prompt,
        options:['①','②','③','④','⑤'], answer:Number(key)-1,
        explanation:notes[prev] ?? year+'학년도 · '+prompt+' · 정답 '+'①②③④⑤'[Number(key)-1],
        exam:{year,unit,url:'book:'+year,pages:pages[i],preview},
      };
    });
  });
});

// ETS TOEIC Listening & Reading Sample Test, answer key p. 33.
const ets = 'https://www.ets.org/content/dam/ets-org/fr/pdfs/toeic/toeic-listening-and-reading-sample-test.pdf';
const sets: [part:number, pages:number[], first:number, answers:string][] = [
  [1,[4],1,'AD'], [2,[5],7,'ABAC'],
  [3,[6],32,'BDAACD'], [3,[7],38,'ADCABC'],
  [4,[8],71,'BBDABC'], [4,[9],77,'DDBDBC'],
  [5,[11],101,'DCDDB'], [6,[12],131,'CADB'],
  [7,[13],147,'AD'], [7,[14],149,'BAC'], [7,[15],152,'CC'], [7,[16],161,'ADBA'],
  [7,[17,18],176,'ABDBD'], [7,[19,20],196,'BDACA'],
];

// Viewports within the official 612 × 792 pt pages. Keep diagrams with their listening sets.
const focus: Record<number,[number,number,number,number]> = {
  1:[88,57,420,286], 2:[160,332,278,352], 7:[25,20,540,220],
  32:[30,136,270,245], 35:[300,136,265,268], 38:[30,10,270,242], 41:[300,10,265,419],
  71:[30,136,270,245], 74:[300,136,265,274], 77:[30,10,270,262], 80:[300,10,265,423],
  101:[23,254,271,316], 104:[294,254,266,232],
};

const toeic = sets.flatMap(([part,pages,first,answers]) =>
  Array.from(answers, (key,i): StudyQuestion => {
    const number = first+i;
    const start = first+Math.floor(i/3)*3;
    const column = part===1 ? number : part===2 ? 7 : start;
    const range = part<=2 ? String(number) : start+'_'+(start+2);
    const options = part===2 ? ['A','B','C'] : ['A','B','C','D'];
    const audio = part<=4 ? {
      audio: 'https://www.iibc-global.org/hubfs/library/common_migration/orjp/library/toeic_data/toeic/about/tests/media/Part'+part+'No'+range+'.mp3',
      source: 'https://www.iibc-global.org/toeic/test/lr/about/format/sample0'+part+'.html',
      scriptPage: pages[0]+23,
    } : {};
    return {
      id:'ets-lr-sample-'+number, subject:'english', section:part<=4?'토익 LC':'토익 RC', group:'Part '+part,
      prompt:'ETS 공식 샘플 · '+number+'번', options, answer:options.indexOf(key),
      explanation:'ETS 공식 정답표 · '+number+'번 ('+key+')',
      exam:{url:ets, pages, focus:focus[column], ...audio},
    };
  })
);

export const officialQuestions = [...reading,...toeic];
