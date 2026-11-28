import {freshEntry,type Entry} from './model.ts';
import {entrySchema} from './validation.ts';
export function isBookImport(value:unknown):value is {books:unknown[];schema_version?:unknown}{return !!value&&typeof value==='object'&&!Array.isArray(value)&&Array.isArray((value as {books?:unknown}).books)}
/** Convert structured book libraries without guessing missing dates or discarding source fields. */
export function convertBookImport(value:unknown){
 if(!isBookImport(value))throw Error('Choose a book file containing a books array.');
 if(value.books.length<1||value.books.length>2000)throw Error('Import between 1 and 2,000 books at a time.');
 const entries=value.books.map((raw,index)=>{
  if(!raw||typeof raw!=='object'||Array.isArray(raw))throw Error(`Book ${index+1} is not a valid book record.`);
  const b=raw as Record<string,unknown>,str=(key:string)=>typeof b[key]==='string'?b[key] as string:b[key]==null?'':String(b[key]);
  const title=str('title').trim();if(!title)throw Error(`Book ${index+1} needs a title.`);
  const statuses:Record<string,string>={finished:'Read',reading_or_unfinished:'Reading',owned_unread:'Want to read',wishlist:'Want to read'};
  const status=statuses[str('status')]||str('status'),owned=b.owned_physical===true||b.status==='owned_unread';
  const ratingText=str('rating').trim(),rating=ratingText?Number(ratingText.replace(',','.')):0;
  if(!Number.isFinite(rating)||rating<0||rating>10)throw Error(`Check the rating for “${title}”; iopea uses 0–10.`);
  const comments=[str('notes'),str('alternate_titles')&&`Alternate titles: ${str('alternate_titles')}`,str('tags')&&`Tags: ${str('tags')}`,str('source')&&`Source: ${str('source')}`].filter(Boolean).join('\n\n');
  const identity=str('id')||String(index+1);
  const entry={...freshEntry('books'),id:'books-import-'+identity,title,rawText:title,content:'',creator:str('author'),status,bookShelf:owned?'inventory':b.status==='wishlist'?'wish':'',startedDate:str('date_started'),finishedDate:str('date_finished'),comments,rating,ratingSet:!!ratingText,createdAt:null,updatedAt:null,importedAt:null,bookImportSource:{schemaVersion:value.schema_version??null,record:raw}};
  const checked=entrySchema.safeParse(entry);if(!checked.success)throw Error(`Check “${title}”: ${checked.error.issues[0].message}. Nothing was imported.`);
  return checked.data as Entry;
 });
 return {format:'commonplace',version:2,entries,lists:[]};
}
