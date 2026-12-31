import assert from 'node:assert/strict';
import { preview } from 'vite';
import { chromium } from 'playwright';
const live = process.env.ECONOMY_URL;
const server = live ? null : await preview({ preview: { host: '127.0.0.1', port: 4217 } });
const b = await chromium.launch({ channel: 'chrome' }).catch(() => chromium.launch());
const base = (live || server.resolvedUrls.local[0]) + '#/briefing/market';
const errors = [];
try {
  for (const width of [320, 390, 1280]) {
    const p = await b.newPage({ viewport: { width, height: 890 } });
    p.setDefaultTimeout(9500);
    p.on('pageerror', (e) => errors.push([width, e.message]));
    const snap = async (name) => {
      if (process.env.SHOTS && width !== 320) {
        await p.waitForTimeout(180);
        await p.screenshot({ path: '../eco/' + name + width + '.png' });
      }
    };
    const check = async (label) => {
      const issues = await p.evaluate(() => {
        const bad = [
          ...document.querySelectorAll(
            '.ec-card,.ec-menu,.ec-firms a,.ec-rows summary,.ec-nation,.ec-ratecards,.ec-bars,.ec-big,.ec-columns,.ec-search,.ec-toggle,.ec-curve,.ec-metrics,.ec-rank,.analysis,.an-stats,.an-person,.an-lead,.an-split,.an-original,.an-reader',
          ),
        ]
          .filter((n) => n.clientWidth > 0 && n.scrollWidth > n.clientWidth + 2)
          .map((n) => [n.className || n.tagName, n.clientWidth, n.scrollWidth, n.innerText?.slice(0, 20)]);
        if (document.documentElement.scrollWidth > innerWidth)
          bad.push(['page', document.documentElement.scrollWidth]);
        if (/undefined|NaN|Infinity/.test(document.querySelector('.economy,.an-reader')?.innerText))
          bad.push('invalid values');
        return bad;
      });
      if (issues.length) errors.push([width, label, issues.slice(0, 2)]);
    };
    await p.goto(base, { waitUntil: 'domcontentloaded' });
    await p.locator('.ec-big article').first().waitFor();
    await p.evaluate(() => document.fonts.ready);
    await snap('market');
    await check('market');
    await p.locator('.ec-rows summary').first().click();
    await p.locator('.ec-expand').first().waitFor();
    await check('opened');
    for (const path of ['rates', 'fx', 'bonds', 'etf', 'commodities', 'risk', 'sectors']) {
      await p.locator('.ec-menu a[href$="/' + path + '"]').click();
      await p.locator('.ec-menu a[href$="/' + path + '"][aria-current]').waitFor();
      if (path === 'rates') await p.locator('.ec-ratecards').waitFor();
      if (path === 'bonds') {
        await p.locator('.ec-curve button').nth(8).click();
        await p.getByText('미 국채 10년 추이', { exact: true }).waitFor();
      }
      if (path === 'sectors') {
        assert.equal(await p.locator('.ec-sector-grid .ec-card').count(), 11);
        await p.getByRole('button', { name: '반도체', exact: true }).click();
        assert.equal(await p.locator('.ec-rows summary').count(), 6);
      }
      await check(path);
      if (['bonds', 'sectors'].includes(path)) await snap(path);
    }
    await p.getByRole('link', { name: '경제', exact: true }).click();
    await p.locator('.ec-nation').first().waitFor();
    const links = await p.locator('.ec-nation').evaluateAll((ns) => ns.map((a) => a.href));
    assert.ok(links.length >= 31);
    assert.ok(links[0].endsWith('/KOR'));
    await check('country list');
    await snap('countries');
    await p.getByRole('searchbox', { name: '국가 또는 산업 검색' }).fill('일본');
    assert.equal(await p.locator('.ec-nation').count(), 1);
    await p.locator('.ec-nation').first().click();
    await p.locator('.ec-firms').waitFor();
    for (const url of links) {
      const code = url.split('/').at(-1);
      await p.goto(url, { waitUntil: 'domcontentloaded' });
      await p.waitForFunction(
        (c) => document.querySelector('select[aria-label="경제 국가 선택"]')?.value === c,
        code,
      );
      assert.ok((await p.locator('.ec-firms a').count()) >= 10);
      assert.equal(await p.locator('.ec-rank').count(), 5);
      await check(code);
      if (code === 'KOR') {
        await snap('KOR');
        if (width < 761) await p.getByRole('combobox', { name: '분석 지표' }).selectOption('real');
        else await p.getByRole('button', { name: '실질 GDP', exact: true }).click();
        await p.getByText('2015년 가격과 환율', { exact: false }).waitFor();
        await p.getByRole('button', { name: '수입', exact: true }).click();
        await p.getByText('수입 상대국·지역 비중').waitFor();
        await p.getByRole('combobox', { name: '무역 기준 연도' }).selectOption('2023');
        await check('KOR toggles');
      }
    }
    await p.goto(base.replace('/market', '/policy'), { waitUntil: 'domcontentloaded' });
    await p.locator('.po-feature').waitFor();
    assert.equal(await p.locator('.politics a[href*="/extra/"],.politics a[href*="/archive/"]').count(), 0);
    const top = await p.locator('.po-news.ranked a').evaluateAll((rows) => rows.map((a) => a.href));
    assert.equal(top.length, 10);
    for (const [i, url] of top.entries()) {
      await p.goto(url, { waitUntil: 'domcontentloaded' });
      await p.locator('.an-original').waitFor();
      const n = await p.locator('.analysis h3').count();
      assert.equal(n, 5);
      await check('article' + i);
      if ([0, 5].includes(i)) await snap('article' + i);
      await p.goBack();
      await p.locator('.po-feature').waitFor();
    }
    console.log(width, links.length + ' country profiles, all market tabs and ten top stories');
    await p.close();
  }
  console.log('Display errors', errors.length, JSON.stringify(errors.slice(0, 9)));
  assert.equal(errors.length, 0);
} finally {
  if (errors.length) console.log(JSON.stringify(errors.slice(0, 8)));
  await b.close();
  await server?.close();
}
