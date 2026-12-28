const assert=require('node:assert/strict');
const {chromium}=require('playwright');
const origin='http://127.0.0.1:8765';
const book='12345678-1234-1234-1234-123456789abc',chapter='22345678-1234-1234-1234-123456789abc',chapter2='32345678-1234-1234-1234-123456789abc';
(async()=>{
const browser=await chromium.launch({args:['--no-sandbox']});
try {
for(const width of [320,375,768,1280]){
  const p=await browser.newPage({viewport:{width,height:850}});
  let empty=false;const errors=[];p.on('pageerror',e=>errors.push(String(e)));p.on('console',m=>{if(m.type()==='error'&&/Content Security Policy|integrity/i.test(m.text()))errors.push(m.text())});
  await p.route('https://qaxtkvqtskxpwmhfodah.supabase.co/rest/v1/**',async route=>{
    const u=new URL(route.request().url()),table=u.pathname.split('/').pop();
    assert.equal(route.request().method(),'GET');
    const data=table==='books'?((empty||u.searchParams.get('or')?.includes('нет совпадений'))?[]:[{id:book,title:'Тестовая книга',author:'Автор',genre:'Фэнтези',status:'published',stage:'writing',description:'<img src=x onerror=alert(1)>'}]):table==='chapters'?(u.searchParams.get('id')==='eq.'+chapter2?[{id:chapter2,book_id:book,num:2,title:'Вторая глава',content:Array.from({length:60},(_,i)=>'Текст второй главы '+i).join('\n')}]:u.searchParams.has('id')?[{id:chapter,book_id:book,num:1,title:'Первая глава',content:'Тестовый абзац'}]:[{id:chapter,book_id:book,num:1,title:'Первая глава'},{id:chapter2,book_id:book,num:2,title:'Вторая глава'}]):[];
    await route.fulfill({status:200,contentType:'application/json',headers:{'access-control-allow-origin':'*'},body:JSON.stringify(data)});
  });
  await p.goto(origin+'/index.html');await p.getByRole('heading',{name:'Открывайте истории. Создавайте свои.'}).waitFor();await p.locator('.live-home-books').getByRole('link',{name:/Тестовая книга/}).waitFor();assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+2));await p.getByRole('link',{name:'Каталог',exact:true}).click();await p.getByRole('link',{name:/Тестовая книга/}).waitFor();assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+2));await p.getByRole('searchbox').fill('нет совпадений');await p.getByText('Нет подходящих опубликованных произведений.').waitFor();assert.equal(await p.getByRole('link',{name:/Тестовая книга/}).count(),0);await p.getByRole('searchbox').fill('Тест');
  await p.getByRole('link',{name:/Тестовая книга/}).click();await p.getByRole('link',{name:'Начать читать'}).waitFor();assert.equal(await p.locator('img[src="x"]').count(),0);await p.getByRole('link',{name:'Начать читать'}).click();await p.getByText('Тестовый абзац',{exact:true}).waitFor();
  const darkBackground=await p.locator('body').evaluate(n=>getComputedStyle(n).backgroundColor);await p.getByRole('button',{name:'Тема'}).click();assert.notEqual(await p.locator('body').evaluate(n=>getComputedStyle(n).backgroundColor),darkBackground);assert.equal(await p.locator('html').getAttribute('data-live-theme'),'light');assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+2));
  await p.getByLabel('Режим чтения').selectOption('continuous');await p.locator('.continuous-stack').waitFor();try{await p.getByRole('heading',{name:'Вторая глава'}).waitFor({timeout:2000})}catch{await p.getByRole('button',{name:'Загрузить следующую главу'}).click();await p.getByRole('heading',{name:'Вторая глава'}).waitFor()}assert.equal(await p.locator('.continuous-chapter').count(),2);await p.locator('.continuous-chapter').nth(1).scrollIntoViewIfNeeded();await p.evaluate(()=>{const r=document.querySelectorAll('.continuous-chapter')[1].getBoundingClientRect();scrollTo(0,scrollY+r.top+100)});await p.waitForFunction(id=>location.hash.endsWith(id),chapter2);
  empty=true;await p.goto(origin+'/index.html#/');await p.getByRole('heading',{name:'Каталог пока пуст'}).waitFor();assert.equal(await p.locator('.live-home-books').count(),0);assert.ok(await p.getByRole('heading',{name:'Продолжить чтение'}).isVisible());assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+2));empty=false;
  await p.goto(origin+'/index.html#38');await p.waitForURL('**/preview-ui.html#38');await p.locator('#app').waitFor();
  await p.waitForFunction(()=>document.querySelector('#app')?.textContent.trim().length>20);
  for(const n of [38,31,40,33,41,42,43]){await p.evaluate(n=>location.hash=n,n);await p.waitForTimeout(150);assert.ok((await p.locator('#app').innerText()).trim(),'empty screen '+n)}
  if(width===375){
    await p.evaluate(()=>location.hash=39);await p.locator('.blankProfileBanner47').waitFor();assert.equal(await p.locator('.prof43').evaluate(n=>getComputedStyle(n).backgroundImage),'none');assert.ok(await p.locator('.prof43 .emptyProfileFace47').isVisible());
    await p.evaluate(()=>location.hash=30);await p.locator('#avatarFile47').waitFor({state:'attached'});assert.equal(await p.locator('.avatarChoice47,.coverChoice47').count(),0);
    const png=Buffer.from(await p.evaluate(()=>{const c=document.createElement('canvas');c.width=64;c.height=64;const x=c.getContext('2d');x.fillStyle='#387d91';x.fillRect(0,0,64,64);return c.toDataURL('image/png').split(',')[1]}),'base64');
    await p.locator('#avatarFile47').setInputFiles({name:'fixture.png',mimeType:'image/png',buffer:png});await p.getByRole('button',{name:'Убрать аватар'}).waitFor();await p.locator('#bannerFile47').setInputFiles({name:'fixture.png',mimeType:'image/png',buffer:png});
    // File decoding is asynchronous; wait for both independent uploads.
    await p.getByRole('button',{name:'Убрать аватар'}).waitFor();await p.getByRole('button',{name:'Убрать фон'}).waitFor();
    await p.getByRole('button',{name:'Сохранить',exact:true}).click();await p.locator('.prof43.hasProfileBanner47').waitFor();await p.reload();await p.locator('.prof43.hasProfileBanner47').waitFor();
    await p.evaluate(()=>location.hash=30);await p.getByRole('button',{name:'Убрать аватар'}).click();await p.getByRole('button',{name:'Убрать фон'}).click();await p.getByRole('button',{name:'Сохранить',exact:true}).click();await p.locator('.prof43.blankProfileBanner47').waitFor();assert.ok(await p.locator('.prof43 .emptyProfileFace47').isVisible());
  }
  assert.deepEqual(errors,[]);await p.close();
}
console.log('PASS: responsive prototype and live catalogue with mocked REST');
}finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
