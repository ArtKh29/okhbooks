/* Private data is accessed with the official SDK and server-side RLS. */
(function(root){
'use strict';
const PROJECT='https://qaxtkvqtskxpwmhfodah.supabase.co', KEY='sb_publishable_4Y8C8jX7cjXs7ejlAwNdIQ_s1CWPf-H';
const statuses=Object.freeze({reading:'Читаю',planned:'В планах',read:'Прочитано',dropped:'Брошено'});
const uuid=v=>{if(typeof v!=='string'||!/^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i.test(v))throw Error('Некорректная ссылка');return v};
function create(client){
let user=null,serial=0;
const listeners=new Set();
function set(u){const changed=user?.id!==u?.id;user=u;if(changed){serial++;listeners.forEach(f=>f(user))}}
async function refresh(){const seq=serial;try{const {data,error}=await client.auth.getUser();if(seq===serial)set(error?null:data?.user||null)}catch{if(seq===serial)set(null)}return user}
client.auth.onAuthStateChange((event,session)=>{if(!session){serial++;set(null)}else if(event!=='TOKEN_REFRESHED'||user?.id!==session.user?.id){if(user&&user.id!==session.user?.id){serial++;set(null)}setTimeout(()=>refresh(),0)}});
async function checked(result){const r=await result;if(r.error)throw Error('Операция не выполнена. Проверьте соединение и права доступа.');return r.data}
function uid(){if(!user)throw Error('Войдите в аккаунт');return uuid(user.id)}
async function scoped(fn){const id=uid();const result=await checked(fn(id));if(user?.id!==id)throw Error('Аккаунт изменился');return result}
return {
 get user(){return user},subscribe(fn){listeners.add(fn);return()=>listeners.delete(fn)},refresh,
 async login(email,password){const {error}=await client.auth.signInWithPassword({email,password});if(error)throw Error('Не удалось войти. Проверьте email и пароль.');await refresh();if(!user)throw Error('Не удалось подтвердить сессию')},
 async logout(){const {error}=await client.auth.signOut({scope:'local'});if(error)throw Error('Не удалось выйти');serial++;set(null)},
 profile:()=>scoped(id=>client.from('profiles').select('id,display_name,avatar_url,is_public').eq('id',id).maybeSingle()),
 async setDisplayName(value){const display_name=String(value).trim();if(!display_name||display_name.length>80)throw Error('Имя должно содержать от 1 до 80 символов');return scoped(id=>client.from('profiles').update({display_name}).eq('id',id).select('id,display_name').single())},
 profileBanner:()=>scoped(id=>client.from('profiles').select('banner_url').eq('id',id).maybeSingle()),
 async setProfileImage(type,file){
   const columns={avatar:'avatar_url',banner:'banner_url'};if(!Object.hasOwn(columns,type))throw Error('Неизвестный тип изображения');
   const id=uid(),column=columns[type];let url=null;
   if(file){if(!['image/png','image/jpeg','image/webp'].includes(file.type)||file.size>5*1024*1024)throw Error('JPG, PNG или WebP до 5 МБ');const meta=await root.LectoriaStudio.validateMedia(file);if(meta.kind!=='photo')throw Error('Выберите изображение');if(uid()!==id)throw Error('Аккаунт изменился');
     const path=id+'/'+crypto.randomUUID()+'.'+meta.ext,bucket=client.storage.from('media');
     await checked(bucket.upload(path,file,{upsert:false,contentType:meta.type,cacheControl:'3600'}));if(uid()!==id)throw Error('Аккаунт изменился');
     url=bucket.getPublicUrl(path).data?.publicUrl;if(typeof url!=='string'||!url.startsWith(PROJECT+'/storage/v1/object/public/media/'+id+'/'))throw Error('Не удалось получить ссылку');
   }
   return scoped(owner=>{if(owner!==id)throw Error('Аккаунт изменился');return client.from('profiles').update({[column]:url}).eq('id',id).select('id,'+column).single()})
 },
 shelf:()=>scoped(id=>client.from('book_marks').select('book_id,status,updated_at,books(id,title,author,cover_url,status)').eq('user_id',id).order('updated_at',{ascending:false}).limit(100)),
 progressList:()=>scoped(id=>client.from('reading_progress').select('book_id,chapter_id,scroll_percent,updated_at,books(id,title,status)').eq('user_id',id).order('updated_at',{ascending:false}).limit(100)),
 async mark(book){return scoped(id=>client.from('book_marks').select('status').eq('user_id',id).eq('book_id',uuid(book)).maybeSingle())},
 async setMark(book,status){uuid(book);if(status==='')return scoped(id=>client.from('book_marks').delete().eq('user_id',id).eq('book_id',book));if(!Object.hasOwn(statuses,status))throw Error('Неизвестный статус');return scoped(id=>client.from('book_marks').upsert({user_id:id,book_id:book,status,updated_at:new Date().toISOString()},{onConflict:'user_id,book_id'}))},
 progress:book=>scoped(id=>client.from('reading_progress').select('chapter_id,scroll_percent').eq('user_id',id).eq('book_id',uuid(book)).maybeSingle()),
 async saveProgress(book,chapter,pct,expected){if(uid()!==expected||typeof pct!=='number'||!Number.isFinite(pct))throw Error('Сессия или позиция изменились');return scoped(id=>client.from('reading_progress').upsert({user_id:id,book_id:uuid(book),chapter_id:uuid(chapter),scroll_percent:Math.round(Math.max(0,Math.min(100,pct))*100)/100,updated_at:new Date().toISOString()},{onConflict:'user_id,book_id'}))},
 review:book=>scoped(id=>client.from('reviews').select('rating,text').eq('user_id',id).eq('book_id',uuid(book)).maybeSingle()),
 async saveReview(book,rating,body){if(rating!==null&&(!Number.isInteger(rating)||rating<1||rating>5))throw Error('Оценка от 1 до 5');const text=String(body).trim();if(text.length>4000||(!rating&&!text))throw Error('Добавьте оценку или отзыв до 4000 символов');return scoped(id=>client.from('reviews').upsert({user_id:id,book_id:uuid(book),rating,text:text||null,updated_at:new Date().toISOString()},{onConflict:'book_id,user_id'}))},
 draftBooks:()=>scoped(id=>client.from('books').select('id,title,status,stage').eq('owner_id',id).order('sort_order').limit(100)),
 async uploadMedia(file){
   const id=uid(),meta=await root.LectoriaStudio.validateMedia(file);if(uid()!==id)throw Error('Аккаунт изменился');
   const path=id+'/'+crypto.randomUUID()+'.'+meta.ext,bucket=client.storage.from('media');
   await checked(bucket.upload(path,file,{upsert:false,contentType:meta.type,cacheControl:'3600'}));
   if(user?.id!==id)throw Error('Аккаунт изменился после загрузки');
   const url=bucket.getPublicUrl(path).data?.publicUrl;
   if(typeof url!=='string'||!url.startsWith(PROJECT+'/storage/v1/object/public/media/'+id+'/'))throw Error('Не удалось получить ссылку');
   return {url,kind:meta.kind};
 },
 chapterReads:book=>scoped(id=>client.from('chapter_reads').select('chapter_id,chapters!inner(book_id)').eq('user_id',id).eq('chapters.book_id',uuid(book)).limit(1000)),
 chapterRead:chapter=>scoped(id=>client.from('chapter_reads').select('chapter_id').eq('user_id',id).eq('chapter_id',uuid(chapter)).maybeSingle()),
 completeChapter:chapter=>scoped(id=>client.from('chapter_reads').upsert({user_id:id,chapter_id:uuid(chapter)},{onConflict:'user_id,chapter_id',ignoreDuplicates:true})),
 chapterLike:chapter=>scoped(id=>client.from('chapter_likes').select('chapter_id').eq('user_id',id).eq('chapter_id',uuid(chapter)).maybeSingle()),
 setChapterLike:(chapter,liked)=>scoped(id=>liked?client.from('chapter_likes').upsert({user_id:id,chapter_id:uuid(chapter)},{onConflict:'user_id,chapter_id',ignoreDuplicates:true}):client.from('chapter_likes').delete().eq('user_id',id).eq('chapter_id',uuid(chapter))),
 async addComment(chapter,body){const value=String(body).trim();if(!value||value.length>2000)throw Error('Комментарий от 1 до 2000 символов');return scoped(id=>client.from('chapter_comments').insert({user_id:id,chapter_id:uuid(chapter),body:value}))},
 isAdmin:()=>scoped(()=>client.rpc('get_my_admin_status')),
 authorNotices:()=>scoped(id=>client.from('chapter_comments').select('id,user_id,body,created_at,chapters!inner(id,title,book_id,books!inner(id,title,owner_id))').eq('chapters.books.owner_id',id).neq('user_id',id).is('hidden_at',null).order('created_at',{ascending:false}).limit(50)),
 reportComment:(comment,reason)=>{if(!['spam','abuse','other'].includes(reason))throw Error('Выберите причину');return scoped(id=>client.from('chapter_comment_reports').upsert({reporter_id:id,comment_id:uuid(comment),reason},{onConflict:'reporter_id,comment_id',ignoreDuplicates:true}))},
 moderationReports:()=>scoped(()=>client.from('chapter_comment_reports').select('id,reason,status,created_at,chapter_comments(id,body,hidden_at,chapter_id)').order('created_at',{ascending:false}).limit(100)),
 moderateComment:(comment,hide)=>scoped(()=>client.from('chapter_comments').update({hidden_at:hide?new Date().toISOString():null}).eq('id',uuid(comment)).select('id,hidden_at').single()),
 resolveReport:report=>scoped(()=>client.from('chapter_comment_reports').update({status:'resolved'}).eq('id',uuid(report)).select('id,status').single()),
 deleteComment:comment=>scoped(id=>client.from('chapter_comments').delete().eq('id',uuid(comment)).eq('user_id',id)),
 draftChapter:(book,chapter)=>scoped(id=>client.from('chapters').select('id,book_id,num,title,content,books!inner(owner_id,status)').eq('book_id',uuid(book)).eq('id',uuid(chapter)).eq('books.owner_id',id).maybeSingle()),
 async saveDraft(book,chapter,createNew,title,content,baseTitle,baseContent){
   uuid(book);uuid(chapter);const owner=uid();const value=String(title).trim();
   if(!value||value.length>200||typeof content!=='string'||content.length>1000000)throw Error('Название до 200 символов, текст до 1 000 000 символов');
   const r=await client.rpc('save_author_draft_v1',{p_book:book,p_chapter:chapter,p_create:!!createNew,p_title:value,p_content:content,p_base_title:baseTitle,p_base_content:baseContent});
   if(user?.id!==owner)throw Error('Аккаунт изменился');
   if(r.error){if(r.error.code==='40001')throw Error('Конфликт версий: глава изменилась на сервере. Локальный текст сохранён; сравните версии.');if(r.error.code==='PGRST202'||r.error.code==='42883')throw Error('Серверное сохранение пока не подключено. Локальная копия сохранена.');throw Error('Сохранение отклонено: проверьте доступ и статус книги.')}
   if(r.data!==chapter)throw Error('Сервер не подтвердил сохранение');return r.data;
 },
 draftChapters:book=>scoped(id=>client.from('chapters').select('id,book_id,num,title,books!inner(owner_id)').eq('book_id',uuid(book)).eq('books.owner_id',id).order('sort_order').order('num').limit(1000))
}}
const exported={create,statuses};
if(typeof module!=='undefined'&&module.exports)module.exports=exported;else {root.LectoriaAccount=exported; if(root.supabase)root.lectoriaAccount=create(root.supabase.createClient(PROJECT,KEY,{auth:{detectSessionInUrl:false}}))}
})(globalThis);
