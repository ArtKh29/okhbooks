/* Public read-only data adapter. Never accepts service keys or session tokens. */
(function(root){
  'use strict';
  const PROJECT='https://qaxtkvqtskxpwmhfodah.supabase.co';
  const KEY='sb_publishable_4Y8C8jX7cjXs7ejlAwNdIQ_s1CWPf-H';
  const idPattern=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
  function id(value){if(typeof value!=='string'||!idPattern.test(value))throw new Error('Некорректная ссылка');return value}
  function mediaUrl(value){try{const u=new URL(value);return u.protocol==='https:'&&!u.username&&!u.password?u.href:null}catch{return null}}
  function createApi(fetcher=root.fetch.bind(root)){
    async function read(table,params,signal){
      const url=new URL(PROJECT+'/rest/v1/'+table);
      for(const [k,v] of Object.entries(params))url.searchParams.set(k,String(v));
      const response=await fetcher(url.href,{method:'GET',headers:{apikey:KEY,Accept:'application/json'},credentials:'omit',cache:'no-store',signal});
      if(!response.ok)throw new Error('Ошибка загрузки ('+response.status+')');
      const rows=await response.json();
      if(!Array.isArray(rows))throw new Error('Неверный ответ сервера');
      return rows;
    }
    const fields='id,title,author,genre,description,cover_url,status,stage,created_at';
    const bookFilter={select:fields,status:'eq.published'};
    return Object.freeze({
      async catalog({offset=0,limit=24,query='',genre='',stage='',signal}={}){
        if(!Number.isInteger(offset)||offset<0||!Number.isInteger(limit)||limit<1||limit>100)throw new Error('Некорректная страница');
        const params={...bookFilter,order:'created_at.desc,id.asc',offset,limit};
        const q=String(query).trim().slice(0,100);
        if(q){const quoted='"*'+q.replace(/\\/g,'\\\\').replace(/"/g,'\\"')+'*"';params.or='(title.ilike.'+quoted+',author.ilike.'+quoted+')'}
        if(genre)params.genre='eq.'+String(genre).slice(0,200);
        if(['writing','finished'].includes(stage))params.stage='eq.'+stage;
        const rows=await read('books',params,signal);
        return rows.filter(b=>b.status==='published');
      },
      async book(bookId,signal){const rows=await read('books',{...bookFilter,id:'eq.'+id(bookId),limit:1},signal);return rows.find(b=>b.status==='published'&&b.id===bookId)||null},
      async chapters(bookId,signal){return read('chapters',{select:'id,book_id,num,title,sort_order',book_id:'eq.'+id(bookId),order:'sort_order.asc,num.asc,id.asc',limit:1000},signal)},
      async chapter(bookId,chapterId,signal){
        const rows=await read('chapters',{select:'id,book_id,num,title,content',book_id:'eq.'+id(bookId),id:'eq.'+id(chapterId),limit:1},signal);
        return rows.find(c=>c.book_id===bookId&&c.id===chapterId)||null
      },
      async media(chapterId,signal){return read('media',{select:'id,kind,url,title,caption,pos,dur',chapter_id:'eq.'+id(chapterId),order:'pos.asc,id.asc',limit:1000},signal)},
      async comments(chapterId,signal){return read('chapter_comments',{select:'id,user_id,body,created_at',chapter_id:'eq.'+id(chapterId),order:'created_at.desc,id.desc',limit:50},signal)},
      async names(ids,signal){if(!Array.isArray(ids)||ids.length===0)return [];return read('profiles',{select:'id,display_name',id:'in.('+ids.slice(0,50).map(id).join(',')+')',limit:50},signal)},
      async reviews(bookId,signal){return read('reviews',{select:'rating,text,created_at',book_id:'eq.'+id(bookId),order:'created_at.desc',limit:50},signal)}
    });
  }
  const api={createApi,id,mediaUrl};
  if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.LectoriaData=Object.freeze(api);
})(globalThis);
