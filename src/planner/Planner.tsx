import { useEffect, useState, useMemo } from 'react';
import { ChevronLeft, ChevronRight, FileUp, CalendarRange, WalletCards, ChevronDown } from 'lucide-react';
import type { PlannerTab } from '../components/CategoryTabs';
import { useAppStore } from '../lib/storeContext';
import { academicDates, schoolStore, todayKey, type Entry } from '../lib/school';
import {
  blank,
  dbReadWrite,
  dayKey,
  move,
  monthName,
  validDate,
  type DisplayItem,
  type Item,
  type Kind,
} from './records';
import { Dialog, Editor, Transfer } from './Dialogs';
import { Schedule, Finance, layerKey, hiddenByDefault } from './Panels';
import Inbox from './Inbox';
import { checkLink } from './link';
import './planner.css';

export default function Planner({ tab, inbox }: { tab: PlannerTab; inbox?: boolean }) {
  return inbox ? <Inbox /> : <Dashboard tab={tab} />;
}

function Dashboard({ tab }: { tab: PlannerTab }) {
  const { snap, notify } = useAppStore();
  const [today, now] = useState(todayKey);
  const [selected, select] = useState(today);
  const [visit, reveal] = useState(0);
  const [records, set] = useState<Item[]>([]);
  const [school, update] = useState<Entry[]>([]);
  const [problem, warn] = useState('');
  const [dialog, open] = useState<Item | 'import' | 'reset'>();
  const [undo, remember] = useState<Item[]>([]);
  const [busy, working] = useState(false);
  const [resetError, showError] = useState('');
  const events = records.filter((i) => i.kind === 'event');
  const [ready, loaded] = useState(false);
  const [linked, refreshLink] = useState<Awaited<ReturnType<typeof checkLink>>>();
  const month = selected.slice(0, 7);
  const finance = tab === 'finance';
  useEffect(() => {
    let alive = true;
    async function refresh() {
      void checkLink()
        .then((info) => {
          if (alive) refreshLink(info);
        })
        .catch(() => {});
      const [privateData, campus] = await Promise.allSettled([dbReadWrite(), schoolStore('read')]);
      if (!alive) return;
      if (privateData.status === 'fulfilled') {
        set(privateData.value);
        loaded(true);
      } else loaded(false);
      if (campus.status === 'fulfilled') update(campus.value);
      warn(
        privateData.status === 'rejected'
          ? '브라우저 저장소를 열 수 없어요. 설정에서 사이트 데이터 저장을 허용해 주세요.'
          : campus.status === 'rejected'
            ? '학교에 저장한 기록을 열지 못했어요.'
            : '',
      );
    }
    const tick = () => {
      const date = todayKey();
      now(date);
      if (date !== today) select((d) => (d === today ? date : d));
    };
    const timer = setInterval(tick, 60000);
    void refresh();
    window.addEventListener('focus', refresh);
    const layersChanged = (e: StorageEvent) => {
      if (e.key === layerKey) reveal((n) => n + 1);
    };
    window.addEventListener('storage', layersChanged);
    const channel = typeof BroadcastChannel === 'function' ? new BroadcastChannel('dbs-planner') : null;
    channel?.addEventListener('message', refresh);
    return () => {
      alive = false;
      window.removeEventListener('focus', refresh);
      window.removeEventListener('storage', layersChanged);
      clearInterval(timer);
      channel?.close();
    };
  }, [today]);
  const items = useMemo(() => {
    const list: DisplayItem[] = records.filter(
      (i) => i.kind === 'expense' || i.kind === 'income' || i.kind === 'event',
    );
    const add = (
      id: string,
      date: string,
      end: string,
      title: string,
      tag: string,
      category: string,
      go: string,
    ) => {
      list.push({ ...blank('event', date), id, title, end, tag, category, go });
    };
    academicDates.forEach((e, n) =>
      add('campus-' + n, e.date, e.end, e.title, '학교', '학사일정', '#/school'),
    );
    for (const e of school)
      if (e.kind === 'calendar' || e.kind === 'assignments' || e.kind === 'lectures')
        add(
          'school-' + e.id,
          e.date,
          e.date,
          e.title,
          '학교',
          e.kind === 'assignments'
            ? e.done
              ? '완료한 과제'
              : '과제 마감'
            : e.kind === 'lectures'
              ? '강의공지'
              : '학교 일정',
          e.kind === 'calendar' ? '#/school' : '#/school/' + e.kind,
        );
    const counts = new Map<string, number>();
    for (const r of Object.values(snap.srs)) {
      const day = new Date(r.dueDay * 86400000);
      if (!Number.isFinite(day.getTime())) continue;
      const d = dayKey(day);
      counts.set(d, (counts.get(d) || 0) + 1);
    }
    for (const [date, n] of counts)
      add(
        'study-' + date,
        date,
        date,
        '복습 카드 ' + n + '개',
        '복습',
        '스터디 · 복습 예정일',
        '#/study/review',
      );
    return list;
  }, [records, school, snap.srs]);
  function add(kind: Kind) {
    open(
      blank(
        kind,
        kind === 'event'
          ? selected
          : kind === 'asset' || kind === 'debt' || month === today.slice(0, 7)
            ? today
            : selected,
      ),
    );
  }
  function jump(value: string) {
    if (validDate(value + '-01')) select(value === today.slice(0, 7) ? today : value + '-01');
  }
  async function save(added: Item[], deleted: string[] = [], mode: 'edit' | 'reset' | 'undo' = 'edit') {
    try {
      set(await dbReadWrite(added, deleted, mode));
    } catch {
      return false;
    }
    if (added.length === 1 && !['asset', 'debt', 'fixed'].includes(added[0].kind)) select(added[0].date);
    if (added.length === 1) reveal((n) => n + 1);
    open(undefined);
    if (mode !== 'reset')
      notify(deleted.length ? '삭제했어요.' : added.length + '건을 이 브라우저에 저장했어요.');
    if (typeof BroadcastChannel === 'function') {
      const channel = new BroadcastChannel('dbs-planner');
      channel.postMessage('reload');
      channel.close();
    }
    return true;
  }
  async function reset() {
    working(true);
    if (
      await save(
        [],
        events.map((i) => i.id),
        'reset',
      )
    ) {
      try {
        localStorage.setItem(layerKey, JSON.stringify(hiddenByDefault));
      } catch {}
      remember(events);
      select(today);
      reveal((n) => n + 1);
      notify('캘린더를 비웠어요.');
    } else showError('일정을 비우지 못했어요. 새로고침한 후 다시 시도해 주세요.');
    working(false);
  }
  const actions = { close: () => open(undefined), commit: save };
  const props = { month, add, edit: (i: Item) => open(i) };
  return (
    <div className="planner panel-enter">
      <div className="pl-heading">
        <div className="pl-label">
          {finance ? <WalletCards size={17} /> : <CalendarRange size={17} />}
          {finance ? '나의 금융' : '나의 일정'}
        </div>
        <div className="pl-month">
          <button aria-label="이전 달" onClick={() => jump(move(month, -1))}>
            <ChevronLeft size={20} />
          </button>
          <h1>
            {monthName(month)} <ChevronDown size={16} />
            <input
              aria-label="연월 선택"
              type="month"
              min="1900-01"
              max="2199-12"
              value={month}
              onClick={(e) => {
                try {
                  e.currentTarget.showPicker?.();
                } catch {}
              }}
              onChange={(e) => jump(e.target.value)}
            />
          </h1>
          <button aria-label="다음 달" onClick={() => jump(move(month, 1))}>
            <ChevronRight size={20} />
          </button>
          <button
            className="pl-today"
            onClick={() => {
              select(today);
              reveal((n) => n + 1);
            }}
          >
            {finance ? '이번 달' : '오늘'}
          </button>
        </div>
        <button className="pl-import" disabled={!ready} onClick={() => open('import')}>
          <FileUp size={16} />
          가져오기<span>·백업</span>
        </button>
      </div>
      {!finance && undo.length > 0 && (
        <div className="pl-row pl-undo" role="status">
          <span>일정 {undo.length}건을 비웠어요.</span>
          <button
            className="pl-soft"
            disabled={busy}
            onClick={async () => {
              working(true);
              if (await save(undo, [], 'undo')) remember([]);
              else notify('일부 기록이 변경되어 복원하지 못했어요.');
              working(false);
            }}
          >
            되돌리기
          </button>
        </div>
      )}
      {problem && (
        <p role="alert" className="pl-error">
          {problem}
        </p>
      )}
      {linked?.updated && (
        <button className="pl-soft" onClick={() => open('import')}>
          연결한 파일이 변경됐어요. 새 기록 확인하기
        </button>
      )}
      {!ready && !problem ? (
        <p role="status">기록을 불러오고 있어요.</p>
      ) : (
        ready &&
        (finance ? (
          <Finance {...props} items={records} today={today} />
        ) : (
          <Schedule
            {...props}
            key={month + visit}
            items={items}
            selected={selected}
            select={select}
            today={today}
          />
        ))
      )}
      {dialog === 'reset' ? (
        <Dialog title="캘린더를 비울까요?" close={actions.close}>
          <div className="pl-forms">
            <p>전체 기간의 내 일정 {events.length}건을 삭제해요. 반복 일정도 포함돼요.</p>
            <p className="pl-caption">
              학교·복습·금융 기록은 달력에서만 숨겨요. 원본과 외부 캘린더는 그대로 유지돼요.
            </p>
            {resetError && (
              <p role="alert" className="pl-error">
                {resetError}
              </p>
            )}
            <button className="pl-soft" disabled={busy} onClick={actions.close}>
              취소
            </button>
            <button className="pl-primary pl-danger" disabled={busy || !ready} onClick={reset}>
              {events.length ? '일정 ' + events.length + '건 비우기' : '다른 기록 숨기기'}
            </button>
          </div>
        </Dialog>
      ) : dialog === 'import' ? (
        <Transfer
          {...actions}
          reset={() => {
            showError('');
            open('reset');
          }}
          items={records}
          finance={finance}
          base={today}
          linked={linked}
          refreshLink={refreshLink}
        />
      ) : (
        dialog && (
          <Editor
            {...actions}
            row={dialog}
            history={records}
            editing={records.some((i) => i.id === dialog.id)}
          />
        )
      )}
    </div>
  );
}
