import { useState, useMemo } from 'react';
import FixedExpenses from './FixedExpenses';
import { flowLabel, incomeFields } from './classification';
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
      return JSON.parse(localStorage.getItem(layerKey) || JSON.stringify(hiddenByDefault)).filter(
        (k: string) => legend.includes(k),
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
                {i.tag
                  ? i.category
                  : i.source === '직접 입력'
                    ? flowLabel(i)
                    : i.source + ' · ' + flowLabel(i)}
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
  fixed: CalendarDays,
  expense: ArrowUpRight,
  income: ArrowDownLeft,
  asset: Landmark,
  debt: WalletCards,
  event: CalendarDays,
};
export function Finance({ month, add, edit, items, today }: Props & { items: Item[]; today: string }) {
  const [show, setShow] = useState(true);
  const [filter, pick] = useState('전체');
  const [query, search] = useState('');
  const [limit, more] = useState(40);
  const currency = (amount: number) => (show ? krw(amount) : '•••• 원');
  const [tags, choose] = useState({ category: '', frequency: '', incomeType: '' });
  type Dimension = keyof typeof tags;
  const clearTags = { category: '', frequency: '', incomeType: '' };
  function refine(axis: Dimension, name: string) {
    const kind = axis === 'category' ? '지출' : '수입';
    const next = { ...(filter === kind ? tags : clearTags), [axis]: tags[axis] === name ? '' : name };
    choose(next);
    pick(Object.values(next).some(Boolean) ? kind : '전체');
    more(40);
    search('');
  }
  const { out, income, incomeBreakdown, net, asset, debt, delta, categories, flows, balances } = summary(
    items,
    month,
  );
  const max = Math.max(out, income, 1);
  const visible = flows
    .filter(
      (i) =>
        (filter === '전체' || types[i.kind] === filter) &&
        (!tags.category || i.category === tags.category) &&
        (!tags.frequency || incomeFields(i).frequency === tags.frequency) &&
        (!tags.incomeType || incomeFields(i).incomeType === tags.incomeType) &&
        (i.title + ' ' + flowLabel(i) + ' ' + i.note).toLowerCase().includes(query.trim().toLowerCase()),
    )
    .sort((a, b) => (b.date + b.time).localeCompare(a.date + a.time));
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
            {flowLabel(i)}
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
      <div className="pl-breakdown">
        <section className="pl-card" aria-label="지출 분류">
          <div className="pl-row">
            <h2>지출 분류</h2>
            <small>{categories.length}개 유형</small>
          </div>
          {categories.length ? (
            <>
              <div className="pl-mix" aria-hidden="true">
                {categories.map(([name, v], ix) => (
                  <i
                    key={name}
                    style={{ width: (100 * v) / out + '%', background: colors[ix % colors.length] }}
                  />
                ))}
              </div>
              {categories.map(([name, v], ix) => (
                <button
                  key={name}
                  className="pl-split"
                  aria-pressed={tags.category === name}
                  onClick={() => refine('category', name)}
                >
                  <i style={{ background: colors[ix % colors.length] }} />
                  <span>{name}</span>
                  <small>{Math.round((100 * v) / out)}%</small>
                  <b>{currency(v)}</b>
                </button>
              ))}
            </>
          ) : (
            <p className="pl-caption">지출을 등록하면 분류별 금액과 비중이 표시돼요.</p>
          )}
        </section>
        <section className="pl-card" aria-label="수입 분류">
          <h2>수입 분류</h2>
          {(['frequency', 'incomeType'] as const).map((axis, ix) => {
            const label = ix === 0 ? '지급 주기' : '수입 출처';
            const parts = Object.entries(incomeBreakdown[axis]).filter(
              ([name, value]) => name !== '미지정' || value > 0,
            );
            return (
              <div key={axis} className="pl-income-axis" role="group" aria-label={label}>
                <b>{label}</b>
                <div>
                  {parts.map(([name, v], n) => (
                    <button key={name} aria-pressed={tags[axis] === name} onClick={() => refine(axis, name)}>
                      <span>{name}</span>
                      <b>{currency(v)}</b>
                      <i aria-hidden="true">
                        <i
                          style={{
                            width: (income ? (v * 100) / income : 0) + '%',
                            background: n === 2 ? '#91a4bb' : colors[ix + n * 2],
                          }}
                        />
                      </i>
                    </button>
                  ))}
                </div>
              </div>
            );
          })}
          <p className="pl-caption">
            두 기준을 함께 선택하면 모두 해당하는 거래만 보여요. 수입은 한 번만 합산해요.
          </p>
        </section>
      </div>
      <FixedExpenses
        month={month}
        items={items}
        today={today}
        currency={currency}
        add={() => add('fixed')}
        edit={edit}
      />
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
                    choose(clearTags);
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
          {Object.values(tags).some(Boolean) && (
            <div className="pl-active-tags">
              {(Object.keys(tags) as Dimension[]).map(
                (axis) =>
                  tags[axis] && (
                    <button key={axis} onClick={() => refine(axis, tags[axis])}>
                      {tags[axis] === '미지정' ? (axis === 'frequency' ? '주기 ' : '출처 ') : ''}
                      {tags[axis]} ×
                    </button>
                  ),
              )}
              <b>{currency(visible.reduce((n, i) => n + i.amount, 0))}</b>
            </div>
          )}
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
              {flows.length || filter !== '전체' ? (
                <button
                  onClick={() => {
                    choose(clearTags);
                    pick('전체');
                    search('');
                  }}
                >
                  전체 내역 보기
                </button>
              ) : (
                <button onClick={() => add('expense')}>
                  지출 기록하기 <ArrowRight size={15} />
                </button>
              )}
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
        </div>
      </div>
    </>
  );
}
