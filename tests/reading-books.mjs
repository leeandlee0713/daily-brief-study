// Local-only test. Set READING_PDFS to a folder of the user's own editions.
import assert from 'node:assert/strict';
import { readdir } from 'node:fs/promises';
import path from 'node:path';
import { preview } from 'vite';
import { chromium } from 'playwright';

const dir=process.env.READING_PDFS;
if (!dir) throw new Error('Set READING_PDFS to the folder with the full PDFs.');
const files=(await readdir(dir)).filter(f=>/202[0-6].*영어독해연습\.pdf$/.test(f));
assert.ok(files.length>0);
const base=process.env.ENGLISH_TEST_URL;
const server=base?null:await preview({preview:{host:'127.0.0.1',port:4208}});
const browser=await chromium.launch({channel:'chrome'}).catch(()=>chromium.launch());
const page=await browser.newPage({viewport:{width:1120,height:840}});
page.setDefaultTimeout(15000);
const errors=[];
page.on('pageerror',e=>errors.push(e.message));
page.on('request',r=>{ if (['POST','PUT','PATCH'].includes(r.method())) errors.push('Unexpected upload'); });
const button=name=>page.getByRole('button',{name,exact:true});
const click=name=>button(name).click();
const snap=async name=>{if(process.env.ENGLISH_SHOTS)await page.screenshot({path:path.join(process.env.ENGLISH_SHOTS,'eng-'+name+'.png')});};
async function ready(count) {
  await page.locator('canvas:visible').nth(count-1).waitFor();
  assert.equal(await page.locator('canvas:visible').count(),count);
  const sizes=await page.locator('canvas:visible').evaluateAll(canvases=>canvases.map(c=>[c.width,c.height]));
  assert.ok(sizes.every(([w,h])=>w>1000 && h>w));
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
}
try {
  await page.goto((base||server.resolvedUrls.local[0])+'#/study/english');
  await click('퀴즈');await click('독해');
  await page.locator('input[type=file]').setInputFiles(files.map(f=>path.resolve(dir,f)));
  await page.getByText(files.length+'권 연결 완료',{exact:true}).waitFor();
  await page.reload();
  await page.getByText('전체 7권 중 '+files.length+'권 연결됨',{exact:true}).waitFor();
  await snap('books');
  for (const file of files) {
    const year=file.match(/202[0-6]/)[0];
    await click(year+'학년도');
    assert.equal(await page.locator('.desk-title span').innerText(),year==='2026'?'228문항':'236문항');
    await page.getByLabel('단원 선택').selectOption({label:'Mini Test 3'});
    await page.getByLabel('시작 문항').selectOption('27');
    await click('퀴즈 시작');
    await ready(2);
    assert.match(await page.locator('.exam-links a').getAttribute('href'),/^blob:.*#page=226$/);
    if (year==='2024') await snap('rotation');
    await click('①');await click('결과 보기');await click('돌아가기');
    await button('퀴즈 시작').waitFor();
    assert.equal(await page.getByLabel('시작 문항').inputValue(),'27');
    console.log(year,'OK');
    if (year==='2022') await page.setViewportSize({width:360,height:780});
  }
  await click('2026학년도');
  await page.getByLabel('단원 선택').selectOption({label:'01강'});
  await click('퀴즈 시작');await ready(1);
  await click('②');await click('다음 문항');await ready(1);
  assert.match(await page.locator('.exam-links a').getAttribute('href'),/#page=7$/);
  await page.goBack();
  if (!files.some(f=>f.includes('2025'))) {
    await click('2025학년도');
    await page.getByLabel('단원 선택').selectOption({label:'Mini Test 3'});
    await click('퀴즈 시작');
    await page.locator('.paper-book').waitFor();
    await click('①');await click('다음 문항'); await page.goBack();
  }
  assert.deepEqual(errors,[]);
  console.log('Local PDF storage and question ranges OK');
} catch(e) {
  console.log((await page.locator('main').innerText()).slice(-550),errors);
  await snap('books-error');
  throw e;
} finally {await browser.close();await server?.close();}
