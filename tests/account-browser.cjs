const assert=require('node:assert/strict'),{chromium}=require('playwright');
const uid='12345678-1234-1234-1234-123456789abc',book='22345678-1234-1234-1234-123456789abc',chapter='32345678-1234-1234-1234-123456789abc';
const user={id:uid,aud:'authenticated',role:'authenticated',email:'fixture@example.test',app_metadata:{},user_metadata:{},created_at:'2025-01-01T00:00:00Z'};
const encode=v=>Buffer.from(JSON.stringify(v)).toString('base64url');
const token=encode({alg:'HS256',typ:'JWT'})+'.'+encode({sub:uid,aud:'authenticated',exp:Math.floor(Date.now()/1000)+3600})+'.fixture';
const bookRow={id:book,title:'Тестовая книга',author:'Автор',genre:'Фэнтези',status:'published',stage:'writing',description:'Описание'};
const draft='42345678-1234-1234-1234-123456789abc',draftChapter='52345678-1234-1234-1234-123456789abc';
const draftBook={id:draft,title:'Моя рукопись',status:'draft',stage:'writing'};
let draftRow={id:draftChapter,book_id:draft,num:1,title:'Черновая глава',content:'Начальный текст',books:{owner_id:uid,status:'draft'}};
const chapterRow={id:chapter,book_id:book,num:1,title:'Первая глава',content:'Тестовый абзац\n'.repeat(80)};
(async()=>{const browser=await chromium.launch({args:['--no-sandbox']});try{
 const page=await browser.newPage({viewport:{width:375,height:850}}),writes=[],errors=[];
 page.on('pageerror',e=>errors.push(String(e)));page.on('console',m=>{if(m.type()==='error'&&/Content Security Policy|integrity/i.test(m.text()))errors.push(m.text())});
 let mark=null,review=null,progress=null,profileName='Проверочный читатель';
 await page.route('https://qaxtkvqtskxpwmhfodah.supabase.co/**',async route=>{
  const req=route.request(),u=new URL(req.url()),method=req.method(),table=u.pathname.split('/').pop(),headers={'access-control-allow-origin':'*','access-control-allow-methods':'GET,POST,PATCH,DELETE,OPTIONS','access-control-allow-headers':'*'};
  const respond=(data,status=200)=>route.fulfill({status,headers,contentType:'application/json',body:status===204?'':JSON.stringify(data)});
  if(method==='OPTIONS')return respond(null,204);
  if(u.pathname==='/auth/v1/token')return respond({access_token:token,token_type:'bearer',expires_in:3600,expires_at:Math.floor(Date.now()/1000)+3600,refresh_token:'fixture-refresh',user});
  if(u.pathname==='/auth/v1/user')return respond(user);
  if(u.pathname==='/auth/v1/logout')return respond(null,204);
  if(!u.pathname.startsWith('/rest/v1/'))return respond({});
  if(method==='PATCH'&&table==='profiles'){assert.equal(req.headers().authorization,'Bearer '+token);assert.equal(u.searchParams.get('id'),'eq.'+uid);profileName=req.postDataJSON().display_name;writes.push('profiles');return respond({id:uid,display_name:profileName})}
  if(table==='save_author_draft_v1'){const row=req.postDataJSON();assert.equal(req.headers().authorization,'Bearer '+token);assert.equal(row.p_book,draft);if(!row.p_create&&(row.p_base_title!==draftRow.title||row.p_base_content!==draftRow.content))return respond({code:'40001',message:'draft_conflict'},409);draftRow={...draftRow,id:row.p_chapter,title:row.p_title,content:row.p_content};writes.push(table);return respond(row.p_chapter)}
  if(method==='POST'){const row=req.postDataJSON();assert.equal(row.user_id,uid);assert.equal(req.headers().authorization,'Bearer '+token);writes.push(table);if(table==='book_marks')mark=row;if(table==='reviews')review=row;if(table==='reading_progress')progress=row;return respond(null,204)}
  let data=table==='books'?(u.searchParams.has('owner_id')?[bookRow,draftBook]:[bookRow]):table==='chapters'?(u.searchParams.get('book_id')==='eq.'+draft?[draftRow]:[chapterRow]):table==='profiles'?[{id:uid,display_name:profileName}]:table==='book_marks'&&mark?[{...mark,books:bookRow}]:table==='reviews'&&review?[review]:table==='reading_progress'&&progress?[{...progress,books:bookRow}]:[];
  if(req.headers().accept?.includes('vnd.pgrst.object'))data=data[0]||null;
  return respond(data);
 });
 await page.goto('http://127.0.0.1:8765/library.html');
 await page.getByRole('link',{name:'Войти',exact:true}).click();await page.getByLabel('Email').fill('fixture@example.test');await page.getByLabel('Пароль').fill('fixture-password');await page.getByRole('button',{name:'Войти',exact:true}).click();
 await page.getByRole('heading',{name:'Проверочный читатель'}).waitFor();await page.getByLabel('Имя профиля').fill('Новое имя');await page.getByRole('button',{name:'Сохранить имя'}).click();await page.getByRole('heading',{name:'Новое имя'}).waitFor();await page.reload();await page.getByRole('heading',{name:'Новое имя'}).waitFor();
 await page.getByRole('link',{name:'Каталог',exact:true}).click();await page.getByRole('link',{name:/Тестовая книга/}).click();await page.getByLabel('Статус чтения').selectOption('reading');await page.getByText('Полка обновлена').waitFor();
 await page.getByLabel('Моя оценка').selectOption('5');await page.getByLabel('Мой отзыв').fill('Проверочный отзыв');await page.getByRole('button',{name:'Сохранить отзыв'}).click();await page.getByText('Отзыв сохранён').waitFor();
 await page.getByRole('link',{name:'Начать читать'}).click();await page.getByRole('button',{name:'Сохранить позицию'}).click();await page.getByText('Позиция сохранена').waitFor();
 await page.getByRole('link',{name:'Моя полка',exact:true}).click();await page.getByRole('link',{name:'Тестовая книга',exact:true}).waitFor();
 await page.getByRole('link',{name:'Студия автора',exact:true}).click();await page.getByRole('link',{name:'Тестовая книга · Опубликовано',exact:true}).click();await page.getByText('1. Первая глава').waitFor();await page.getByRole('link',{name:'← Мои произведения'}).click();await page.getByRole('link',{name:'Моя рукопись · Черновик'}).click();await page.getByRole('link',{name:'1. Черновая глава'}).click();
 await page.getByLabel('Текст главы').fill('Новая реплика');await page.getByLabel('Текст главы').selectText();await page.getByRole('button',{name:'Диалог',exact:true}).click();assert.equal(await page.getByLabel('Текст главы').inputValue(),'— Новая реплика');await page.reload();await page.getByLabel('Текст главы').waitFor();assert.equal(await page.getByLabel('Текст главы').inputValue(),'— Новая реплика');
 await page.getByRole('button',{name:'Предпросмотр'}).click();await page.getByText('— Новая реплика',{exact:true}).waitFor();await page.getByRole('button',{name:'Сохранить на сервере'}).click();await page.getByText('Глава сохранена на сервере').waitFor();assert.equal(draftRow.content,'— Новая реплика');
 await page.getByRole('link',{name:'+ Новая глава'}).click();await page.getByRole('heading',{name:'Новая глава',exact:true}).waitFor();await page.getByLabel('Название главы').fill('Новая глава');await page.getByLabel('Текст главы').fill('Продолжение');await page.getByRole('button',{name:'Сохранить на сервере'}).click();await page.getByRole('heading',{name:'Редактор главы'}).waitFor({timeout:10000}).catch(async e=>{console.log('after create:',page.url(),await page.locator('#live').innerText());throw e});assert.equal(draftRow.title,'Новая глава');
 await page.getByRole('link',{name:'Профиль',exact:true}).click();await page.getByRole('button',{name:'Выйти',exact:true}).click();await page.getByRole('link',{name:'Войти',exact:true}).waitFor();
 assert.deepEqual([...new Set(writes)].sort(),['book_marks','profiles','reading_progress','reviews','save_author_draft_v1']);assert.deepEqual(errors,[]);console.log('PASS: SDK login, shelf, review, progress, studio list, sign-out (mocked network)');
 }finally{await browser.close()}})().catch(e=>{console.error(e);process.exitCode=1});
