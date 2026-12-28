import {getDocument,GlobalWorkerOptions} from './vendor/pdfjs/pdf.min.mjs';
GlobalWorkerOptions.workerSrc=new URL('./vendor/pdfjs/pdf.worker.min.mjs',import.meta.url).href;
export async function pdfText(file,onProgress=()=>{}){
 if(!file||file.size>16000000||file.size<5)throw Error('PDF до 16 МБ');
 const bytes=new Uint8Array(await file.arrayBuffer());if(new TextDecoder().decode(bytes.slice(0,5))!=='%PDF-')throw Error('Некорректный PDF');
 const task=getDocument({data:bytes,disableFontFace:true,useSystemFonts:false,useWasm:false,useWorkerFetch:false,stopAtErrors:true,isEvalSupported:false});
 let timer,rejectPassword;
 const password=new Promise((_,reject)=>{rejectPassword=reject});
 task.onPassword=()=>rejectPassword(Error('PDF защищён паролем'));
 const work=async()=>{const doc=await task.promise;if(doc.numPages>200)throw Error('PDF до 200 страниц');const pages=[];let total=0;
 for(let i=1;i<=doc.numPages;i++){onProgress(i,doc.numPages);const page=await doc.getPage(i);try{const data=await page.getTextContent();let text='';for(const item of data.items){if(typeof item.str!=='string')continue;const word=item.str;if(word&&text&&!/\s$/.test(text)&&!/^\s/.test(word))text+=' ';text+=word;if(item.hasEOL)text+='\n';if(text.length>1000000)throw Error('Текст слишком длинный')}const clean=text.trim();total+=clean.length+2;if(total>1000000)throw Error('Текст слишком длинный');if(clean)pages.push(clean)}finally{page.cleanup()}}
 if(!pages.length)throw Error('В PDF нет читаемого текстового слоя. Для сканов требуется OCR.');return pages.join('\n\n')};
 try{return await Promise.race([work(),password,new Promise((_,reject)=>{timer=setTimeout(()=>reject(Error('Долго читается PDF, попробуйте файл меньшего размера')),45000)})])}
 finally{clearTimeout(timer);try{await task.destroy()}catch{}}
}
