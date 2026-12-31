import { preview } from 'vite';
import { chromium } from 'playwright';
import assert from 'node:assert/strict';

const live = process.env.ENGLISH_TEST_URL;
const server = live ? null : await preview({preview:{host:'127.0.0.1',port:4197}});
const base = live || server.resolvedUrls.local[0];
const browser = await chromium.launch({channel:'chrome'}).catch(()=>chromium.launch());
const page = await browser.newPage({viewport:{width:1280,height:860}});
page.setDefaultTimeout(10000);
page.on('console',m=>{if (m.type()==='error') console.log('console',m.text().slice(0,250));});
page.on('requestfailed',r=>console.log('request',decodeURI(r.url()).slice(0,150),r.failure()?.errorText));
const errors=[];
page.on('pageerror',e=>errors.push(e.message));
const btn = name=>page.getByRole('button',{name,exact:true});
const click = name=>btn(name).click();
const pressed = async name=>{await btn(name).waitFor();assert.equal(await btn(name).getAttribute('aria-pressed'),'true',name);};
const fit = async ()=>assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),'overflow');
const snap = async name=>{if (process.env.ENGLISH_SHOTS) await page.screenshot({path:process.env.ENGLISH_SHOTS+'/'+name+'.png'});};
async function original() {
  await page.locator('canvas:visible').first().waitFor({timeout:30000});
  await page.waitForFunction(()=>document.querySelectorAll('.exam-viewport[hidden]').length===0);
  assert.ok(await page.locator('canvas').first().evaluate(c=>{
    const d=c.getContext('2d').getImageData(0,0,c.width,c.height).data;
    return d.some((v,i)=>i%4===0&&v<100);
  }));
  await fit();
}
try {
  await page.goto(base+'#/study/english');
  await click('영단어');
  assert.equal(await btn('토익 LC').count(),0);
  assert.equal(await btn('토익 RC').count(),0);
  const word = page.locator('.desk-entry').first();
  await click('영어 숨김');
  assert.doesNotMatch(await word.innerText(),/accept/i);
  assert.match(await word.innerText(),/수락하다/);
  await click('한국어 숨김');
  assert.doesNotMatch(await word.innerText(),/accept|수락하다/i);
  await word.locator('.masked-word').click();
  assert.match(await word.innerText(),/accept/i);
  await click('영어 숨김');
  assert.doesNotMatch(await word.innerText(),/수락하다/);
  await click('한국어 숨김');
  await page.getByLabel('페이지 선택').selectOption('2');
  await word.locator('.tile-open').click();
  await btn('목록').waitFor();
  await page.goBack();
  await word.waitFor();
  assert.equal(await page.getByLabel('페이지 선택').inputValue(),'2');
  await click('퀴즈');
  await click('영어문법');
  await click('5문항');
  await click('퀴즈 시작');
  await btn('퀴즈 나가기').waitFor();
  await page.goBack();
  await pressed('퀴즈'); await pressed('영어문법'); await pressed('5문항');
  await page.goForward();
  await click('퀴즈 나가기');
  await pressed('영어문법');
  await page.goBack();
  await page.locator('.desk-sections [aria-pressed=true]').filter({hasText:'영단어'}).waitFor();
  console.log('Word masking / details / quiz history OK');
  await click('독해');
  assert.equal(await page.locator('.desk-title span').innerText(),'1,644문항');
  await click('미리보기');
  assert.equal(await page.locator('.desk-title span').innerText(),'29문항');
  await snap('eng-pick');
  for(const year of [2026,2025,2024,2023,2022,2021,2020]) {
    await click(year+'학년도');
    await click('퀴즈 시작');
    await original();
    if (year===2026) {
      await snap('eng-reading');
      await click('②');
      await page.getByText('정답입니다.',{exact:true}).waitFor();
      await click('다음 문항');
      await original();
      await click('⑤');
      await click('결과 보기');
      await page.getByText('2 / 2',{exact:true}).waitFor();
      await click('돌아가기');
    } else await page.goBack();
    await pressed(year+'학년도');
    console.log(year,'OK');
  }
  await page.setViewportSize({width:360,height:800});
  await click('토익 RC');
  await pressed('공식 샘플');
  await click('추가 연습');
  await page.locator('select[aria-label="학습 단계"]').waitFor();
  await click('공식 샘플');
  assert.equal(await page.locator('.desk-title span').innerText(),'30문항');
  await click('Part 7');
  await page.getByLabel('시작 문항').selectOption({label:'Part 7 · 176번'});
  await fit();
  await click('퀴즈 시작');
  await original();
  assert.equal(await page.locator('canvas').count(),2);
  await click('확대'); await fit(); await click('맞춤');
  await page.goBack();
  await pressed('Part 7');
  assert.equal(await page.getByLabel('시작 문항').locator('option:checked').innerText(),'Part 7 · 176번');
  await click('토익 LC');
  assert.equal(await page.locator('.desk-title span').innerText(),'30문항');
  await click('Part 3');
  await snap('eng-lc-pick');
  await click('퀴즈 시작');
  await original();
  await page.locator('audio').evaluate(a=>a.play());
  await page.waitForFunction(()=>document.querySelector('audio')?.currentTime>0.25);
  await snap('eng-lc');
  await click('전체 보기');
  await click('문항 보기');
  await click('B');
  await click('다음 문항');
  await page.getByText('ETS 공식 샘플 · 33번').waitFor();
  await page.goBack();
  await pressed('Part 3');
  await fit();
  if (process.env.ENGLISH_ALL_AUDIO) {
    await click('전체');
    for (const n of [1,2,7,8,9,10,35,38,41,71,74,77,80]) {
      const option = page.getByLabel('시작 문항').locator('option').filter({hasText:'· '+n+'번'});
      await page.getByLabel('시작 문항').selectOption(await option.getAttribute('value'));
      await click('퀴즈 시작');
      await original();
      await page.locator('audio').evaluate(a=>a.play());
      await page.waitForFunction(()=>document.querySelector('audio')?.currentTime>0.2);
      console.log('LC',n,'OK');
      await page.goBack();
      await pressed('토익 LC');
    }
  }
  assert.deepEqual(errors,[]);
  console.log('RC shared pages / LC playback / mobile OK',base);
} catch(e) {
  console.log((await page.locator('main').innerText()).slice(0,420),errors);
  await snap('eng-error');
  throw e;
} finally {
  await browser.close();
  await server?.close();
}
