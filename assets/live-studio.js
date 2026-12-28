/* Plain-text editor compatible with the legacy reader's media markers. */
(function(root){
'use strict';
const max=1000000;
function key(uid,book,chapter){return 'lectoria-draft-v1:'+uid+':'+book+':'+chapter}
function read(storage,k){try{const d=JSON.parse(storage.getItem(k));return d&&d.v===1&&typeof d.title==='string'&&typeof d.content==='string'&&typeof d.chapter==='string'&&d.content.length<=max?d:null}catch{return null}}
function write(storage,k,d){try{storage.setItem(k,JSON.stringify({...d,v:1}));return true}catch{return false}}
function remove(storage,k){try{storage.removeItem(k);return true}catch{return false}}
function marker(raw,kind,title){if(!['photo','audio','video'].includes(kind))throw Error('Выберите тип медиа');const u=new URL(raw);if(u.protocol!=='https:'||u.username||u.password||/[|\]\r\n]/.test(raw))throw Error('Требуется безопасная HTTPS-ссылка');return '\n[[media:'+u.href+'|'+kind+'|'+String(title).replace(/[|\]\r\n]/g,' ').slice(0,120)+']]\n'}
function dialogue(text){return text.split('\n').map(l=>l.trim()&&!/^\s*[—–]/.test(l)?'— '+l.trimStart():l).join('\n')}
function paragraphs(text){return text.replace(/\r\n?/g,'\n').split(/\n+/).map(l=>l.trim()).filter(Boolean).join('\n\n')}
const api={key,read,write,remove,marker,dialogue,paragraphs,max};
if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.LectoriaStudio=Object.freeze(api);
})(globalThis);
