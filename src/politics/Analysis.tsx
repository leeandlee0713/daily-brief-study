import {
  ArrowUpRight,
  Fingerprint,
  Milestone,
  ScanText,
  UsersRound,
  Clock3,
  ChevronRight,
} from 'lucide-react';
import { uri, type Brief } from './model';
import { useDesk } from './ui';
import './analysis.css';

const leaders: Record<string, string> = {
  '다카이치 사나에': 'country/JPN/person/1',
  '도널드 트럼프': 'country/USA/person/0',
  김정은: 'country/PRK/person/0',
  이재명: 'member/이재명',
  시진핑: 'country/CHN/person/0',
  '볼로디미르 젤렌스키': 'country/UKR',
  '블라디미르 푸틴': 'country/RUS/person/0',
};
export function Analysis({ data: b }: { data: Brief }) {
  const { roll } = useDesk();
  const percentages = b.figures.filter(([n])=>/^[−-]?\d+(?:\.\d+)?%$/.test(n));
  const extent = percentages.some(([v])=>/^[−-]/.test(v)) ?
    Math.max(...percentages.map(([v])=>Math.abs(parseFloat(v.replace('−','-')))),1) : 100;
  function person(name: string) {
    if (leaders[name]) return leaders[name];
    const m = roll.members.filter((v) => v.name === name);
    if (m.length === 1) return 'member/' + encodeURIComponent(name + '-' + m[0].district);
    return leaders[name];
  }
  return (
    <div className="analysis">
      <section className="an-lead">
        <h3>
          <ScanText size={18} /> 핵심 내용{' '}
          <small>{b.mode === 'edition' ? '원문 요약' : '원문 발췌 · 자동 분석'}</small>
        </h3>
        <h2>{b.head}</h2>
        <p>{b.summary}</p>
        <div className="an-stats">
          {b.figures.map(([value, note], i) => (
            <div key={i}>
              <b>{value}</b>
              <span>{note}</span>
              {percentages.length>1 && percentages.some(([v])=>value===v) &&
               <div className="an-meter"><i style={{width:Math.min(100,100*Math.abs(parseFloat(value.replace('−','-')))/extent)+'%'}}/></div>}
            </div>
          ))}
        </div>
      </section>
      <div className="an-split">
        <section>
          <h3>
            <Clock3 size={18} />
            사건의 배경
          </h3>
          <ol>
            {b.history.map((step, i) => (
              <li key={i}>{step}</li>
            ))}
          </ol>
        </section>
        <section>
          <h3>
            <UsersRound size={18} />
            주요 인물
          </h3>
          {b.people.map(([name, role], i) => {
            const key = person(name);
            const row = (
              <>
                <i aria-hidden="true">{name.slice(0, 1)}</i>
                <div>
                  <b>{name}</b>
                  <p>{role}</p>
                </div>
                {key && <ChevronRight size={15} />}
              </>
            );
            return key ? (
              <a className="an-person" key={i} href={uri(key)}>
                {row}
              </a>
            ) : (
              <div className="an-person" key={i}>
                {row}
              </div>
            );
          })}
        </section>
      </div>
      <section className="an-issue">
        <h3>
          <Fingerprint size={18} />
          쟁점
        </h3>
        <strong>{b.question}</strong>
        <p>{b.issue}</p>
      </section>
      <section className="an-next">
        <h3>
          <Milestone size={18} />
          향후 전망 <small>조건부 분석</small>
        </h3>
        <p>{b.next}</p>
      </section>
    </div>
  );
}
export function Original({ source, url }: { source: string; url: string }) {
  return (
    <a className="an-original" href={url} target="_blank" rel="noopener noreferrer">
      {source} 기사 원문 보기 <ArrowUpRight size={19} />
    </a>
  );
}
