import { useState, useMemo } from 'react';
import {
  ArrowDownLeft,
  ArrowUpRight,
  CalendarDays,
  ChevronRight,
  CircleDollarSign,
  Landmark,
  Plus,
  Wallet,
  WalletCards,
  CalendarPlus,
  ArrowRight,
  Eye,
  EyeOff,
} from 'lucide-react';
import {
  inMonth,
  isBalance,
  krw,
  types,
  summary,
  short,
  shift,
  move,
  dayName,
  type DisplayItem,
  type Item,
  type Kind,
} from './records';

type Props = { month: string; add: (kind: Kind) => void; edit: (i: Item) => void };
const colors = [
  '#3182f6',
  '#18b8a6',
  '#ffac44',
  '#9568ef',
  '#f57985',
  '#4c9ec0',
  '#928ce8',
  '#ec8b61',
  '#8394ac',
];
const legend = ['내 일정', '학교', '복습', '금융'];
export const layerKey = 'dbs:planner:layers';
export const hiddenByDefault = legend.slice(1);
const weekdays = ['일', '월', '화', '수', '목', '금', '토'];
const category = (i: DisplayItem) => i.tag || (i.kind === 'event' ? '내 일정' : '금융');
function dates(i: Item) {
  const time = i.time + (i.until ? ' – ' + i.until : '');
  return (i.date === i.end ? '' : short(i.date) + ' ~ ' + short(i.end) + ' · ') + (time || '종일');
}
export function Schedule({
  month,
  add,
  edit,
  items,
  selected,
  select,
  today,
}: Props & {
  items: DisplayItem[];
  selected: string;
  select: (s: string) => void;
  today: string;
}) {
  const [hidden, hide] = useState<string[]>(() => {
    try {
      return JSON.parse(localStorage.getItem(layerKey) || JSON.stringify(hiddenByDefault)).filter((k: string) =>
        legend.includes(k),
      );
    } catch {
      return hiddenByDefault;
    }
  });
  const first = month + '-01',
    last = shift(move(month, 1) + '-01', -1);
  const prefix = new Date(first).getUTCDay();
  const [query, search] = useState('');
  const current = useMemo(
    () =>
      items
        .filter((i) => !hidden.includes(category(i)))
        .flatMap((i) => inMonth(i, first, last))
        .sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time, 'ko')),
    [items, last, first, hidden],
  );
  const dayItems = (date: string) => current.filter((i) => i.date <= date && i.end >= date);
  const [all, showAll] = useState(false);
  const q = query.trim().toLowerCase();
  const list = q
    ? items
        .filter(
          (i) =>
            !hidden.includes(category(i)) &&
            (i.title + ' ' + i.note + ' ' + i.category).toLowerCase().includes(q),
        )
        .sort((a, b) => b.date.localeCompare(a.date))
    : all
      ? current
      : dayItems(selected);
  const [limit, setLimit] = useState(40);
  return (
    <div className="pl-columns">
      <section className="pl-card pl-cal">
        <div className="pl-row pl-layers">
          {legend.map((k) => (
            <button
              key={k}
              className="pl-layer"
              aria-pressed={!hidden.includes(k)}
              onClick={() => {
                const next = hidden.includes(k) ? hidden.filter((x) => x !== k) : [...hidden, k];
                hide(next);
                try {
                  localStorage.setItem(layerKey, JSON.stringify(next));
                } catch {}
              }}
            >
              <i data-type={k} />
              {k}
            </button>
          ))}
        </div>
        <div className="pl-grid">
          {weekdays.map((d) => (
            <b key={d}>{d}</b>
          ))}
          {Array.from({ length: Math.ceil((prefix + Number(last.slice(-2))) / 7) * 7 }, (_, ix) => {
            if (ix < prefix || ix - prefix >= Number(last.slice(-2))) return <span aria-hidden key={ix} />;
            const day = month + '-' + String(ix - prefix + 1).padStart(2, '0');
            const rows = dayItems(day);
            const first =
              rows.find((i) => i.date === day && !i.tag && (!i.repeat || i.repeat === 'once')) ||
              rows.find((i) => i.date === day && i.tag) ||
              rows[0];
            return (
              <button
                key={day}
                aria-pressed={selected === day && !all && !q}
                aria-current={day === today ? 'date' : undefined}
                aria-label={day + ' 일정 ' + rows.length + '건'}
                onClick={() => {
                  select(day);
                  showAll(false);
                  search('');
                  setLimit(40);
                }}
              >
                <b>{ix - prefix + 1}</b>
                <span className="pl-dots">
                  {[...new Set(rows.map(category))].map((k) => (
                    <i key={k} data-type={k} />
                  ))}
                </span>
                {first && <small>{first.title}</small>}
              </button>
            );
          })}
        </div>
        <button
          className="pl-month-link"
          onClick={() => {
            search('');
            showAll(!all);
            setLimit(40);
          }}
        >
          <CalendarDays size={17} />
          {all ? '선택한 날짜 보기' : '이달 전체 일정 ' + current.length + '건'} <ChevronRight size={16} />
        </button>
      </section>
      <section className="pl-card pl-day">
        <div className="pl-row">
          <h2>
            {q
              ? '검색 결과'
              : all
                ? Number(month.slice(-2)) + '월 전체'
                : short(selected) + ' ' + dayName(selected) + '요일'}
          </h2>
          <button className="pl-add" onClick={() => add('event')}>
            <Plus size={17} />
            일정 추가
          </button>
        </div>
        <input
          type="search"
          placeholder="모든 날짜에서 일정 검색"
          aria-label="일정 검색"
          value={query}
          onChange={(e) => {
            search(e.target.value);
            setLimit(40);
          }}
        />
        {!list.length && (
          <div className="pl-empty">
            <CalendarPlus size={33} />
            <b>{q ? '일치하는 일정이 없어요.' : '등록된 일정이 없어요.'}</b>
            {!q && (
              <button onClick={() => add('event')}>
                새 일정 등록하기 <ArrowRight size={15} />
              </button>
            )}
          </div>
        )}
        {list.slice(0, limit).map((i) => (
          <button
            className="pl-entry"
            key={i.id + i.date}
            onClick={() => (i.go ? (location.hash = i.go) : edit(items.find((x) => x.id === i.id)!))}
          >
            <i data-type={category(i)} />
            <span>
              <small>
                {q || all ? i.date.replaceAll('-', '.') + ' · ' : ''}
                {i.kind === 'event' ? dates(i) : types[i.kind] + ' ' + krw(i.amount)}
              </small>
              <strong>{i.title}</strong>
              <small>
                {i.tag ? i.category : i.source === '직접 입력' ? i.category : i.source + ' · ' + i.category}
              </small>
            </span>
            <ChevronRight size={17} />
          </button>
        ))}
        {list.length > limit && (
          <button className="pl-soft" onClick={() => setLimit(limit + 40)}>
            더 보기
          </button>
        )}
      </section>
    </div>
  );
}

const icons = {
  expense: ArrowUpRight,
  income: ArrowDownLeft,
  asset: Landmark,
  debt: WalletCards,
  event: CalendarDays,
};
export function Finance({ month, add, edit, items }: Props & { items: Item[] }) {
  const [show, setShow] = useState(true);
  const [filter, pick] = useState('전체');
  const [query, search] = useState('');
  const [limit, more] = useState(40);
  const currency = (amount: number) => (show ? krw(amount) : '•••• 원');
  const { out, income, net, asset, debt, delta, categories, flows, balances } = summary(items, month);
  const max = Math.max(out, income, 1);
  const visible = flows
    .filter(
      (i) =>
        (filter === '전체' || types[i.kind] === filter) &&
        (i.title + ' ' + i.category + ' ' + i.note).toLowerCase().includes(query.trim().toLowerCase()),
    )
    .sort((a, b) => b.date.localeCompare(a.date));
  function entry(i: Item) {
    const Icon = icons[i.kind];
    return (
      <button key={i.id} className="pl-entry pl-transaction" onClick={() => edit(i)}>
        <span className="pl-symbol" data-kind={i.kind}>
          <Icon size={18} />
        </span>
        <span>
          <strong>{i.title}</strong>
          <small>
            {isBalance(i.kind) ? types[i.kind] + ' · ' : short(i.date) + ' · '}
            {i.category}
          </small>
        </span>
        <b data-kind={i.kind}>
          {show && (i.kind === 'income' ? '+' : i.kind === 'expense' || i.kind === 'debt' ? '−' : '')}
          {currency(i.amount)}
        </b>
      </button>
    );
  }
  return (
    <>
      <div className="pl-money">
        <section className="pl-card pl-net">
          <div className="pl-row">
            <h2>
              <Wallet size={19} />
              현재 순자산
            </h2>
            <button aria-label={show ? '금액 숨기기' : '금액 보기'} onClick={() => setShow(!show)}>
              {show ? <Eye size={19} /> : <EyeOff size={19} />}
            </button>
          </div>
          <strong>{currency(net)}</strong>
          <div className="pl-overview">
            {(
              [
                ['자산', asset],
                ['부채', debt],
              ] as const
            ).map(([name, v]) => (
              <div key={name}>
                <small>{name}</small>
                <b>{currency(v)}</b>
              </div>
            ))}
          </div>
        </section>
        <section className="pl-card pl-flows">
          <div className="pl-row">
            <h2>이달의 수지</h2>
            <strong>
              {show && delta > 0 ? '+' : ''}
              {currency(delta)}
            </strong>
          </div>
          {(
            [
              ['수입', income],
              ['지출', out],
            ] as const
          ).map(([k, v]) => (
            <div key={k} className="pl-track">
              <span>{k}</span>
              <div>
                <i style={{ width: show ? (100 * v) / max + '%' : '0%' }} />
              </div>
              <b>{currency(v)}</b>
            </div>
          ))}
          <div className="pl-row pl-pair">
            <button onClick={() => add('income')}>
              <Plus size={16} />
              수입
            </button>
            <button onClick={() => add('expense')}>
              <Plus size={16} />
              지출
            </button>
          </div>
        </section>
      </div>
      <div className="pl-columns pl-ledger">
        <section className="pl-card">
          <div className="pl-row">
            <h2>거래 내역</h2>
            <small>{visible.length}건</small>
          </div>
          <div className="pl-row pl-toolbar">
            <div className="pl-switch">
              {['전체', '지출', '수입'].map((k) => (
                <button
                  key={k}
                  aria-pressed={filter === k}
                  onClick={() => {
                    pick(k);
                    more(40);
                  }}
                >
                  {k}
                </button>
              ))}
            </div>
            <input
              type="search"
              aria-label="거래 검색"
              placeholder="이달의 거래 검색"
              value={query}
              onChange={(e) => {
                search(e.target.value);
                more(40);
              }}
            />
          </div>
          {visible.slice(0, limit).map(entry)}
          {visible.length > limit && (
            <button className="pl-soft" onClick={() => more(limit + 40)}>
              내역 더 보기
            </button>
          )}
          {!visible.length && (
            <div className="pl-empty">
              <CircleDollarSign size={34} />
              <b>{flows.length ? '조건에 맞는 거래가 없어요.' : '이달의 거래가 없어요.'}</b>
              <button onClick={() => add('expense')}>
                지출 기록하기 <ArrowRight size={15} />
              </button>
            </div>
          )}
        </section>
        <div className="pl-side">
          <section className="pl-card">
            <div className="pl-row">
              <h2>자산과 부채</h2>
              <small>현재 잔액</small>
            </div>
            <p className="pl-caption">
              최신 잔액을 직접 수정하세요. 거래 내역은 잔액에 자동 합산되지 않아요.
            </p>
            {balances.sort((a, b) => a.kind.localeCompare(b.kind) || b.amount - a.amount).map(entry)}
            <div className="pl-row pl-pair">
              <button onClick={() => add('asset')}>
                <Plus size={16} />
                자산
              </button>
              <button onClick={() => add('debt')}>
                <Plus size={16} />
                부채
              </button>
            </div>
          </section>
          <section className="pl-card">
            <h2>어디에 썼나요?</h2>
            {categories.length ? (
              <>
                <div className="pl-mix">
                  {categories.map(([name, v], ix) => (
                    <i
                      key={name}
                      style={{ width: (100 * v) / out + '%', background: colors[ix % colors.length] }}
                    />
                  ))}
                </div>
                {categories.map(([name, v], ix) => (
                  <div key={name} className="pl-split">
                    <i style={{ background: colors[ix % colors.length] }} />
                    <span>{name}</span>
                    <small>{Math.round((100 * v) / out)}%</small>
                    <b>{currency(v)}</b>
                  </div>
                ))}
              </>
            ) : (
              <p className="pl-caption">지출을 등록하면 분류별 비중이 표시돼요.</p>
            )}
          </section>
        </div>
      </div>
    </>
  );
}
