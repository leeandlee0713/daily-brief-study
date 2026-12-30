import { preview } from 'vite';
import { chromium } from 'playwright';
import assert from 'node:assert/strict';

async function launchBrowser() {
  for (const opts of [{ channel: 'msedge' }, { channel: 'chrome' }, {}]) {
    try {
      return await chromium.launch(opts);
    } catch {}
  }
  throw new Error('No Chromium/Edge/Chrome executable available for Playwright');
}

async function main() {
  const server = await preview({ preview: { host:'127.0.0.1', port:4179 } });
  const BASE_URL = server.resolvedUrls.local[0];
  try {

    const browser = await launchBrowser();
    const errors = [];
    const studyRequestsOnBriefing = [];

    const viewports = [
      { width: 320, height: 640 },
      { width: 360, height: 740 },
      { width: 390, height: 844 },
      { width: 420, height: 844 },
      { width: 1280, height: 800 },
    ];

    const subjects = ['korean','english','history','philosophy','business','science','music','art','film','architecture'];
    const routes = [
      ...['overview','market','business','policy','ai','science'].map(id => ({id, hash: '#/briefing' + (id === 'overview' ? '' : '/' + id)})),
      ...['explore','certificates','activities','grants','programs','saved'].map(id => ({id, hash: '#/career' + (id === 'explore' ? '' : '/' + id)})),
      ...['calendar','notices','lectures','files','assignments','scholarships'].map(id => ({id, hash: '#/school' + (id === 'calendar' ? '' : '/' + id)})),
      {id:'hub',hash:'#/study'},
      {id:'mine',hash:'#/study/mine'},
      ...subjects.map(id => ({id,hash:'#/study/' + id})),
    ];

    for (const vp of viewports) {
      const page = await browser.newPage({ viewport: vp });
      page.on('pageerror', (e) => errors.push(`${vp.width}px pageerror: ${e.message}`));
      page.on('console', (m) => {
        if (m.type() === 'error') errors.push(`${vp.width}px console.error: ${m.text()}`);
      });

      for (const rt of routes) {
        const isBriefing = rt.hash.startsWith('#/briefing');
        const isSchool = rt.hash.startsWith('#/school');
        const isCareer = rt.hash.startsWith('#/career');
        const reqListener = (req) => {
          if (isBriefing && req.url().includes('/study/')) {
            studyRequestsOnBriefing.push(`${vp.width}px ${rt.hash}: ${req.url()}`);
          }
        };
        page.on('request', reqListener);

        await page.goto(BASE_URL + rt.hash, { waitUntil: 'domcontentloaded' });
        const current = page.locator('#tab-' + rt.id + '[aria-selected=true]');
        await current.waitFor({ timeout: 6000 });
        await page.locator(isSchool ? '.school h1' : isCareer ? '.career h1' : isBriefing ? 'main h1' : rt.id === 'hub' ? '.library-grid' : rt.id === 'mine' ? '.mine-page' : '.desk-panel').first().waitFor();
        await page.waitForTimeout(120);

        const metrics = await page.evaluate(() => ({
          canvas: getComputedStyle(document.documentElement).backgroundColor,
          header: getComputedStyle(document.querySelector('.masthead')).backgroundColor,
          themeColor: document.querySelector('meta[name="theme-color"]').content,
          theme: getComputedStyle(document.documentElement).colorScheme,
          tabs: document.querySelectorAll('[role=tab]').length,
          current: document.querySelectorAll('[role=tab][aria-selected=true]').length,
          iframeCount: document.querySelectorAll('iframe').length,
          scrollWidth: document.documentElement.scrollWidth,
          innerWidth: window.innerWidth,
        }));

        page.off('request', reqListener);

        assert.equal(metrics.theme, isBriefing ? 'dark' : 'light');
        const canvas = isBriefing ? 'rgb(0, 0, 0)' : isSchool ? 'rgb(243, 248, 255)' : isCareer ? 'rgb(255, 255, 255)' : 'rgb(250, 246, 234)';
        assert.equal(metrics.canvas, canvas);
        assert.equal(metrics.header, canvas);
        assert.equal(metrics.themeColor, canvas);
        assert.equal(metrics.tabs, isSchool || isBriefing || isCareer ? 6 : 12);
        assert.deepEqual(await page.locator('.mode-picker button').allTextContents(), ['브리핑','스터디','진로&생활','학교']);
        assert.equal(await page.locator('.mode-picker [aria-current]').innerText(),isSchool ? '학교' : isCareer ? '진로&생활' : isBriefing ? '브리핑' : '스터디');
        assert.equal(metrics.current, 1);
        assert.ok(await current.evaluate(tab => {
          const item = tab.getBoundingClientRect(), bar = tab.parentElement.getBoundingClientRect();
          return item.left >= bar.left-1 && item.right <= bar.right+1;
        }), 'selected tab not visible: ' + rt.hash);
        if (isSchool) assert.deepEqual(await page.getByRole('tab').allTextContents(), ['일정&캘린더','학교전체공지','강의공지','파일정리','과제','장학금']);
        if (isCareer) {
          assert.deepEqual(await page.getByRole('tab').allTextContents(),['전체','자격증','대외활동','국가지원금','국가사업','저장함']);
          const rows = page.locator('.cr-list li');
          assert.equal(await rows.count(), rt.id === 'explore' ? 24 : rt.id === 'saved' ? 1 : 6);
          if (rt.id === 'explore') {
            const search = page.getByRole('searchbox');
            await page.getByRole('button',{name:'스포츠',exact:true}).click();
            await search.fill('축구');
            assert.equal(await rows.count(),1);
            await search.fill('존재하지 않는 항목');
            await page.getByRole('button',{name:'필터 초기화'}).click();
            assert.equal(await rows.count(),24);
            await page.locator('.cr-list .cr-save').first().click();
          }
          if (rt.id === 'programs') {
            await page.locator('.cr-notices').waitFor();
            if (await page.locator('details.cr-notices').count()) {
              await page.locator('.cr-notices summary').click();
              assert.ok((await page.locator('.cr-notices li a').count()) > 0);
              assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
              await page.locator('.cr-notices summary').click();
            }
          }
          if (rt.id === 'saved') {
            await page.reload();
            await page.locator('.cr-pick').waitFor();
            assert.equal(await rows.count(),1);
            await page.locator('.cr-save').first().click();
            await page.locator('.cr-empty').waitFor();
          } else {
            const pick = rows.last().locator('.cr-pick');
            const title = await pick.locator('strong').innerText();
            await pick.click();
            const detail = page.locator(vp.width <= 800 ? '.cr-dialog[open]' : '.cr-detail');
            await detail.waitFor();
            assert.equal(await detail.locator('h2').innerText(), title);
            assert.match(await detail.locator('.cr-actions a').last().getAttribute('href'),/^https:\/\//);
            assert.ok(await detail.evaluate(el => el.scrollWidth <= el.clientWidth && el.getBoundingClientRect().bottom > 120));
            if (vp.width <= 800) await page.keyboard.press('Escape');
          }
        }
        if (isBriefing) {
          assert.deepEqual(await page.getByRole('tab').allTextContents(),
            ['오늘 브리핑','시장·시세','경영동향','정치·사회','AI 트렌드','과학동향']);
          if(rt.id==='overview') assert.doesNotMatch(await page.locator('main').innerText(), /함께 공부할 개념|오늘의 질문/);
          if(rt.id==='ai'){
            const article=page.locator('.ai-top .headlines details').first();
            assert.equal(await page.locator('.ai-top .headlines a').count(),10);
            assert.ok(!await article.locator('a').isVisible());
            await article.locator('summary').click();
            assert.ok(await article.locator('a').isVisible());
            assert.deepEqual(await article.locator('h3').allTextContents(),['요약','배경']);
          }
          if(rt.id==='business'){
            assert.equal(await page.locator('.companies li').count(),50);
            if(vp.width<=780) await page.locator('.industry-compact select').selectOption('chip');
            else await page.locator('.industry-nav').getByRole('button',{name:'반도체',exact:true}).click();
            await page.locator('.sub-industries').getByRole('button',{name:'EUV',exact:true}).click();
            await page.locator('.firm-open').filter({hasText:'ASML'}).first().click();
            await page.locator('dialog .plots').waitFor();
            assert.equal(await page.locator('dialog .profit-plot').count(),2);
            await page.keyboard.press('Escape');
            if(vp.width<=780) await page.locator('.industry-compact select').selectOption('bank');
            else await page.locator('.industry-nav').getByRole('button',{name:'은행',exact:true}).click();
            await page.getByRole('button',{name:'총자산',exact:true}).click();
            assert.equal(await page.locator('.companies li').count(),50);
            const ticker=(await page.locator('.firm small').first().textContent()).split(' · ')[1];
            await page.locator('.company-search input').fill(ticker);
            assert.match(await page.locator('.company-rank').first().innerText(),/^01$/);
          }
          if(rt.id==='science'){
            const counts=await page.locator('.science-field').evaluateAll(sections=>sections.map(s=>s.querySelectorAll('a').length));
            assert.deepEqual(counts,Array(8).fill(3));
          }
        }
        if (rt.id === 'history') {
          const dates = () => page.locator('.timeline li').evaluateAll(rows=>rows.map(el=>Number(el.dataset.year)));
          const first = await dates();
          assert.equal(first.length, 10);
          assert.equal(await page.locator('.desk-entry').count(), 0);
          await page.locator('.desk-pages button').last().click();
          const next = await dates();
          assert.equal(next.length,10);
          assert.deepEqual([...first,...next], [...first,...next].sort((a,b)=>a-b));
          assert.notDeepEqual(first,next);
          await page.locator('.desk-pages select').selectOption({index:7});
          assert.equal((await dates()).length,1);
          assert.ok(await page.locator('.desk-pages button').last().isDisabled());
          await page.locator('.desk-pages button').first().click();
          assert.equal((await dates()).length,10);
        }
        if (rt.id === 'policy') {
          await page.locator('.po-feature').waitFor();
          await page.locator('.po-nav').getByRole('link',{name:'국제정치'}).click();
          await page.getByRole('heading',{name:'세계 정치 이슈 TOP 5'}).waitFor();
          assert.equal(await page.locator('.po-news.ranked li').count(),5);
          await page.getByRole('link',{name:'지난 쟁점 기록'}).click();
          await page.locator('.po-reading details').first().waitFor();
          assert.ok(await page.locator('.po-reading details').count() > 0);
        }
        if (rt.id === 'ai') assert.ok(await page.locator('.fold-list .fold').count() > 0);
        if (metrics.iframeCount !== 0) {
          throw new Error(`Found ${metrics.iframeCount} iframes on ${rt.hash}`);
        }
        if (metrics.scrollWidth > metrics.innerWidth) {
          throw new Error(
            `Horizontal overflow at ${vp.width}px on ${rt.hash}: scrollWidth=${metrics.scrollWidth} > innerWidth=${metrics.innerWidth}`
          );
        }
      }
      await page.getByRole('tab',{name:'건축'}).press('Home');
      await page.locator('#tab-hub[aria-selected=true]').waitFor();
      await page.getByRole('tab',{name:'홈',exact:true}).press('ArrowRight');
      await page.locator('#tab-mine[aria-selected=true]').waitFor();
      await page.getByRole('tab',{name:'내 공부'}).press('ArrowRight');
      await page.locator('#tab-korean[aria-selected=true]').waitFor();
      if (vp.width < 500) {
        await page.getByRole('button',{name:'스터디 과목 전체 보기'}).click();
        await page.locator('.tab-menu').getByRole('button',{name:'경영경제'}).click();
        await page.locator('#tab-business[aria-selected=true]').waitFor();
      }
      await page.close();
    }

    await browser.close();

    if (studyRequestsOnBriefing.length > 0) {
      throw new Error(`Briefing tab fetched study JSONs: ${studyRequestsOnBriefing.join('; ')}`);
    }
    if (errors.length > 0) {
      throw new Error(`Console/page errors detected:\n${errors.join('\n')}`);
    }

    console.log('[e2e-responsive] PASS: 5 viewports x 30 routes — 0 iframes, 0 horizontal overflow, 0 study requests on Briefing, 0 console errors.');
  } finally {
    await server.close();
  }
  process.exit(0);
}

main().catch((err) => {
  console.error('[e2e-responsive] FAILED:', err);
  process.exit(1);
});
