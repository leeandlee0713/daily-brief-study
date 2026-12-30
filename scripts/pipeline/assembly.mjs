// Read only the visible public directory. Keep the previous snapshot on incomplete pagination.
import { chromium } from 'playwright';
import { writeFile } from 'node:fs/promises';
const url = 'https://www.assembly.go.kr/portal/cnts/cntsCont/dataA.do?cntsDivCd=NAAS&menuNo=600137';
const browser = await chromium.launch({ channel: 'chrome' });
try {
  const page = await browser.newPage({ locale: 'ko-KR' });
  page.setDefaultTimeout(12000);
  await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 30000 });
  const table = page
    .locator('table:visible')
    .filter({ hasText: '당선방법' })
    .filter({ hasText: '의원명' })
    .last();
  await table.getByText('제22대', { exact: true }).first().waitFor();
  const count = Number((await page.locator('body').innerText()).match(/총\s*(\d+)명의 의원 중/)?.[1]);
  if (count < 260 || count > 300 || !count) throw Error('Check assembly size');
  const members = [];
  for (let i = 1; i <= Math.ceil(count / 10); i++) {
    if (i > 1) {
      await page.waitForTimeout(500);
      const label = i % 10 === 1 ? '다음 목록' : String(i);
      await page
        .locator('a:visible')
        .filter({ hasText: new RegExp('^\\s*' + label + '\\s*$') })
        .first()
        .click();
    }
    await table
      .locator('tbody tr')
      .first()
      .getByText(String(10 * i - 9), { exact: true })
      .waitFor();
    const rows = await table
      .locator('tbody tr')
      .evaluateAll((rows) => rows.map((t) => Array.from(t.cells, (c) => c.innerText.trim())));
    for (const [n, term, name, party, committee, district, , won] of rows) {
      if (Number(n) !== members.length + 1 || term !== '제22대' || !name || !party || !district)
        throw Error('Unexpected member row ' + n);
      members.push({ name, party, committee, district, won });
    }
  }
  if (members.length !== count) throw Error('Incomplete roll');
  const date = new Date().toLocaleDateString('sv-SE', { timeZone: 'Asia/Seoul' });
  await writeFile(
    new URL('../../public/data/assembly.json', import.meta.url),
    JSON.stringify({ date, url, members }) + '\n',
  );
  console.log('National Assembly', date, count);
} finally {
  await browser.close();
}
