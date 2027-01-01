import { useState } from 'react';
import { LockKeyhole } from 'lucide-react';
import { dbReadWrite } from './records';
import { parseChat } from './imports';
import { classifier, flowLabel } from './classification';

// Intake is intentionally separate from the calendar. Never consume URL data or messages from other origins.
export default function Inbox() {
  const [raw, write] = useState('');
  const [busy, set] = useState(false);
  const [error, warn] = useState('');
  const [receipt, show] = useState('');
  const [labels, setLabels] = useState('');
  const [applied, setApplied] = useState('');
  async function loadLabels() {
    try {
      const labels = classifier(await dbReadWrite()).categories;
      setLabels(labels.length ? labels.join(' / ') : '등록한 지출 분류가 없어요.');
    } catch {
      setLabels('분류를 불러오지 못했어요.');
    }
  }
  async function register() {
    show('');
    warn('');
    set(true);
    try {
      const input = parseChat(raw);
      const changed = await dbReadWrite(input, [], 'chat');
      const events = changed.filter((i) => i.kind === 'event').length;
      setApplied(
        [
          ...new Set(
            changed
              .filter((i) => i.kind === 'expense' || i.kind === 'income' || i.kind === 'fixed')
              .map(flowLabel),
          ),
        ].join(' / '),
      );
      if (labels) void loadLabels();
      write('');
      show(
        '저장 완료 · 일정 ' +
          events +
          '건 · 금융 ' +
          (changed.length - events) +
          '건 · 중복 제외 ' +
          (input.length - changed.length) +
          '건',
      );
      if (changed.length && typeof BroadcastChannel === 'function') {
        const channel = new BroadcastChannel('dbs-planner');
        channel.postMessage('reload');
        channel.close();
      }
    } catch (e) {
      warn(
        e instanceof Error && e.message === 'fixed'
          ? '이미 등록한 고정지출의 금액이나 결제일이 달라요. 이번 입력은 저장하지 않았어요. 금융에서 기존 항목을 수정해 주세요.'
          : e instanceof Error && e.message === 'balance'
            ? '같은 이름의 잔액이 여러 개이거나 더 최근 기록이 있어요. 금융에서 확인해 주세요. 이번 입력은 저장하지 않았어요.'
            : '저장하지 못했어요. 입력 형식과 날짜, 금액, 브라우저 저장 권한을 확인해 주세요.',
      );
    } finally {
      set(false);
    }
  }
  return (
    <div className="planner panel-enter">
      <section className="pl-card pl-forms pl-inbox">
        <div className="pl-label">
          <LockKeyhole size={16} />이 브라우저에만 저장
        </div>
        <h1>채팅에서 보낸 기록</h1>
        <p className="pl-caption">
          일정과 금융 내역을 함께 등록할 수 있어요. 같은 기록은 한 번만 저장하고 같은 이름의 자산·부채는 새
          잔액으로 갱신해요.
        </p>
        <textarea
          aria-label="채팅 기록 입력"
          rows={5}
          autoComplete="off"
          spellCheck={false}
          placeholder="일정·금융 항목을 JSON 형식으로 입력해 주세요."
          value={raw}
          disabled={busy}
          onChange={(e) => {
            write(e.target.value);
            warn('');
            show('');
            setApplied('');
          }}
        />
        <button className="pl-primary" disabled={busy || !raw.trim()} onClick={register}>
          내 기록에 저장
        </button>
        {receipt && <p role="status">{receipt}</p>}
        {receipt && applied && <p className="pl-caption">적용한 분류 · {applied}</p>}
        <details
          onToggle={(e) => {
            if (e.currentTarget.open) void loadLabels();
          }}
        >
          <summary>사용 중인 지출 분류</summary>
          <p className="pl-caption">{labels}</p>
        </details>
        {error && (
          <p role="alert" className="pl-error">
            {error}
          </p>
        )}
        <div className="pl-row">
          <a href="#/planner" className="pl-soft">
            일정 보기
          </a>
          <a href="#/planner/finance" className="pl-soft">
            금융 보기
          </a>
        </div>
      </section>
    </div>
  );
}
