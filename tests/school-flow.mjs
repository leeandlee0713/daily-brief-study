import { preview } from 'vite';
import { chromium } from 'playwright';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
const live=process.env.SCHOOL_URL;
const server=live?null:await preview({preview:{host:'127.0.0.1',port:4187}});
const browser=await chromium.launch({channel:'chrome'});
try {
  const page=await browser.newPage();
  page.setDefaultTimeout(5000);
  const errors=[];
  page.on('pageerror',e=>errors.push(String(e)));
  const click=(name)=>page.getByRole('button',{name,exact:true}).click();
  async function tab(name) {
    const item=page.getByRole('tab',{name,exact:true});
    await item.click();
    await page.getByRole('tab',{name,exact:true,selected:true}).waitFor();
  }
  const url=live||server.resolvedUrls.local[0];
  await page.goto(url+'#/career');
  await click('학교');
  await page.locator('.sc-grid').waitFor();
  for(const width of [320,360,390,421,510,511,781,880,881,1280]){
    await page.setViewportSize({width,height:810});
    await page.waitForTimeout(150);
    if(process.env.SHOTS && [320,390,1280].includes(width))await page.screenshot({path:'../school'+width+'.png'});
    const dims=await page.evaluate(()=>[document.documentElement.scrollWidth,...[...document.querySelectorAll('.brand,.mode-picker,.header-tools')].map(e=>[e.getBoundingClientRect().x,e.getBoundingClientRect().right])]);
    console.log(width,dims);
    assert.ok(dims[0]<=width && dims[1][1]<=dims[2][0] && dims[2][1]<=dims[3][0] && dims[3][1]<=width+1);
  }
  await tab('학교전체공지');
  const notices=page.locator('.sc-notices a');
  await notices.first().waitFor();
  assert.match(await notices.first().getAttribute('href'),/^https:\/\/plus\.cnu\.ac\.kr\//);
  await page.getByRole('searchbox').fill('zz99zzz');
  assert.equal(await notices.count(),0);
  await tab('장학금');
  const grants=page.locator('.sc-grants button');
  await page.locator('.sc-grants').waitFor();
  assert.equal(await page.locator('.sc-grants a').count(),0);
  const dialog=page.getByRole('dialog');
  if (!await grants.count()) await page.getByText('현재 표시할 장학금이 없어요.').waitFor();
  for (const width of [320,390,1280]) {
    await page.setViewportSize({width,height:720});
    for (const button of await grants.all()) {
      const title=await button.locator('strong').textContent();
      await button.click();
      await dialog.getByRole('heading',{name:title}).waitFor();
      assert.equal(page.context().pages().length,1);
      await dialog.getByText('신청 기한',{exact:true}).waitFor();
      await dialog.getByText('지원 자격',{exact:true}).waitFor();
      const link=dialog.getByRole('link');
      assert.match(await link.getAttribute('href'),/^https:\/\/plus\.cnu\.ac\.kr\/.*code=sub07_0713.*&mode=V&no=\d+$/);
      assert.equal(await link.getAttribute('target'),'_blank');
      assert.ok(await dialog.evaluate(el=>[document.documentElement,el,el.querySelector('.sc-grant-content')]
        .every(node=>node.scrollWidth<=node.clientWidth)));
      if (width===1280) await page.keyboard.press('Escape');
      else await click('닫기');
      await dialog.waitFor({state:'hidden'});
      assert.ok(await button.evaluate(el=>el===document.activeElement));
    }
  }
  await page.getByRole('searchbox').fill('zz99zzz');
  assert.equal(await grants.count(),0);
  await tab('강의공지');
  assert.equal(await page.locator('.sc-banner a').getAttribute('href'),'https://e-learn.cnu.ac.kr/');
  await tab('일정&캘린더');
  await click('다음 달');await click('이전 달');await click('오늘');
  async function add(kind,title){
    await click(kind+' 추가');
    await page.getByLabel('제목').fill(title);
    await click('저장');
    await page.getByText(title,{exact:true}).first().waitFor();
  }
  await add('일정','개인 일정 확인');
  await tab('과제');
  await add('과제','과제 연동 확인');
  await tab('강의공지');
  await add('강의공지','수업 공지 기록');
  await tab('파일정리');
  await click('파일 추가');
  await page.locator('input[type=file]').setInputFiles({name:'test.txt',mimeType:'text/plain',buffer:Buffer.from('test file')});
  await page.getByLabel('과목',{exact:true}).fill('전공');
  await click('저장');
  await page.locator('.sc-record').waitFor();
  await page.reload();
  const [download]=await Promise.all([page.waitForEvent('download'),click('test.txt 다운로드')]);
  assert.equal(await fs.readFile(await download.path(),'utf8'),'test file');
  await tab('일정&캘린더');
  await page.locator('.sc-agenda').getByText('과제 연동 확인').waitFor();
  await page.locator('.sc-agenda').getByText('개인 일정 확인').click();
  page.once('dialog',dialog=>dialog.accept());
  await click('삭제');
  await page.locator('dialog.sc-editor').waitFor({state:'hidden'});
  await tab('과제');
  await click('과제 연동 확인 완료');
  await page.locator('.sc-check[aria-pressed=true]').waitFor();
  await tab('일정&캘린더');
  assert.equal(await page.getByText('과제 연동 확인').count(),0);
  assert.deepEqual(errors,[]);
  console.log('PASS',url);
}finally{await browser.close();await server?.close()}
