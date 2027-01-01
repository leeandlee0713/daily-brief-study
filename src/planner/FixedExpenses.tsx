import { useState } from 'react';
import { CalendarDays, ChevronDown, ChevronRight, Plus, Check } from 'lucide-react';
import { blank, fixedOverview, short, type Item } from './records';

type Props = {
  items: Item[];
  month: string;
  today: string;
  currency: (n: number) => string;
  add: () => void;
  edit: (i: Item) => void;
};

export default function FixedExpenses({ items, month, today, currency, add, edit }: Props) {
  const [expanded, toggle] = useState(false);
  const { rows, other, monthly, annual, due, paid } = fixedOverview(items, month);
  const remaining = rows.filter((r) => !r.paid);
  const next = remaining.find((r) => r.dates.at(-1)! >= today);
  const dayText = (dates: string[]) => dates.map((d) => Number(d.slice(-2)) + '일').join(' 또는 ');
  function record(plan: Item, dates: string[]) {
    const date = dates.find((d) => d === today) ?? dates[0];
    edit({ ...blank('expense', date), title: plan.title, category: plan.category, amount: plan.amount });
  }
  return (
    <section className="pl-card pl-fixed" aria-label="고정지출">
      <div className="pl-row">
        <h2>
          <CalendarDays size={19} />
          고정지출
        </h2>
        <button type="button" className="pl-soft" onClick={add} aria-label="고정지출 추가">
          <Plus size={15} />
          추가
        </button>
      </div>
      {!rows.length && !other.length ? (
        <p className="pl-caption">매달 또는 매년 내는 비용을 등록하면 결제일과 예정액을 확인할 수 있어요.</p>
      ) : (
        <>
          <div className="pl-fixed-totals">
            <div>
              <small>매월 고정액</small>
              <strong>{currency(monthly)}</strong>
            </div>
            <div>
              <small>연 1회 비용</small>
              <strong>{currency(annual)}</strong>
            </div>
            <div>
              <small>이달 미기록 · {remaining.length}건</small>
              <strong>{currency(due - paid)}</strong>
            </div>
          </div>
          <button className="pl-fixed-toggle" aria-expanded={expanded} onClick={() => toggle(!expanded)}>
            <span>
              {next ? (
                <>
                  <b>다음 결제</b> {dayText(next.dates)} · {next.plan.title}
                </>
              ) : rows.length ? (
                remaining.length ? (
                  '결제 내역을 확인해 주세요'
                ) : (
                  '이번 달 결제를 모두 기록했어요'
                )
              ) : (
                '이번 달 결제 예정이 없어요'
              )}
            </span>
            <span>
              {expanded ? '접기' : '전체 ' + (rows.length + other.length) + '건'} <ChevronDown size={16} />
            </span>
          </button>
          {expanded && (
            <>
              <p className="pl-caption">
                이달 예정액 {currency(due)} 중 {currency(paid)}을 기록했어요. 실제 결제 내역만 수지에
                합산해요. 항목을 누르면 금액과 날짜를 수정할 수 있어요.
              </p>
              <div className="pl-fixed-list">
                {rows.map(({ plan, dates, paid }) => (
                  <div className="pl-fixed-line" key={plan.id}>
                    <button onClick={() => edit(plan)} className="pl-fixed-edit">
                      <span>
                        <b>{plan.title}</b>
                        <small>
                          {dayText(dates)} · {plan.category}
                          {plan.cadence === 'yearly' ? ' · 연 1회' : ''}
                        </small>
                      </span>
                      <b>{currency(plan.amount)}</b>
                      <ChevronRight size={15} />
                    </button>
                    {paid ? (
                      <button className="pl-bill-done" onClick={() => edit(paid)}>
                        <Check size={14} />
                        기록됨
                      </button>
                    ) : dates[0] <= today ? (
                      <button className="pl-bill-log" onClick={() => record(plan, dates)}>
                        지출 기록
                      </button>
                    ) : (
                      <small>예정</small>
                    )}
                  </div>
                ))}
              </div>
              {other.length > 0 && (
                <div className="pl-fixed-other">
                  <h3>다른 달 결제</h3>
                  {other.map((plan) => (
                    <button className="pl-fixed-edit" key={plan.id} onClick={() => edit(plan)}>
                      <span>
                        <b>{plan.title}</b>
                        <small>
                          {plan.cadence === 'yearly' ? '매년 ' + short(plan.date) : plan.date + '부터 매월'} ·{' '}
                          {plan.category}
                        </small>
                      </span>
                      <b>{currency(plan.amount)}</b>
                      <ChevronRight size={15} />
                    </button>
                  ))}
                </div>
              )}
            </>
          )}
        </>
      )}
    </section>
  );
}
