import assert from 'node:assert/strict';
import { preview } from 'vite';
import { chromium } from 'playwright';
const live = process.env.PLANNER_URL;
const server = live ? null : await preview({ preview: { host: '127.0.0.1', port: 4191 } });
const base = live || server.resolvedUrls.local[0];
const browser = await chromium.launch({ channel: 'chrome' }).catch(() => chromium.launch());
const errors = [];
try {
  const context = await browser.newContext({ timezoneId: 'Asia/Seoul', locale: 'ko-KR' });
  const p = await context.newPage();
  p.setDefaultTimeout(6000);
  p.on('pageerror', (e) => errors.push(e.message));
  context.on('request', (r) => {
    if (
      r.method() !== 'GET' ||
      new URL(r.url()).origin !== new URL(base).origin ||
      decodeURIComponent(r.url()).includes('검증일정')
    )
      errors.push('unexpected request');
  });
  const btn = (name) => p.getByRole('button', { name, exact: true });
  const input = (name) => p.getByLabel(name, { exact: true });
  const tab = (name) => p.getByRole('tab', { name, exact: true }).click();
  const shot = async (name) => {
    if (process.env.SHOTS) await p.screenshot({ path: '../planner/' + name + '.png' });
  };
  await p.goto(base + '#/career', { waitUntil: 'domcontentloaded' });
  await btn('일정&금융').click();
  await p.locator('.pl-grid').waitFor();
  await p.evaluate(() => document.fonts.ready);
  const inspect = async function (width, label) {
    await p.setViewportSize({ width, height: 860 });
    await p.waitForTimeout(95);
    const bad = await p.evaluate(() => {
      const problems = [];
      const nav = [...document.querySelectorAll('.mode-picker button')];
      const tools = document.querySelector('.header-tools');
      if (nav.length !== 5 || nav.at(-1).getBoundingClientRect().right > tools.getBoundingClientRect().left)
        problems.push('header');
      for (const e of [
        ...nav,
        ...document.querySelectorAll(
          '.pl-card,.pl-row,.pl-month,.pl-heading,.pl-fields,.pl-dialog,.pl-grid,.pl-label,.pl-entry,.pl-layers,.pl-switch',
        ),
      ]) {
        if (e.scrollWidth > e.clientWidth + 1)
          problems.push([e.className || e.textContent, e.clientWidth, e.scrollWidth]);
      }
      if (document.documentElement.scrollWidth > innerWidth) problems.push('page');
      return problems;
    });
    if (bad.length) errors.push([width, label, bad]);
    if ([320, 390, 1280].includes(width)) await shot(label + width);
  };
  for (const width of [
    320, 360, 375, 390, 406, 420, 480, 500, 501, 540, 620, 621, 740, 741, 780, 781, 881, 960, 961, 1280,
  ])
    await inspect(width, 'calendar');
  await btn('일정 추가').click();
  await input('일정 이름').fill('검증일정');
  await input('시작 시간').fill('16:20');
  await p.getByRole('combobox', { name: '반복' }).selectOption('weekly');
  await inspect(320, 'dialog');
  await btn('저장').click();
  await p.locator('.pl-entry').filter({ hasText: '검증일정' }).click();
  await input('일정 이름').fill('검증일정 수정');
  await btn('저장').click();
  await p.locator('.pl-entry').filter({ hasText: '검증일정 수정' }).waitFor();
  await p.reload({ waitUntil: 'domcontentloaded' });
  await p.locator('.pl-entry').filter({ hasText: '검증일정 수정' }).waitFor();
  await p.locator('.pl-entry').filter({ hasText: '검증일정 수정' }).click();
  await btn('기록 삭제').click();
  await btn('삭제 확인').click();
  await p.locator('dialog').waitFor({ state: 'detached' });
  assert.equal(await p.getByText('검증일정 수정').count(), 0);
  const transfer = () => p.locator('.pl-import').click();
  await transfer();
  await p.locator('dialog textarea').fill('내일 오후 3시 검증일정');
  await btn('내용 확인').click();
  await btn('1건 저장').click();
  await p.locator('.pl-entry').filter({ hasText: '검증일정' }).waitFor();
  await tab('금융');
  await p.locator('.pl-money').waitFor();
  await inspect(390, 'zero');
  const sample =
    '오늘 점심 9,000원\n수입 월급 250만원\n자산 예금 500만원\n부채 대출 30만원\n오늘 커피 4,500원';
  await transfer();
  await p.locator('dialog textarea').fill(sample);
  await btn('내용 확인').click();
  await inspect(320, 'import');
  await btn('5건 저장').click();
  await p.getByText('4,700,000원', { exact: true }).waitFor();
  await p.getByText('+2,486,500원', { exact: true }).waitFor();
  for (const w of [320, 360, 390, 420, 500, 740, 741, 800, 1280]) await inspect(w, 'finance');
  await btn('금액 숨기기').click();
  assert.equal(await p.getByText('4,700,000원').count(), 0);
  await btn('금액 보기').click();
  await transfer();
  await p.locator('dialog textarea').fill(sample);
  await btn('내용 확인').click();
  await p.getByText(/중복 5건/).waitFor();
  await btn('닫기').click();
  await btn('지출').last().click();
  assert.equal(await p.locator('.pl-ledger>section .pl-entry').count(), 2);
  await p.locator('.pl-pair button').filter({ hasText: '지출' }).first().click();
  await input('거래 이름').fill('택시');
  await input('금액 (원)').fill('12000');
  await btn('저장').click();
  await p.getByText('+2,474,500원', { exact: true }).waitFor();
  await btn('이전 달').click();
  await p.getByText('4,700,000원', { exact: true }).waitFor();
  assert.equal(await p.getByText('+2,474,500원').count(), 0);
  await tab('일정');
  await transfer();
  await p.locator('input[type=file]').setInputFiles({
    name: 'agenda.ics',
    mimeType: 'text/calendar',
    buffer: Buffer.from(
      'BEGIN:VCALENDAR\r\nVERSION:2.0\r\nBEGIN:VEVENT\r\nUID:sample\r\nDTSTART:20270301T040000Z\r\nDTEND:20270301T050000Z\r\nSUMMARY:가져오기 확인\r\nEND:VEVENT\r\nEND:VCALENDAR',
    ),
  });
  await btn('1건 저장').click();
  await p.locator('.pl-entry').filter({ hasText: '가져오기 확인' }).waitFor();
  await p.getByText('13:00 – 14:00').first().waitFor();
  await p.locator('.pl-layer[aria-pressed=false]').first().click();
  const reset = async () => {
    await transfer();
    await btn('캘린더 비우기').click();
    await btn('일정 2건 비우기').click();
    await btn('이달 전체 일정 0건').waitFor();
    await btn('되돌리기').waitFor();
  };
  await reset();
  await btn('되돌리기').click();
  await btn('되돌리기').waitFor({ state: 'detached' });
  await reset();
  await p.reload({ waitUntil: 'domcontentloaded' });
  await btn('이달 전체 일정 0건').waitFor();
  assert.deepEqual(await p.locator('.pl-layer[aria-pressed=true]').allTextContents(), ['내 일정']);
  const date = (await p.locator('input[type=month]').inputValue()) + '-03';
  const chat = await p.context().newPage();
  chat.setDefaultTimeout(6500);
  await chat.goto(base + '#/planner/inbox', { waitUntil: 'domcontentloaded' });
  const pasteChat = async (items, receipt) => {
    await chat.getByLabel('채팅 기록 입력').fill(JSON.stringify({ items }));
    await chat.getByRole('button', { name: '내 기록에 저장' }).click();
    await chat.getByText(receipt).waitFor();
  };
  const entry = [
    { kind: 'event', date, title: '검증일정 채팅', time: '15:00', repeat: 'weekly' },
    { kind: 'expense', date, title: '테스트 영수증', amount: 1000, category: '기타' },
  ];
  await pasteChat(entry, '저장 완료 · 일정 1건 · 금융 1건 · 중복 제외 0건');
  await p.getByRole('button', { name: /이달 전체 일정 [45]건/ }).waitFor();
  await pasteChat(entry, '저장 완료 · 일정 0건 · 금융 0건 · 중복 제외 2건');
  await pasteChat([{ kind: 'expense', date, amount: -1, title: 'invalid' }], /저장하지 못했어요/);
  await chat.close();
  await tab('금융');
  await p.getByText('4,700,000원', { exact: true }).waitFor();
  await p.getByText('+2,473,500원', { exact: true }).waitFor();
  const fixed = p.getByRole('group', { name: '지급 주기' }).getByRole('button', { name: /고정/ });
  const allowance = p.getByRole('group', { name: '수입 출처' }).getByRole('button', { name: /용돈/ });
  const ledger = p.locator('.pl-ledger>section .pl-entry');
  await p.locator('.pl-pair button').filter({ hasText: '수입' }).first().click();
  await input('거래 이름').fill('테스트 용돈');
  await input('금액 (원)').fill('10000');
  await p.getByRole('combobox', { name: '지급 주기' }).selectOption('고정');
  await p.locator('dialog').getByRole('button', { name: '용돈', exact: true }).click();
  await inspect(320, 'income-form');
  await btn('저장').click();
  await p.getByText('+2,483,500원', { exact: true }).waitFor();
  await p.reload({ waitUntil: 'domcontentloaded' });
  await ledger.filter({ hasText: '고정 · 용돈' }).waitFor();
  await fixed.click();
  await allowance.click();
  assert.equal(await ledger.count(), 1);
  await ledger.click();
  await p.getByRole('combobox', { name: '지급 주기' }).selectOption('변동');
  await btn('저장').click();
  await btn('전체 내역 보기').waitFor();
  await btn('전체 내역 보기').click();
  await ledger.filter({ hasText: '변동 · 용돈' }).waitFor();
  await p.getByText('+2,483,500원', { exact: true }).waitFor();
  await p.locator('.pl-pair button').filter({ hasText: '지출' }).first().click();
  await input('거래 이름').fill('버스');
  const category = p.getByRole('combobox', { name: '분류' });
  assert.equal(await category.inputValue(), '교통');
  await category.selectOption('');
  await input('새 분류 이름').fill('테스트 교통');
  await input('금액 (원)').fill('2000');
  await btn('저장').click();
  await p.locator('.pl-split').filter({ hasText: '테스트 교통' }).click();
  assert.equal(await ledger.count(), 1);
  await p.locator('.pl-pair button').filter({ hasText: '지출' }).first().click();
  await input('거래 이름').fill('버스');
  assert.equal(await category.inputValue(), '테스트 교통');
  await btn('닫기').click();
  await btn('전체').click();
  for (const width of [320, 390, 741, 960, 1280]) await inspect(width, 'classification');
  await btn('고정지출 추가').click();
  await input('고정지출 이름').fill('테스트 정기 후원금');
  await input('금액 (원)').fill('8700');
  await input('첫 결제일').fill(date.slice(0, 8) + '01');
  await input('다른 결제일 (선택)').fill('12');
  await inspect(320, 'fixed-form');
  await btn('저장').click();
  await p.locator('.pl-fixed-toggle').waitFor();
  await p.reload({ waitUntil: 'domcontentloaded' });
  await p.locator('.pl-fixed-toggle').click();
  await p.locator('.pl-fixed-line').filter({ hasText: '1일 또는 12일 · 기부' }).waitFor();
  await p.getByText('+2,481,500원', { exact: true }).waitFor();
  for (const width of [320, 390, 741, 1280]) {
    await p.locator('.pl-fixed').scrollIntoViewIfNeeded();
    await inspect(width, 'fixed-expenses');
  }
  await btn('지출 기록').click();
  await btn('저장').click();
  await btn('기록됨').waitFor();
  await p.getByText('+2,472,800원', { exact: true }).waitFor();
  await btn('다음 달').click();
  await p.locator('.pl-fixed-line').filter({ hasText: '테스트 정기 후원금' }).waitFor();
  assert.equal(await p.locator('.pl-bill-done').count(), 0);
  await p.locator('.pl-fixed-edit').click();
  await btn('기록 삭제').click();
  await btn('삭제 확인').click();
  await p.locator('dialog').waitFor({ state: 'detached' });
  await btn('이전 달').click();
  await p.getByText('+2,472,800원', { exact: true }).waitFor();
  await btn('브리핑').click();
  await p.locator('#tab-overview[aria-selected=true]').waitFor();
  console.log(
    'Checked main tabs, responsive header, persistence, CRUD, imports, balances, ICS, calendar reset, undo, mixed chat intake, duplicate suppression and cross-tab refresh.',
  );
  assert.deepEqual(errors, []);
} finally {
  if (errors.length) console.log(JSON.stringify(errors.slice(0, 12)));
  await browser.close();
  await server?.close();
}
