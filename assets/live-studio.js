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
const mediaTypes=Object.freeze({
 'image/png':['photo','png'], 'image/jpeg':['photo','jpg'],'image/webp':['photo','webp'],'image/gif':['photo','gif'],
 'audio/mpeg':['audio','mp3'],'audio/wav':['audio','wav'],'audio/ogg':['audio','ogg'],'audio/mp4':['audio','m4a'],
 'video/mp4':['video','mp4'],'video/webm':['video','webm']
});
async function validateMedia(file){
 const type=mediaTypes[file?.type];if(!type||!Number.isFinite(file.size)||file.size<12||file.size>60*1024*1024)throw Error('Разрешены PNG, JPEG, WebP, GIF, MP3, WAV, OGG, M4A, MP4 и WebM до 60 МБ');
 const b=new Uint8Array(await file.slice(0,16).arrayBuffer()),str=(a,z)=>String.fromCharCode(...b.slice(a,z));
 const ok={
 png:b[0]===137&&str(1,4)==='PNG'&&b[4]===13&&b[5]===10&&b[6]===26&&b[7]===10,
 jpg:b[0]===255&&b[1]===216&&b[2]===255,webp:str(0,4)==='RIFF'&&str(8,12)==='WEBP',gif:['GIF87a','GIF89a'].includes(str(0,6)),
 mp3:str(0,3)==='ID3'||b[0]===255&&(b[1]&224)===224,wav:str(0,4)==='RIFF'&&str(8,12)==='WAVE',ogg:str(0,4)==='OggS',
 m4a:str(4,8)==='ftyp',mp4:str(4,8)==='ftyp',webm:b[0]===26&&b[1]===69&&b[2]===223&&b[3]===163
 }[type[1]];
 if(!ok)throw Error('Содержимое файла не соответствует формату');return {kind:type[0],ext:type[1],type:file.type};
}
// Read just Word's main XML part using central directory; cap expanded data.
async function docxXml(bytes){
 const a=bytes instanceof Uint8Array?bytes:new Uint8Array(bytes),d=new DataView(a.buffer,a.byteOffset,a.byteLength),u16=o=>d.getUint16(o,true),u32=o=>d.getUint32(o,true);
 if(a.length<22||a.length>12000000)throw Error('DOCX до 12 МБ');let end=-1;
 for(let i=a.length-22;i>=Math.max(0,a.length-65557);i--)if(u32(i)===0x06054b50&&i+22+u16(i+20)===a.length){end=i;break}
 if(end<0||u16(end+4)||u16(end+6))throw Error('Некорректный архив DOCX');
 let p=u32(end+16),count=u16(end+10);if(count>4096||p+u32(end+12)>end)throw Error('Некорректный архив DOCX');
 for(let i=0;i<count;i++){
  if(p+46>end||u32(p)!==0x02014b50)throw Error('Повреждён DOCX');
  const flag=u16(p+8),method=u16(p+10),compressed=u32(p+20),size=u32(p+24),nameLen=u16(p+28),extra=u16(p+30),comment=u16(p+32),offset=u32(p+42),next=p+46+nameLen+extra+comment;
  if(next>end)throw Error('Повреждён DOCX');
  const name=new TextDecoder().decode(a.slice(p+46,p+46+nameLen));p=next;
  if(name!=='word/document.xml')continue;
  if(flag&1||size>4000000||compressed>12000000||offset+30>a.length||u32(offset)!==0x04034b50)throw Error('DOCX защищён или слишком большой');
  const start=offset+30+u16(offset+26)+u16(offset+28);if(start+compressed>p||start+compressed>a.length)throw Error('Повреждён DOCX');
  const payload=a.slice(start,start+compressed);let result;
  if(method===0){result=payload}else if(method===8){const reader=new Blob([payload]).stream().pipeThrough(new DecompressionStream('deflate-raw')).getReader();let parts=[],total=0;try{for(;;){const {value,done}=await reader.read();if(done)break;total+=value.length;if(total>4000000){await reader.cancel();throw Error('Документ слишком большой')}parts.push(value)}}finally{reader.releaseLock()}result=new Uint8Array(total);let at=0;for(const part of parts){result.set(part,at);at+=part.length}}else throw Error('Неподдерживаемый DOCX');
  if(result.length!==size||result.length>4000000)throw Error('Повреждён DOCX');return new TextDecoder('utf-8',{fatal:true}).decode(result);
 }
 throw Error('В DOCX не найден текст');
}
async function documentText(file,onProgress){
 if(/\.pdf$/i.test(file.name)){if(file.size>16000000)throw Error('PDF до 16 МБ');const {pdfText}=await import('./live-pdf.mjs');return pdfText(file,onProgress)}
 if(/\.docx$/i.test(file.name)){if(file.size>12000000)throw Error('DOCX до 12 МБ');const xml=await docxXml(await file.arrayBuffer());if(/<!DOCTYPE|<!ENTITY/i.test(xml))throw Error('Недопустимый XML');const doc=new DOMParser().parseFromString(xml,'application/xml');if(doc.querySelector('parsererror'))throw Error('Повреждён XML');const ns='http://schemas.openxmlformats.org/wordprocessingml/2006/main';const lines=[...doc.getElementsByTagNameNS(ns,'p')].map(p=>[...p.getElementsByTagNameNS(ns,'t')].map(t=>t.textContent).join(''));return lines.join('\n\n')}
 if(!/\.(txt|md)$/i.test(file.name)||file.size>4000000)throw Error('Поддерживаются TXT, MD, DOCX и PDF');return file.text();
}
function findReplace(text,query,replacement){if(!query)return {text,count:0};const pieces=text.split(query),count=pieces.length-1;if(text.length+count*(replacement.length-query.length)>max)throw Error('Текст слишком длинный');return {text:pieces.join(replacement),count}}
function quoteSelection(text){return text.split('\n').map(l=>l.trim()?'«'+l.trim()+'»':l).join('\n')}
const api={findReplace,quoteSelection,key,read,write,remove,marker,dialogue,paragraphs,validateMedia,documentText,docxXml,max};
if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.LectoriaStudio=Object.freeze(api);
})(globalThis);
