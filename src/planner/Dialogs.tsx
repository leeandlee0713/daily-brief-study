import { useEffect, useState, useRef, useMemo, type ReactNode } from 'react';
import { classifier, flowLabel, frequencies, incomeTypes } from './classification';
import { X, Download, FileUp, Trash2, Check, LockKeyhole } from 'lucide-react';
import { groups, issue, isBalance, types, krw, repeats, fixedKey, type Item, type Kind } from './records';
import { won, ingest } from './imports';
import { picker, linkFile, checkLink, type LinkedFile } from './link';

type Actions = { close: () => void; commit: (added: Item[], deleted?: string[]) => Promise<boolean> };
export function Dialog({
  title,
  children,
  close,
}: {
  title: string;
  children: ReactNode;
  close: () => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const dlg = ref.current!;
    dlg.showModal();
    return () => dlg.close();
  }, []);
  return (
    <dialog ref={ref} onCancel={close} data-no-swipe aria-label={title} className="pl-dialog">
      <div className="pl-row pl-dtop">
        <h2>{title}</h2>
        <button aria-label="닫기" onClick={close}>
          <X size={21} />
        </button>
      </div>
      {children}
    </dialog>
  );
}
export function Editor({
  row,
  editing,
  close,
  commit,
  history,
}: Actions & { row: Item; editing: boolean; history: Item[] }) {
  const [item, set] = useState(row);
  const suggestions = useMemo(() => classifier(history), [history]);
  const [automatic, auto] = useState(!editing);
  const [custom, create] = useState(false);
  const [customName, rename] = useState('');
  const fixed = item.kind === 'fixed';
  const spending = fixed || item.kind === 'expense';
  const classified = item.kind === 'income' || (spending && automatic) ? suggestions.apply(item) : item;
  const extraCategories = spending ? suggestions.categories : [];
  const options = [...new Set([...groups[item.kind], ...extraCategories, classified.category])];
  const [amount, money] = useState(row.amount || (isBalance(row.kind) && editing) ? String(row.amount) : '');
  const [error, warn] = useState('');
  const [removing, remove] = useState(false);
  const [busy, wait] = useState(false);
  const event = item.kind === 'event',
    balance = isBalance(item.kind);
  function patch(props: Partial<Item>) {
    set({ ...item, ...props });
    warn('');
    remove(false);
  }
  async function submit(del: boolean) {
    const i = {
      ...classified,
      title: item.title.trim(),
      note: item.note.trim(),
      amount: event ? 0 : won(amount),
    };
    if (
      !del &&
      fixed &&
      history.some((h) => h.kind === 'fixed' && h.id !== i.id && fixedKey(h) === fixedKey(i))
    ) {
      warn('같은 이름과 주기의 고정지출이 있어요. 기존 항목을 수정해 주세요.');
      return;
    }
    if (spending && custom) {
      const name = customName.trim().replace(/\s+/g, ' ');
      if (!name && !del) {
        warn('새 분류 이름을 입력해 주세요.');
        return;
      }
      i.category =
        options.find((c) => c.replace(/\s/g, '').toLowerCase() === name.replace(/\s/g, '').toLowerCase()) ||
        name;
    }
    const invalid = !event && !amount.trim() ? '금액을 입력해 주세요.' : issue(i);
    if (!del && invalid) {
      warn(invalid);
      return;
    }
    wait(true);
    const ok = await commit(del ? [] : [i], del ? [item.id] : []);
    if (!ok) {
      wait(false);
      warn('저장 공간을 확인해 주세요.');
    }
  }
  return (
    <Dialog
      title={
        fixed
          ? editing
            ? '고정지출 수정'
            : '고정지출 추가'
          : event
            ? editing
              ? '일정 수정'
              : '일정 추가'
            : editing
              ? '금융 기록 수정'
              : '금융 기록 추가'
      }
      close={close}
    >
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (!removing) void submit(false);
        }}
        autoComplete="off"
      >
        {!event && !fixed && (
          <div className="pl-switch">
            {(['expense', 'income', 'asset', 'debt'] as Kind[]).map((k) => (
              <button
                key={k}
                type="button"
                aria-pressed={k === item.kind}
                onClick={() => {
                  if (k === item.kind) return;
                  create(false);
                  auto(true);
                  rename('');
                  patch({
                    kind: k,
                    category: k === 'income' || k === 'expense' ? '기타' : groups[k][0],
                    frequency: undefined,
                    incomeType: undefined,
                  });
                }}
              >
                {types[k]}
              </button>
            ))}
          </div>
        )}
        <label>
          {fixed ? '고정지출 이름' : event ? '일정 이름' : balance ? '자산·부채 이름' : '거래 이름'}
          <input
            required
            value={item.title}
            maxLength={250}
            placeholder={
              fixed
                ? '예) 정기 후원금'
                : event
                  ? '어떤 일정인가요?'
                  : balance
                    ? '예) 생활비 통장'
                    : '예) 점심 식사'
            }
            onChange={(e) => patch({ title: e.target.value })}
          />
        </label>
        {!event && (
          <label>
            금액 (원)
            <input
              type="text"
              inputMode="numeric"
              required
              placeholder="0"
              value={amount}
              onChange={(e) => {
                money(e.target.value);
                warn('');
              }}
            />
            {amount && Number.isFinite(won(amount)) && <small>{krw(won(amount))}</small>}
          </label>
        )}
        <div className="pl-fields">
          <label>
            {fixed ? '첫 결제일' : event ? '시작일' : balance ? '잔액 기준일' : '거래일'}
            <input
              type="date"
              min="1900-01-01"
              max="2199-12-31"
              required
              value={item.date}
              onChange={(e) =>
                patch({
                  date: e.target.value,
                  end:
                    !event || item.date === item.end || item.end < e.target.value ? e.target.value : item.end,
                })
              }
            />
          </label>
          {event && (
            <label>
              종료일
              <input
                type="date"
                required
                min={item.date}
                max="2199-12-31"
                value={item.end}
                onChange={(e) => patch({ end: e.target.value })}
              />
            </label>
          )}
          {event && (
            <>
              <label>
                시작 시간
                <input
                  type="time"
                  value={item.time}
                  onChange={(e) => patch({ time: e.target.value, until: e.target.value ? item.until : '' })}
                />
              </label>
              <label>
                종료 시간
                <input
                  type="time"
                  value={item.until}
                  disabled={!item.time}
                  onChange={(e) => patch({ until: e.target.value })}
                />
              </label>
            </>
          )}
          {fixed && (
            <label>
              결제 주기
              <select
                value={item.cadence}
                onChange={(e) => patch({ cadence: e.target.value as Item['cadence'] })}
              >
                <option value="monthly">매월</option>
                <option value="yearly">매년</option>
              </select>
            </label>
          )}
          {item.kind !== 'income' && (
            <label>
              {spending && automatic ? '분류 · 자동 추천' : '분류'}
              <select
                aria-label="분류"
                value={custom ? '' : classified.category}
                onChange={(e) => {
                  const value = e.target.value;
                  create(!value);
                  auto(false);
                  if (value) patch({ category: value });
                }}
              >
                {options.map((k) => (
                  <option key={k}>{k}</option>
                ))}
                {spending && <option value="">＋ 새 분류 만들기</option>}
              </select>
            </label>
          )}
          {fixed && (
            <label>
              다른 결제일 (선택)
              <input
                type="number"
                min="1"
                max="31"
                step="1"
                inputMode="numeric"
                placeholder="1~31일"
                value={item.alternateDay ?? ''}
                onChange={(e) => patch({ alternateDay: e.target.value ? Number(e.target.value) : undefined })}
              />
            </label>
          )}
          {item.kind === 'income' && (
            <label>
              지급 주기
              <select
                aria-label="지급 주기"
                value={classified.frequency}
                onChange={(e) => patch({ frequency: e.target.value as Item['frequency'] })}
              >
                {frequencies.map((v) => (
                  <option key={v}>{v}</option>
                ))}
              </select>
            </label>
          )}
          {event && (
            <label>
              반복
              <select
                aria-label="반복"
                value={item.repeat || 'once'}
                onChange={(e) => patch({ repeat: e.target.value as Item['repeat'] })}
              >
                {Object.entries(repeats).map(([v, n]) => (
                  <option key={v} value={v}>
                    {n}
                  </option>
                ))}
              </select>
            </label>
          )}
        </div>
        {item.kind === 'income' && (
          <div className="pl-forms">
            <div role="group" aria-label="수입 출처" className="pl-origin">
              <b>수입 출처</b>
              <div className="pl-switch">
                {incomeTypes.map((v) => (
                  <button
                    key={v}
                    type="button"
                    aria-pressed={classified.incomeType === v}
                    onClick={() => patch({ incomeType: v })}
                  >
                    {v}
                  </button>
                ))}
              </div>
            </div>
            <small>지급 주기와 출처를 함께 선택해도 수입은 한 번만 더해요.</small>
          </div>
        )}
        {fixed && (
          <small>
            결제일이 두 날짜 중 하루라면 다른 날짜도 적어 주세요. 한 주기에 한 번만 계산해요. 실제 결제는 지출
            내역에 따로 기록해요.
          </small>
        )}
        {spending && custom && (
          <label>
            새 분류 이름
            <input
              aria-label="새 분류 이름"
              required
              maxLength={24}
              value={customName}
              placeholder="예) 경조사"
              onChange={(e) => rename(e.target.value)}
            />
            <small>저장하면 다음 지출에서도 이 분류를 선택할 수 있어요.</small>
          </label>
        )}
        {event && item.repeat && item.repeat !== 'once' && (
          <small>반복 일정의 수정과 삭제는 모든 날짜에 적용돼요.</small>
        )}
        <label>
          메모
          <textarea
            value={item.note}
            maxLength={1200}
            rows={2}
            placeholder={event ? '장소나 준비물' : '계좌번호나 비밀번호는 입력하지 마세요.'}
            onChange={(e) => patch({ note: e.target.value })}
          />
        </label>
        {item.source !== '직접 입력' && (
          <small>{item.source}에서 가져온 기록이에요. 이곳의 변경은 원본에 반영되지 않아요.</small>
        )}
        {error && (
          <p className="pl-error" role="alert">
            {error}
          </p>
        )}
        {removing ? (
          <div className="pl-confirm">
            <b>이 기록을 삭제할까요?</b>
            {fixed && (
              <p className="pl-caption">고정지출 목록에서 제외해요. 이미 기록한 결제 내역은 그대로 남아요.</p>
            )}
            <div className="pl-row pl-pair">
              <button type="button" onClick={() => remove(false)}>
                취소
              </button>
              <button type="button" className="pl-danger" disabled={busy} onClick={() => void submit(true)}>
                삭제 확인
              </button>
            </div>
          </div>
        ) : (
          <div className="pl-row">
            {editing && (
              <button aria-label="기록 삭제" type="button" className="pl-trash" onClick={() => remove(true)}>
                <Trash2 size={19} />
              </button>
            )}
            <button className="pl-primary" disabled={busy} type="submit">
              저장
            </button>
          </div>
        )}
      </form>
    </Dialog>
  );
}
type Preview = Awaited<ReturnType<typeof ingest>>;
type LinkInfo = Awaited<ReturnType<typeof checkLink>>;
export function Transfer({
  reset,
  items,
  close,
  commit,
  base,
  finance,
  linked,
  refreshLink,
}: Actions & {
  items: Item[];
  base: string;
  finance: boolean;
  reset: () => void;
  linked: LinkInfo;
  refreshLink: (info: LinkInfo) => void;
}) {
  const [preview, show] = useState<Preview>();
  const [selected, select] = useState(new Set<string>());
  const [text, write] = useState('');
  const [busy, set] = useState(false);
  const [error, warn] = useState('');
  const [limit, more] = useState(40);
  const file = useRef<HTMLInputElement>(null);
  const [pending, mark] = useState<LinkedFile>();
  async function connect(useExisting: boolean) {
    if (!picker) return;
    try {
      const handle =
        useExisting && linked
          ? linked.link.handle
          : (
              await picker({
                multiple: false,
                types: [{ description: '일정·금융 JSON', accept: { 'application/json': ['.json'] } }],
              })
            )[0];
      await read(await handle.getFile(), handle);
    } catch (e) {
      if (!(e instanceof DOMException && e.name === 'AbortError')) warn('파일을 다시 선택해 주세요.');
    }
  }
  async function remember(next: LinkedFile | null) {
    try {
      await linkFile(next);
      refreshLink(await checkLink());
      return true;
    } catch {
      warn('파일 연결을 저장하지 못했어요. 파일 선택으로 가져올 수 있어요.');
      return false;
    }
  }
  async function read(input: File | string, handle?: FileSystemFileHandle) {
    mark(undefined);
    set(true);
    warn('');
    try {
      const f = typeof input === 'string' ? null : input;
      if (f && f.size > 64000000) throw Error('large');
      let value = f ? await f.text() : String(input);
      if (f && value.includes('\uFFFD') && /\.(csv|txt)$/i.test(f.name))
        value = new TextDecoder('euc-kr').decode(await f.arrayBuffer());
      const result = await ingest(value, base, finance, items, f?.name);
      if (f && handle) {
        if (!Array.isArray(JSON.parse(value)?.items)) throw Error('format');
        mark({ handle, last: f.lastModified });
      }
      show(result);
      more(40);
      select(
        new Set(
          result.items
            .filter(
              (i) =>
                !result.history &&
                !(i.source === '채팅' && f && /\.json$/i.test(f.name) && !value.includes('"backupVersion"')),
            )
            .map((i) => i.id),
        ),
      );
    } catch (e) {
      warn(
        e instanceof Error && e.message === 'large'
          ? '파일을 나눠서 가져와 주세요.'
          : '형식을 읽지 못했어요. 날짜와 금액, 파일 형식을 확인하세요.',
      );
    } finally {
      set(false);
    }
  }
  function backup() {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(
      new Blob([JSON.stringify({ backupVersion: 1, items })], { type: 'application/json' }),
    );
    a.download = '일정금융-' + base + '.json';
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 15000);
  }
  return (
    <Dialog title={preview ? '저장할 기록 확인' : '가져오기 및 백업'} close={close}>
      {!preview ? (
        <div className="pl-forms">
          <p className="pl-caption">
            <LockKeyhole size={15} />이 브라우저에만 저장해요. 채팅에서 보내온 기록과 직접 선택한 자료만
            가져와요.
          </p>
          <label>
            {finance ? '지출·수입·자산·부채 붙여넣기' : '일정이 담긴 문장 붙여넣기'}
            <textarea
              rows={3}
              placeholder={
                finance
                  ? '오늘 점심 9,000원\n수입 월급 250만원\n자산 예금 500만원'
                  : '내일 오후 3시 치과 예약\n2월 12일 10:00 독서 모임'
              }
              value={text}
              onChange={(e) => write(e.target.value)}
            />
          </label>
          <small>
            {finance
              ? '날짜를 생략하면 오늘로 기록해요. 구분이 없으면 지출로 읽어요.'
              : '한 줄에 일정 하나씩 날짜와 제목을 적어 주세요.'}
          </small>
          <button disabled={busy || !text.trim()} className="pl-primary" onClick={() => read(text)}>
            내용 확인
          </button>
          <div className="pl-file">
            {picker && (
              <>
                <div className="pl-row">
                  <button
                    className="pl-soft"
                    disabled={busy}
                    onClick={() => connect(!!linked && !linked.blocked)}
                  >
                    {linked
                      ? linked.blocked
                        ? '파일 다시 연결'
                        : '연결 파일에서 새 기록 확인'
                      : '이 PC의 JSON 파일 연결'}
                  </button>
                  {linked && (
                    <button className="pl-again" onClick={() => void remember(null)}>
                      연결 해제
                    </button>
                  )}
                </div>
                <p>
                  {linked ? linked.link.handle.name + ' · ' : ''}연결한 파일은 일정·금융을 열 때 변경 여부를
                  확인해요. 새 기록은 검토 후 추가하고 원본은 수정하지 않아요.
                </p>
              </>
            )}
            <button className="pl-soft" disabled={busy} onClick={() => file.current?.click()}>
              <FileUp size={18} />
              파일 선택
            </button>
            <input
              ref={file}
              type="file"
              hidden
              accept=".json,.ics,.csv,.tsv,.txt"
              onChange={(e) => {
                const f = e.target.files?.[0];
                e.target.value = '';
                if (f) void read(f);
              }}
            />
            <p>
              캘린더(.ics), 채팅(.txt), ChatGPT 대화 내보내기(.json), 거래 내역(.csv), 일정·금융 백업(.json)
            </p>
            <p>
              채팅에서는 {finance ? '금융 기록' : '일정'} 후보만 찾아요. 날짜·금액을 확인한 뒤 저장하세요.
            </p>
            <details>
              <summary>CSV 형식 보기</summary>
              <p>
                날짜,구분,항목,금액,분류,메모,지급주기,수입출처
                <br />
                2027-01-01,지출,점심,9000,식비,,,
                <br />
                2027-01-02,수입,원고료,50000,,,변동,자체수입
              </p>
            </details>
          </div>
          <button disabled={!items.length} className="pl-soft" onClick={backup}>
            <Download size={17} />
            일정·금융 백업 {items.length}건
          </button>
          <small>
            백업 파일은 암호화되지 않아요. 다른 사람과 공유하지 마세요. 학교·복습 원본은 제외돼요.
          </small>
          {!finance && (
            <button type="button" className="pl-clear" onClick={reset}>
              캘린더 비우기
            </button>
          )}
        </div>
      ) : (
        <div className="pl-forms">
          <p className="pl-caption">
            새 기록 {preview.items.length}건 · 중복 {preview.duplicates}건 · 읽지 못한 행 {preview.invalid}건
          </p>
          {pending && (
            <p className="pl-caption">{pending.handle.name} 파일을 연결하고 선택한 기록을 저장해요.</p>
          )}
          {preview.truncated && (
            <p>반복 일정은 {Number(base.slice(0, 4)) + 2}년까지 최대 4,999회 가져와요.</p>
          )}
          {!preview.items.length ? (
            <p>추가할 기록이 없어요. 입력 형식과 기존 기록을 확인하세요.</p>
          ) : (
            <>
              <label className="pl-tick">
                <input
                  type="checkbox"
                  checked={selected.size === preview.items.length}
                  onChange={(e) => select(new Set(e.target.checked ? preview.items.map((i) => i.id) : []))}
                />
                전체 선택
              </label>
              <div className="pl-preview">
                {preview.items.slice(0, limit).map((i) => (
                  <label key={i.id} className="pl-tick">
                    <input
                      type="checkbox"
                      checked={selected.has(i.id)}
                      onChange={(e) => {
                        const s = new Set(selected);
                        if (e.target.checked) s.add(i.id);
                        else s.delete(i.id);
                        select(s);
                      }}
                    />
                    <span>
                      <small>
                        {i.date} {i.time} · {i.source} · {types[i.kind]}{' '}
                        {i.kind === 'event' ? '' : krw(i.amount)}
                        {(i.kind === 'income' || i.kind === 'expense') && ' · ' + flowLabel(i)}
                      </small>
                      <b>{i.title}</b>
                    </span>
                  </label>
                ))}
                {preview.items.length > limit && (
                  <button className="pl-soft" onClick={() => more(limit + 60)}>
                    더 보기
                  </button>
                )}
              </div>
            </>
          )}
          <div className="pl-row">
            <button
              className="pl-again"
              onClick={() => {
                show(undefined);
                warn('');
              }}
            >
              다시 선택
            </button>
            <button
              disabled={(!selected.size && !pending) || busy}
              className="pl-primary"
              onClick={async () => {
                set(true);
                if (pending && !(await remember(pending))) {
                  set(false);
                  return;
                }
                if (!selected.size) {
                  close();
                  return;
                }
                if (!(await commit(preview.items.filter((i) => selected.has(i.id))))) {
                  warn('저장하지 못했어요. 저장 공간을 확인하세요.');
                  set(false);
                }
              }}
            >
              <Check size={17} />
              {pending && !selected.size ? '파일만 연결' : selected.size + '건 저장'}
            </button>
          </div>
        </div>
      )}
      {error && (
        <p className="pl-error" role="alert">
          {error}
        </p>
      )}
    </Dialog>
  );
}
