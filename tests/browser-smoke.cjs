const assert=require('node:assert/strict');
const {chromium}=require('playwright');
const origin='http://127.0.0.1:8765';
const book='12345678-1234-1234-1234-123456789abc',chapter='22345678-1234-1234-1234-123456789abc';
(async()=>{
const browser=await chromium.launch({args:['--no-sandbox']});
try {
for(const width of [375,1280]){
  const p=await browser.newPage({viewport:{width,height:850}});
  const errors=[];p.on('pageerror',e=>errors.push(String(e)));p.on('console',m=>{if(m.type()==='error'&&/Content Security Policy|integrity/i.test(m.text()))errors.push(m.text())});
  await p.route('https://qaxtkvqtskxpwmhfodah.supabase.co/rest/v1/**',async route=>{
    const u=new URL(route.request().url()),table=u.pathname.split('/').pop();
    assert.equal(route.request().method(),'GET');
    const data=table==='books'?[{id:book,title:'Тестовая книга',author:'Автор',genre:'Фэнтези',status:'published',stage:'writing',description:'<img src=x onerror=alert(1)>'}]:table==='chapters'?[{id:chapter,book_id:book,num:1,title:'Первая глава',content:'Тестовый абзац'}]:[];
    await route.fulfill({status:200,contentType:'application/json',headers:{'access-control-allow-origin':'*'},body:JSON.stringify(data)});
  });
  await p.goto(origin+'/library.html');await p.getByRole('link',{name:/Тестовая книга/}).waitFor();await p.getByRole('searchbox').fill('нет совпадений');assert.equal(await p.getByRole('link',{name:/Тестовая книга/}).count(),0);await p.getByRole('searchbox').fill('Тест');
  await p.getByRole('link',{name:/Тестовая книга/}).click();await p.getByRole('link',{name:'Начать читать'}).waitFor();assert.equal(await p.locator('img[src="x"]').count(),0);await p.getByRole('link',{name:'Начать читать'}).click();await p.getByText('Тестовый абзац',{exact:true}).waitFor();
  await p.getByRole('button',{name:'Тема'}).click();assert.equal(await p.locator('html').getAttribute('data-live-theme'),'light');assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+2));
  await p.goto(origin+'/index.html');await p.locator('#app').waitFor();
  await p.waitForFunction(()=>document.querySelector('#app')?.textContent.trim().length>20);
  for(const n of [38,31,40,33,41,42,43]){await p.evaluate(n=>location.hash=n,n);await p.waitForTimeout(150);assert.ok((await p.locator('#app').innerText()).trim(),'empty screen '+n)}
  assert.deepEqual(errors,[]);await p.close();
}
console.log('PASS: responsive prototype and live catalogue with mocked REST');
}finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
