import { useState } from 'react';
import { ChevronRight } from 'lucide-react';
import departments from './ministries.json';
import { type Member, byCount, normal, scopeOf } from './model';
import {
  Source,
  Stories,
  Toggle,
  Title,
  Bars,
  Timeline,
  Link,
  Links,
  Jump,
  Save,
  Network,
  useDesk,
} from './ui';

const nec =
  'https://museum.nec.go.kr/museum2018/bbs/2/2/1/20170912155756377100_view.do?article_category=2&article_id=20260219152313385100&bbs_id=20170912155756377100';
const billHome = 'https://likms.assembly.go.kr/bill/main.do';
const checkUrl = 'https://www.korea.kr/news/policyNewsView.do?newsId=148978926';
const gallup = 'https://www.gallup.co.kr/gallupdb/reportContent.asp?seqNo=1671';
const chair: Record<string, string> = {
  국회운영위원회: '한병도',
  법제사법위원회: '서영교',
  정무위원회: '유동수',
  재정경제기획위원회: '조승래',
  교육위원회: '김희정',
  과학기술정보방송통신위원회: '송기헌',
  외교통일위원회: '송석준',
};
const palette = ['#459cfb', '#ff7e81', '#9896ff', '#54d6bf', '#f4c576', '#bcdd7b', '#cca0dd', '#8b99ab'];
const bios: Record<string, string> = {
  이재명: '변호사 출신으로 성남시장과 경기도지사를 거쳐 제21대 대통령에 당선됐습니다.',
  조정식: '제22대 국회 후반기 국회의장입니다. 본회의를 주재하고 국회를 대표합니다.',
  한동훈: '법무부 장관과 국민의힘 대표를 지냈습니다. 현 소속은 아래 국회 명부 기준입니다.',
  이준석: '국민의힘 대표를 지냈고, 개혁신당 소속으로 제21대 대통령선거에 출마했습니다.',
  김민석: '국무총리를 지냈으며, 제22대 국회에서 서울 영등포구을을 대표합니다.',
  정청래: '더불어민주당 대표와 국회 법제사법위원장을 지냈습니다.',
};
const partyInfo: Record<string, string[]> = {
  더불어민주당: [
    '2015년 새정치민주연합에서 당명을 바꿨습니다. 강령은 민주주의와 민생, 포용적 성장을 강조합니다.',
    'https://theminjoo.kr/',
  ],
  국민의힘: [
    '2020년 미래통합당에서 당명을 바꿨습니다. 강령은 자유와 책임, 공정한 기회를 강조합니다.',
    'https://www.peoplepowerparty.kr/',
  ],
  조국혁신당: [
    '2024년 창당했습니다. 검찰과 사법제도 개혁을 주요 과제로 제시해 왔습니다.',
    'https://rebuildingkoreaparty.kr/',
  ],
  개혁신당: [
    '2024년 창당했습니다. 세대 간 형평성과 정치제도 개혁을 주요 의제로 제시해 왔습니다.',
    'https://www.reformparty.kr/',
  ],
};
const memberPath = (m: Member) => 'member/' + encodeURIComponent(m.name + '-' + m.district);
const district = (m: Member) => (m.district.startsWith('세종') ? '세종' : m.district.split(' ')[0]);
export function SeatChart() {
  const { roll } = useDesk();
  const seats = byCount(roll.members.map((m) => m.party));
  const total = roll.members.length;
  const colors = seats.flatMap(([, count], i) => Array<string>(count).fill(palette[i % palette.length]));
  const slots = Array.from({ length: total }, (_, index) => {
    const row = index % 8;
    const count = Math.ceil((total - row) / 8);
    const angle = ((Math.floor(index / 8) + 0.5) * Math.PI) / count;
    const r = 72 + row * 10;
    return { x: 155 - Math.cos(angle) * r, y: 152 - Math.sin(angle) * r, angle };
  }).sort((a, b) => a.angle - b.angle);
  return (
    <>
      <div className="po-seats">
        <svg viewBox="0 0 310 165" role="img" aria-label={'국회 재적 의원 ' + total + '명'}>
          {slots.map((p, i) => (
            <circle key={i} cx={p.x} cy={p.y} r={2.45} fill={colors[i]} />
          ))}
          <text x={155} y={126} textAnchor="middle" fontWeight="750" fontSize="25" fill="white">
            {total}명
          </text>
          <text x={155} y={146} textAnchor="middle" fontSize="11" fill="#b7c2d0">
            재적 과반 {Math.floor(total / 2) + 1}명
          </text>
        </svg>
        <div>
          {seats.map(([party, n], i) => (
            <Link to={'party/' + encodeURIComponent(party)} key={party}>
              <i style={{ background: palette[i % palette.length] }} />
              {party}
              <b>{n}</b>
            </Link>
          ))}
        </div>
      </div>
      <p className="po-caption">
        점 하나는 재적 의원 한 명입니다. 정당별 인원은 {roll.date} 명부에서 집계했습니다. 일반 의결은 재적
        과반 출석과 출석 과반 찬성이 필요합니다.
      </p>
      <div className="po-links">
        <Source url={roll.url}>국회 의원 명부</Source>
        <Source url="https://www.law.go.kr/법령/대한민국헌법/제49조">헌법 제49조</Source>
      </div>
    </>
  );
}
function PersonRows({ members }: { members: Member[] }) {
  return (
    <div className="po-roll">
      {members.map((m) => (
        <Link cls="po-row" key={memberPath(m)} to={memberPath(m)}>
          <div>
            <strong>{m.name}</strong>
            <small>
              {m.party} · {m.district} · {m.won}
            </small>
          </div>
          <ChevronRight size={16} />
        </Link>
      ))}
    </div>
  );
}
export function Person({ id }: { id: string }) {
  const { roll, feed } = useDesk();
  const m = roll.members.find((x) => x.name + '-' + x.district === id);
  const name = m?.name || id.split('-')[0];
  const committees = m?.committee.split(', ').filter(Boolean) ?? [];
  const linked = roll.members.filter((x) => x !== m && committees.some((c) => x.committee.includes(c)));
  const bills = feed.bills.filter((b) => b.detail.includes(name));
  return (
    <>
      <div className="po-heading">
        <h2>{name}</h2>
        <Save name={name} />
      </div>
      {m ? (
        <>
          <p>
            {m.district} · {m.won} · {m.party}
          </p>
          <p>{m.committee}</p>
          <div className="po-links">
            <Jump to={'party/' + m.party} name={m.party + ' 구성'} />
            <Source url={roll.url}>국회 · {roll.date}</Source>
          </div>
        </>
      ) : name === '이재명' ? (
        <Source url="https://en.president.go.kr/president">청와대 · 대통령 약력</Source>
      ) : (
        <Source url={gallup}>한국갤럽 · 인물 선호도</Source>
      )}
      {bios[name] && <p>{bios[name]}</p>}
      {m && linked.length > 0 && (
        <>
          <Title>같은 위원회에서 활동하는 의원</Title>
          <Network center={name} items={linked.slice(0, 6).map((x) => [x.name, x.party, memberPath(x)])} />
          <p className="po-caption">
            {committees.join(' · ')} 중 하나 이상에서 함께 활동하는 의원을 이름순으로 최대 6명 표시합니다.
            친분이나 계파는 추정하지 않습니다.
          </p>
        </>
      )}
      <Title>발언과 최근 보도</Title>
      <Stories
        items={feed.items.filter(
          (n) => n.title.includes(name) || (name === '이재명' && /이 대통령|李대통령|李대통령/.test(n.title)),
        )}
        limit={5}
      />
      {m && (
        <>
          <Title>최근 의안의 대표발의 내역</Title>
          {bills.length ? (
            bills.map((b) => (
              <p key={b.url}>
                <Source url={b.url}>{b.title}</Source>
              </p>
            ))
          ) : (
            <p>최근 수집한 의안에 대표발의 기록이 없습니다. 전체 이력은 의안정보시스템에서 확인하세요.</p>
          )}
          <Source url={billHome}>국회 의안정보시스템</Source>
        </>
      )}
      <Links paths={['dom/6', 'dom/10', 'dom/13']} />
    </>
  );
}
export function Party({ name }: { name: string }) {
  const { roll, feed } = useDesk();
  const members = roll.members.filter((m) => m.party === name);
  const info = partyInfo[name];
  return (
    <>
      <div className="po-heading">
        <h2>
          {name} · {members.length}명
        </h2>
        <Save name={name} />
      </div>
      {info && (
        <>
          <p>{info[0]}</p>
          <Source url={info[1]}>정당 홈페이지 · 강령과 지도부</Source>
        </>
      )}
      <Title hint="의원 지역구 기준">지역별 의석</Title>
      <Bars values={byCount(members.map(district))} unit="명" />
      <Source url={roll.url}>국회 · {roll.date} 의원 명부</Source>
      <Title>최근 입장과 보도</Title>
      <Stories
        items={feed.items.filter((n) => n.title.includes(name.replace('더불어', '')) && scopeOf(n) === 'dom')}
        limit={4}
      />
      <Title>소속 의원</Title>
      <PersonRows members={members} />
      <Links paths={['dom/7', 'dom/12', 'dom/19']} />
    </>
  );
}
function Members({ i }: { i: number }) {
  const { roll } = useDesk();
  const [q, set] = useState('');
  const [region, select] = useState('전체');
  const [cm, pick] = useState('전체');
  const all = roll.members;
  const regions = byCount(all.map(district));
  const committees = byCount(all.flatMap((x) => x.committee.split(', ')));
  const found = all.filter(
    (m) =>
      (region === '전체' || district(m) === region) &&
      (cm === '전체' || m.committee.split(', ').includes(cm)) &&
      normal(Object.values(m).join(' ')).includes(normal(q)),
  );
  return (
    <>
      {(i === 7 || i === 10) && <SeatChart />}
      {i === 10 && (
        <>
          <Title>상임위·특위 구성</Title>
          <p>국회의장 조정식 · 부의장 남인순, 박덕흠</p>
          <select value={cm} aria-label="위원회 선택" onChange={(e) => pick(e.target.value)}>
            <option>전체</option>
            {committees.map(([c, n]) => (
              <option key={c} value={c}>
                {c} · {n}명
              </option>
            ))}
          </select>
          {chair[cm] && <p>후반기 위원장 · {chair[cm]}</p>}
          <Source url="https://pyosim.kr/assembly">의장단·위원장 참고 자료</Source>
        </>
      )}
      {i === 11 && (
        <>
          <Title>지역구별 국회의원</Title>
          <div className="po-regions">
            {regions.map(([r, count]) => {
              const areas: Record<string, string> = {
                인천: '1/1',
                서울: '1/2',
                경기: '1/3',
                강원: '1/4',
                충남: '2/1',
                세종: '2/2',
                충북: '2/3',
                경북: '2/4',
                전북: '3/1',
                대전: '3/2',
                대구: '3/3',
                울산: '3/4',
                전남광주통합특별시: '4/1/5/3',
                경남: '4/3',
                부산: '4/4',
                제주: '5/1',
                비례대표: '5/3/6/5',
              };
              return (
                <button
                  key={r}
                  style={{ gridArea: areas[r] }}
                  aria-pressed={region === r}
                  onClick={() => select(region === r ? '전체' : r)}
                >
                  {r}
                  <b>{count}명</b>
                </button>
              );
            })}
          </div>
          <p className="po-caption">
            지역을 다시 선택하면 전체로 돌아옵니다. 현재 의원 명부 기준이며 비례대표는 별도입니다.
          </p>
          {region !== '전체' && (
            <Bars values={byCount(all.filter((x) => district(x) === region).map((x) => x.party))} unit="명" />
          )}
          <Links paths={['elections', 'dom/17']} />
        </>
      )}
      {i === 6 && (
        <div className="po-links">
          <Jump to="member/이재명" name="이재명 대통령" />
          <Jump to="dom/13" name="차기 지도자 여론조사" />
        </div>
      )}
      <div className="po-search">
        <input
          type="search"
          aria-label="의원 검색"
          placeholder="의원 이름, 정당, 지역구, 위원회 검색"
          value={q}
          onChange={(e) => set(e.target.value)}
        />
        <small>{found.length}명</small>
      </div>
      <PersonRows members={found} />
      <Source url={roll.url}>국회 · {roll.date} 기준</Source>
    </>
  );
}
export function Polls() {
  const { feed } = useDesk();
  const [index, set] = useState(0);
  const [who, choose] = useState('한국갤럽');
  const [point, inspect] = useState(feed.polls.length - 1);
  const polls = feed.polls;
  const p = polls[point];
  const values = polls.map((row) => row.values[index]);
  const labels = ['직무 긍정', '직무 부정', '더불어민주당', '국민의힘'];
  const delta = values[point] - values[point - 1];
  const x = (i: number) => 22 + (i * 396) / Math.max(1, polls.length - 1);
  const y = (v: number) => 145 - 1.65 * v;
  const d = values.map((v, i) => [x(i), y(v)].join(',')).join(' ');
  return (
    <>
      <Toggle items={['한국갤럽', '리얼미터']} active={who} pick={choose} />
      {who === '한국갤럽' && p ? (
        <>
          <Toggle items={labels} active={labels[index]} pick={(s) => set(labels.indexOf(s))} />
          <div className="po-stat">
            {values[point]}%{' '}
            <small>{point ? '직전 조사 대비 ' + (delta > 0 ? '+' : '') + delta + '%p' : ''}</small>
          </div>
          <svg
            className="po-poll"
            viewBox="0 0 440 174"
            role="img"
            aria-label={labels[index] + ' 추이 ' + values.join(', ') + '%'}
          >
            {[20, 40, 60, 80].map((v) => (
              <line key={v} x1={15} x2={425} y1={y(v)} y2={y(v)} stroke="#343b46" />
            ))}
            <polyline points={d} fill="none" stroke="#5ca7ff" strokeWidth="3.4" strokeLinejoin="round" />
            {values.map((v, i) => (
              <g key={i} onClick={() => inspect(i)} style={{ cursor: 'pointer' }}>
                <rect x={x(i) - 16} width={32} height={168} fill="transparent" />
                <circle
                  cx={x(i)}
                  cy={y(v)}
                  r={i === point ? 6 : 3.5}
                  fill={i === point ? '#fff' : '#64adff'}
                />
                <text x={x(i)} y={y(v) - 13} fill="#dce8fd" textAnchor="middle" fontSize="12">
                  {v}
                </text>
                {(!(i % 2) || i === point) && (
                  <text x={x(i)} y="160" fill="#a2acbb" textAnchor="middle" fontSize="11">
                    {polls[i].date.slice(5).replace('-', '.')}
                  </text>
                )}
              </g>
            ))}
          </svg>
          <select aria-label="조사 기간" value={point} onChange={(e) => inspect(+e.target.value)}>
            {polls.map((a, i) => (
              <option key={a.date} value={i}>
                {a.period} · {a.values[index]}%
              </option>
            ))}
          </select>
          <p className="po-caption">
            한국갤럽 자체 조사 · {p.sample} · 전화조사원 인터뷰 · 응답률 {p.response} · {p.margin}
          </p>
          <Source url={p.url}>한국갤럽 조사 결과와 질문지</Source>
          {feed.checked?.polls && (
            <p className="po-caption">한국갤럽 자료 확인 · {feed.checked.polls.slice(0, 16).replace('T', ' ')} KST</p>
          )}
        </>
      ) : (
        <>
          <Title hint="2026년 12월 4주">리얼미터</Title>
          <Bars
            values={[
              ['국정 긍정', 31.6],
              ['국정 부정', 66.5],
              ['더불어민주당', 31.7],
              ['국민의힘', 45.7],
            ]}
            unit="%"
          />
          <p>직전 주와 비교해 긍정 평가는 2.3%p 상승했습니다.</p>
          <p className="po-caption">
            아시아경제 의뢰 · 전국 18세 이상 · 무선 자동응답 · 95% 신뢰수준. 국정 평가는 12월 21~24일 2,020명,
            ±2.2%p, 응답률 3.7%. 정당은 23~24일 1,015명, ±3.1%p, 응답률 3.9%입니다.
          </p>
          <Source url="https://www.newscape.co.kr/news/articleView.html?idxno=126793">
            뉴스케이프 · 12월 28일 보도
          </Source>
        </>
      )}
      <p className="po-caption">
        조사 시점과 응답 방식이 달라 기관 간 수치를 하나의 추세로 연결하지 않습니다.
      </p>
      <Source url="https://www.nesdc.go.kr/">중앙선거여론조사심의위원회</Source>
    </>
  );
}
export function ElectionData() {
  return (
    <>
      <Title hint="2025.06.03">제21대 대통령선거</Title>
      <p>투표율 79.4% · 득표율 상위 두 후보</p>
      <Bars
        values={[
          ['이재명', 49.42],
          ['김문수', 41.15],
        ]}
        unit="%"
      />
      <Source url={nec}>중앙선관위 · 대통령선거</Source>
      <Title hint="2024.04.10">제22대 국회의원선거</Title>
      <Bars
        values={[
          ['지역구', 254],
          ['비례대표', 46],
        ]}
        unit="석"
      />
      <Source url="https://museum.nec.go.kr/museum2018/bbs/2/3/1/20170912155756377100_view.do?article_category=3&article_id=20250813161420182100&bbs_id=20170912155756377100">
        중앙선관위 · 국회의원선거
      </Source>
      <div className="po-links">
        <Source url="https://info.nec.go.kr/">선관위 역대 선거 결과</Source>
      </div>
      <Links paths={['dom/11', 'dom/10', 'world/3']} />
    </>
  );
}
function Budget() {
  const [mode, change] = useState('확정액');
  const rows: [string, number, number][] = [
    ['복지·보건·고용', 264.4, 290.3],
    ['일반·지방행정', 121.4, 149.8],
    ['교육', 99.9, 112.4],
    ['국방', 67.7, 72.7],
    ['산업·중기·에너지', 31.8, 41],
    ['연구개발', 35.5, 39.4],
    ['농림·수산·식품', 28, 31.6],
    ['공공질서·안전', 27.3, 29.1],
    ['사회간접자본', 27.7, 28.9],
    ['환경', 13.9, 14.6],
    ['문화·체육·관광', 9.6, 11.7],
    ['외교·통일', 7, 7],
  ];
  return (
    <>
      <Title hint="2027년 확정예산">총지출</Title>
      <div className="po-stat">
        825조 원 <small>2026 본예산 대비 +97.1조</small>
      </div>
      <Toggle items={['확정액', '전년 대비 증가율']} active={mode} pick={change} />
      <Bars
        values={rows.map(([n, b, a]) => [n, mode === '확정액' ? a : +((a / b - 1) * 100).toFixed(1)])}
        unit={mode === '확정액' ? '조' : '%'}
      />
      <p className="po-caption">
        증가율은 2026년 본예산 대비 2027년 확정액의 변화율입니다. 조 단위로 반올림한 수치로 계산해 원자료와
        차이가 날 수 있습니다. 연구개발 등 일부 분야는 중복됩니다.
      </p>
      <Source url="https://www.nabo.go.kr/board/file/down.do?fid=33319814#page=21">
        국회예산정책처 · 2027년도 예산안 심의결과 11쪽
      </Source>
    </>
  );
}
function Government() {
  const { feed } = useDesk();
  const [index, choose] = useState(3);
  const [name, url, agencies] = departments[index] as [string, string, string[]];
  const roles = [
    '경제정책·조세',
    '연구개발·통신',
    '학교·대학 정책',
    '외교·재외국민 보호',
    '남북관계',
    '법무·출입국',
    '국방 정책',
    '지방행정·재난안전',
    '국가유공자 지원',
    '문화·체육·관광',
    '농정과 식품',
    '산업·통상',
    '복지·보건의료',
    '기후·전력·환경',
    '일자리·노동',
    '성평등·가족 지원',
    '주택·교통',
    '해양·수산',
    '창업·소상공인',
  ];
  return (
    <>
      <div className="po-summary">
        <small>대통령 → 국무총리 → 19개 부</small>
        <h3>
          {name} · {roles[index]}
        </h3>
        {agencies.length > 0 && <p>소속 외청 · {agencies.join(' · ')}</p>}
        <Source url={'https://www.gov.kr' + url}>정부24 · 부처 정보 및 조직도</Source>
      </div>
      <Toggle
        items={departments.map((a) => String(a[0]))}
        active={name}
        pick={(s) => choose(departments.findIndex((a) => a[0] === s))}
      />
      <Source url="https://www.gov.kr/portal/orgInfo">정부24 조직도 · 2026.12.31 확인</Source>
      <Stories
        items={feed.items.filter(
          (s) => s.title.includes(name) || s.title.includes(roles[index].split('·')[0]),
        )}
        limit={3}
      />
    </>
  );
}
function Legislation() {
  const { feed } = useDesk();
  const [stage, set] = useState('전체');
  const [q, search] = useState('');
  const visible = feed.bills.filter(
    (b) =>
      (stage === '전체' || b.stage === stage) && normal(b.title + b.detail + b.number).includes(normal(q)),
  );
  return (
    <>
      <div className="po-flow">
        {['발의', '위원회 심사', '본회의', '공포·시행'].map((s) => (
          <span key={s}>{s}</span>
        ))}
      </div>
      <p className="po-caption">
        국회가 공개한 단계별 최근 의안입니다. 처리 결과와 공포·시행 여부는 각 상세 원문에서 구분해 확인하세요.
      </p>
      {feed.checked?.bills && (
        <p className="po-caption">국회 의안 자료 확인 · {feed.checked.bills.slice(0, 16).replace('T', ' ')} KST</p>
      )}
      <Toggle items={['전체', '접수', '본회의 부의', '본회의 처리']} active={stage} pick={set} />
      <input
        type="search"
        aria-label="법안 검색"
        placeholder="법안, 의원, 의안번호 검색"
        value={q}
        onChange={(e) => search(e.target.value)}
      />
      <div className="po-roll">
        {visible.map((b) => (
          <details key={b.number + b.stage}>
            <summary>
              <small>
                {b.date} · {b.stage}
              </small>
              {b.title}
            </summary>
            <p>
              의안번호 {b.number} · {b.detail}
            </p>
            <Source url={b.url}>국회 심사 경과와 의안 원문</Source>
          </details>
        ))}
        {!visible.length && <p>수집한 최근 의안에서 찾을 수 없어요.</p>}
      </div>
      <Source url={billHome}>전체 의안 검색</Source>
    </>
  );
}
function Editorials() {
  const { feed } = useDesk();
  const articles = feed.items.filter((s) => s.tags.includes('media'));
  const [topic, set] = useState('');
  const words = (title: string) => [
    ...new Set(
      (title.replace(/^\[.*?\]/, '').match(/[가-힣A-Z]{2,}/g) || [])
        .map((w) =>
          w.length < 3 ? w : w.replace(/(에서|으로|에도|에|와|과|의|은|는|가|이|를|을|도|만)$/, ''),
        )
        .filter(
          (w) =>
            w.length > 1 &&
            !/^(정치|칼럼|사설|우리|해야|한다|하는|있다|없다|새해|정부|된다|이제|위한|대한|것인|아닌|이런|어떻|대통령)$/.test(
              w,
            ),
        ),
    ),
  ];
  const byIssue = byCount(articles.flatMap((s) => words(s.title)))
    .filter(
      ([w, n]) =>
        n > 1 && new Set(articles.filter((s) => words(s.title).includes(w)).map((s) => s.source)).size > 1,
    )
    .slice(0, 8);
  const selected = topic || byIssue[0]?.[0] || '전체';
  const items = articles.filter((s) => selected === '전체' || words(s.title).includes(selected));
  return (
    <>
      <p>
        서로 다른 매체의 사설 제목에 함께 등장한 단어입니다. 같은 사건을 다룬 글인지 먼저 확인하고, 각 매체가
        요구한 조치와 근거를 비교해 보세요.
      </p>
      <Toggle items={[...byIssue.map(([w]) => w), '전체']} active={selected} pick={set} />
      {selected === '전체' ? (
        <Stories items={items} limit={10} />
      ) : (
        <>
          <Title hint={new Set(items.map((s) => s.source)).size + '개 매체'}>{selected} 관련 논조</Title>
          {items.map((s) => (
            <div key={s.url} className="po-summary">
              <small>
                {s.source} · {s.at.slice(0, 10)}
              </small>
              <h3>{s.title}</h3>
              <p>
                제목 표현 ·{' '}
                {/규명|밝혀|밝히|수사|해명/.test(s.title)
                  ? '진상 확인 요구'
                  : /해야|하라|하자|필요|촉구/.test(s.title)
                    ? '조치 요구'
                    : /[?？]|인가$|했나$/.test(s.title)
                      ? '의문 제기'
                      : '쟁점 제시'}
              </p>
              <Source url={s.url}>원문에서 근거 확인</Source>
            </div>
          ))}
          <p className="po-caption">제목의 문구로 분류합니다. 글 전체의 입장과 다를 수 있습니다.</p>
        </>
      )}
    </>
  );
}
export function Korea({ i }: { i: number }) {
  const { feed, roll } = useDesk();
  const rows = feed.items;
  const tagged = (key: string) => rows.filter((s) => s.tags.includes(key));
  const [filter, set] = useState('전체');
  if (i >= 6 && i <= 11 && i !== 8 && i !== 9) return <Members i={i} />;
  if (i === 8)
    return (
      <>
        <Title>공식 직책으로 보는 국회 관계망</Title>
        <Network
          center="국회"
          items={['조정식', '남인순', '박덕흠', '한병도', '서영교', '조승래'].flatMap((name, j) => {
            const m = roll.members.find((v) => v.name === name);
            return m
              ? [
                  [
                    name,
                    ['국회의장', '부의장', '부의장', '운영위원장', '법사위원장', '재경위원장'][j],
                    memberPath(m),
                  ] as [string, string, string],
                ]
              : [];
          })}
        />
        <p>
          인물을 누르면 소속 정당과 위원회에서 함께 활동하는 동료가 표시됩니다. 기사에서 함께 언급됐다는
          이유로 계파를 분류하지 않습니다.
        </p>
        <Source url="https://pyosim.kr/assembly">제22대 후반기 의장단·상임위원장</Source>
        <Links paths={['dom/6', 'dom/7', 'dom/10']} />
      </>
    );
  if (i === 9) return <Government />;
  if (i === 12) return <Polls />;
  if (i === 13)
    return (
      <>
        <Title hint="한국갤럽 · 2026.12.1~3">장래 정치 지도자 선호도</Title>
        <Bars
          values={[
            ['한동훈', 10],
            ['오세훈', 8],
            ['조국', 6],
            ['김민석', 4],
            ['장동혁', 4],
          ]}
          unit="%"
          to={(s) => {
            const m = roll.members.find((v) => v.name === s);
            return m ? memberPath(m) : 'member/' + s;
          }}
        />
        <p className="po-caption">
          자유응답 상위 5명 · 유보 54%. 한국갤럽 자체 조사, 전국 만 18세 이상 1,000명, 무선 전화면접, 응답률
          10.3%, 95% 신뢰수준 ±3.1%p.
        </p>
        <Source url={gallup}>원문과 질문지</Source>
        <Stories items={rows.filter((x) => /한동훈|오세훈|조국 |김민석|장동혁/.test(x.title))} />
      </>
    );
  if (i === 14)
    return (
      <>
        {byCount(feed.papers.map((x) => x.source)).map(([source]) => {
          const titles = feed.papers.filter((x) => x.source === source);
          return (
            <div key={source} className="po-summary">
              <Title hint={titles[0].date}>{source}</Title>
              {titles.map((n) => (
                <p key={n.url}>
                  <Source url={n.url}>{n.title}</Source>
                </p>
              ))}
            </div>
          );
        })}
      </>
    );
  if (i === 15) return <Editorials />;
  if (i === 17) {
    const choices = ['전체', '물가', '일자리', '주거', '교육', '의료'];
    const pattern: Record<string, RegExp> = {
      물가: /물가|가격|가계/,
      일자리: /일자리|고용|노동|취업/,
      주거: /주택|주거|부동산|전세/,
      교육: /교육|대학|입시/,
      의료: /의료|의사|병원/,
    };
    return (
      <>
        <Toggle items={choices} active={filter} pick={set} />
        <Stories
          items={tagged('living').filter((s) => filter === '전체' || pattern[filter]?.test(s.title))}
          limit={10}
        />
      </>
    );
  }
  if (i === 18) return <Legislation />;
  if (i === 19)
    return (
      <>
        {[
          [
            '아동수당 연령 확대',
            '단계 시행',
            '2026년 4월, 지급 대상을 9세 미만으로 넓혔습니다. 2030년까지 추가 확대는 연도별 시행 여부를 확인해야 합니다.',
            '148963373',
          ],
          [
            '실노동시간 단축',
            '지원사업 추진',
            '2026년 1월 고용노동부가 이행점검단을 출범시켰습니다. 주 4.5일제 지원사업의 참여 규모와 실제 노동시간 변화를 구분해 봅니다.',
            '148957963',
          ],
        ].map(([title, status, desc, id]) => (
          <div className="po-summary" key={id}>
            <small>{status}</small>
            <h3>{title}</h3>
            <p>{desc}</p>
            <Source url={'https://www.korea.kr/news/policyNewsView.do?newsId=' + id}>정부 발표 원문</Source>
          </div>
        ))}
        <Source url="https://www.president.go.kr/national-tasks">정부 123대 국정과제</Source>
        <Stories items={tagged('promise').filter((n) => /공약|국정과제/.test(n.title))} limit={4} />
      </>
    );
  if (i === 20) return <Budget />;
  if (i === 21)
    return (
      <>
        <Title>조희대 대법원장 탄핵심판</Title>
        <Timeline
          steps={[
            '2026.11.30 전국법관대표회의가 탄핵 중단을 촉구했습니다.',
            '2026.12.10 국회에서 탄핵소추안이 가결됐습니다.',
            '국회 소추와 헌법재판소의 파면 결정은 별개입니다. 심판 일정과 결정문은 헌법재판소에서 확인하세요.',
          ]}
        />
        <div className="po-links">
          <Source url={gallup}>12월 1주 주요 사건</Source>
          <Source url="https://www.gallup.co.kr/gallupdb/reportContent.asp?seqNo=1672">
            12월 2주 주요 사건
          </Source>
          <Source url="https://www.ccourt.go.kr/">헌법재판소</Source>
        </div>
        <Stories items={tagged('case')} />
      </>
    );
  if (i === 22)
    return (
      <>
        <Title>소득세 과표 조정, 이미 시행됐을까</Title>
        <p>
          2026년 12월 발표 기준으로 정부는 6% 구간 상한을 1,400만 원에서 1,500만 원으로 높이는 예시를
          제시했습니다. 15% 구간은 5,000만 원에서 5,300만 원입니다.
        </p>
        <div className="po-summary">
          <h3>발표 시점에는 입법 추진 단계</h3>
          <p>
            정부 설명은 2027년 소득부터 적용하겠다는 계획입니다. 현재 적용 여부는 소득세법 개정·공포와
            부칙으로 확인해야 합니다.
          </p>
        </div>
        <Source url={checkUrl}>정부 정책브리핑 · 세법 개정 계획</Source>
        <Stories items={rows.filter((s) => /과표|소득세/.test(s.title))} limit={3} />
        <Links paths={['dom/18', 'dom/20']} />
      </>
    );
  if (i === 23)
    return (
      <>
        <Title>입법 시한을 앞둔 여야 협상</Title>
        <div className="po-summary">
          <h3>합의안이 나오면</h3>
          <p>상임위 대안과 본회의 안건의 문구가 같은지, 부칙에서 시행을 유예했는지 확인하세요.</p>
        </div>
        <div className="po-summary">
          <h3>일정이 미뤄지면</h3>
          <p>
            효력이 끝나는 조항과 이후 소급 적용 가능성이 쟁점이 됩니다. 다음 회기와 위원회 재논의 일정을
            확인하세요.
          </p>
        </div>
        <Stories items={tagged('assembly')} limit={4} />
        <Links paths={['dom/10', 'dom/18']} />
      </>
    );
  const key: Record<number, string> = {
    1: 'pres',
    2: 'ministries',
    3: 'parties',
    4: 'assembly',
    5: 'shock',
    16: 'social',
  };
  return (
    <>
      {i === 1 && (
        <>
          <div className="po-links">
            <Jump to="member/이재명" name="이재명 대통령" />
            <Source url="https://www.president.go.kr/schedule">공개일정</Source>
            <Source url="https://www.president.go.kr/briefings">청와대 브리핑</Source>
          </div>
          {feed.schedule
            .filter((e) => e.source === '청와대')
            .map((e) => (
              <p key={e.url + e.title}>
                <Source url={e.url}>
                  {e.date} · {e.title}
                </Source>
              </p>
            ))}
        </>
      )}
      {i === 2 && <Links paths={['dom/9', 'dom/19', 'dom/20']} />}
      {i === 3 && <Links paths={['dom/7', 'dom/8', 'dom/12']} />}
      {i === 4 && <Links paths={['dom/10', 'dom/18']} />}
      {i === 16 && (
        <p>
          수집 기사에서 언급된 SNS·유튜브·커뮤니티 이슈입니다. 실제 조회 수나 전체 여론과는 차이가 있습니다.
        </p>
      )}
      <Stories
        items={
          i === 16
            ? rows.filter(
                (s) =>
                  scopeOf(s) === 'dom' && /SNS|커뮤니티|유튜브|온라인|페이스북|가짜뉴스|받글/.test(s.title),
              )
            : tagged(key[i]).filter((s) => i === 1 || scopeOf(s) === 'dom')
        }
        limit={10}
      />
    </>
  );
}
