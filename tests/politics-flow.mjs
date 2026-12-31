import assert from 'node:assert/strict';
import { preview } from 'vite';
import { chromium } from 'playwright';

const live = process.env.POLITICS_URL;
const server = live ? null : await preview({ preview: { host: '127.0.0.1', port: 4188 } });
const base = (live || server.resolvedUrls.local[0]) + '#/briefing/policy';
const browser = await chromium.launch({ channel: 'chrome' }).catch(() => chromium.launch());
const routes = ['dom', 'world']
  .flatMap((scope) => Array.from({ length: 24 }, (_, i) => scope + '/' + i))
  .concat([
    'weekly',
    'risks',
    'agenda',
    'data',
    'lab',
    'saved',
    'elections',
    'country/USA/person/0',
    'country/CHN/person/0',
    'country/JPN',
    'country/JPN/power',
    'today',
  ]);
const errors = [];
try {
  for (const width of [320, 390, 1280]) {
    const page = await browser.newPage({ viewport: { width, height: 850 } });
    page.setDefaultTimeout(12000);
    page.on('pageerror', (e) => errors.push([width, e.message]));
    let current = '';
    await page.goto(base, { waitUntil: 'domcontentloaded' });
    await page.locator('.po-feature').waitFor();
    const stack = page.locator('.po-stack');
    assert.equal(await stack.locator('.po-focus').count(), 0);
    assert.equal(await stack.getByText(/주목할 변수/).count(), 0);
    const mapCodes = () => stack.locator('.po-atlas a').evaluateAll((links) =>
      links.map((l) => l.getAttribute('href').split('/')[4]).sort(),
    );
    const permitted = await mapCodes();
    assert.equal(new Set(permitted).size, 50);
    assert.ok(permitted.includes('SGP') && !permitted.includes('FJI') && !permitted.includes('GNB'));
    const go = async (path) => {
      const old = await stack.elementHandle();
      current = path;
      await page.evaluate((path) => {
        location.hash = '#/briefing/policy/' + path;
      }, path);
      await page.waitForFunction((old) => !old.isConnected, old);
      await old.dispose();
    };
    const check = async () => {
      const failure = await page.evaluate(() => {
        const bad = Array.from(
          document.querySelectorAll(
            '.po-panel,.po-stack,.po-tile,.po-row,.po-news,.po-network,.po-summary,.po-nav,.po-heading',
          ),
        )
          .filter((e) => e.clientWidth && e.scrollWidth > e.clientWidth + 2)
          .map((e) => [e.className, e.clientWidth, e.scrollWidth]);
        if (document.documentElement.scrollWidth > innerWidth)
          bad.push(['page', document.documentElement.scrollWidth]);
        if (document.querySelector('.politics a a,.politics a button,.politics a[href$="/undefined"]'))
          bad.push('nested/invalid link');
        const text = document.querySelector('.po-stack')?.innerText;
        if (!text || /NaN|undefined|수집 기간이 지난/.test(text)) bad.push('missing content');
        return bad;
      });
      if (failure.length) errors.push([width, current, failure.slice(0, 3)]);
    };
    await check();
    const stories = await page
      .locator('.po-news a')
      .evaluateAll((links) => links.map((l) => l.hash.split('/').slice(3).join('/')));
    assert.equal(stories.length, 10);
    for (const path of [...stories, ...routes]) {
      await go(path);
      await check();
      if (await stack.locator('.po-atlas').count()) assert.deepEqual(await mapCodes(), permitted);
      const options = stack.locator('select[aria-label="국가 선택"] option');
      if (await options.count())
        assert.deepEqual(await options.evaluateAll((ns) => ns.map((n) => n.value).sort()), permitted);
      assert.equal(await stack.locator('a[href*="/country/FJI"],a[href*="/country/GNB"]').count(), 0);
      assert.equal(await stack.locator('.po-calendar').getByText(/기니비사우|피지/).count(), 0);
      if (path.startsWith('story/')) {
        assert.equal(await stack.locator('.analysis h3').count(), 5);
        const url = await stack.locator('a.an-original:last-child').getAttribute('href');
        assert.ok(url.startsWith('https://') && !url.includes('news.google.com'));
      }
      if (width === 390 && (await stack.getByText('최근 수집한 기사 중', { exact: false }).count()))
        console.log('No matching articles:', path);
    }
    const search = page.getByRole('searchbox', { name: '정치 통합 검색' });
    for (const name of ['기니비사우', '피지']) {
      await search.fill(name);
      await page.locator('.po-results').waitFor();
      assert.equal(await page.locator('.po-results a[href*="/country/"]').count(), 0);
    }
    await go('country/GNB');
    await stack.getByText('주요 국가 보기', { exact: true }).click();
    const countrySearch = page.getByRole('searchbox', { name: '국가 검색', exact: true });
    for (const name of ['기니비사우', '피지']) {
      await countrySearch.fill(name);
      await stack.getByText('검색 결과 0곳', { exact: true }).waitFor();
      assert.equal(await stack.locator('select[aria-label="국가 선택"]').count(), 0);
    }
    await search.fill('일본');
    await search.press('Enter');
    await page.waitForURL('**/country/JPN');
    await page.locator('a.po-row').filter({ hasText: '다카이치' }).click();
    await page.locator('.po-jump').filter({ hasText: '연립여당' }).click();
    await page.getByText('중의원 465석', { exact: true }).waitFor();
    await page.locator('.po-jump').filter({ hasText: '한일관계 전망' }).click();
    await page.getByText('조건별 전망', { exact: true }).waitFor();
    await go('world/6');
    await page.locator('.po-chip').filter({ hasText: '미국' }).click();
    await page.locator('.po-save').last().click();
    await page.locator('.po-stash').click();
    await page.getByRole('link', { name: '미국', exact: true }).waitFor();
    await page.reload({ waitUntil: 'domcontentloaded' });
    await page.getByRole('link', { name: '미국', exact: true }).click();
    await page.waitForURL('**/country/USA');
    await page.locator('.po-save[aria-pressed=true]').waitFor();
    await go('dom/6');
    await page.getByRole('searchbox', { name: '의원 검색' }).fill('김민석');
    await page.locator('.po-roll a').first().click();
    await page.locator('.po-network').waitFor();
    await page.locator('.po-network a').first().click();
    await page.locator('.po-heading h2').filter({ hasNotText: '김민석' }).first().waitFor();
    await go('world/1');
    await page.getByRole('button', { name: '지도 확대' }).click();
    assert.equal(await stack.locator('.po-atlas svg').evaluate((e) => e.style.width), '200%');
    await go('world/11');
    await page.getByRole('button', { name: '비교에 추가' }).click();
    assert.equal(await stack.locator('.po-bars .po-bar').count(), 5);
    await go('dom/12');
    await page.getByRole('button', { name: '직무 부정' }).click();
    await page.getByRole('combobox', { name: '조사 기간' }).selectOption('0');
    await page.getByRole('button', { name: '리얼미터' }).click();
    await stack.locator('.po-bars').waitFor();
    console.log(
      width +
        'px checked ' +
        routes.length +
        ' views, 10 stories, search, Japan, bookmarks, network, map, metrics and polls',
    );
    await page.close();
  }
  assert.deepEqual(errors, []);
} finally {
  if (errors.length) console.error(JSON.stringify(errors.slice(0, 18)));
  await browser.close();
  await server?.close();
}
