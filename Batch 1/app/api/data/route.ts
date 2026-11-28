import {getChatGPTUser} from "@/app/chatgpt-auth";
import {database} from "@/db";
import {builtinLists,defaultSettings} from "@/lib/model";
import {entrySchema,listSchema,settingsSchema} from "@/lib/validation";
import {z} from "zod";
export const dynamic="force-dynamic";
const json=(data:unknown,status=200)=>Response.json(data,{status,headers:{"Cache-Control":"no-store"}});
async function owner(){return (await getChatGPTUser())?.userId}
function failure(error:unknown){if(error instanceof z.ZodError)return json({error:error.issues[0]?.message||"Please check your entry."},400);console.error("Commonplace storage request failed",error instanceof Error?error.message:"Unknown error");return json({error:"Your changes haven’t been saved. Please try again; your draft is still here."},503)}
export async function GET(){try{const user=await owner();if(!user)return json({error:"Please sign in to open your notes."},401);const db=database();const [notes,custom,prefs]=await Promise.all([db.prepare("SELECT data,version FROM entries WHERE owner=? ORDER BY updated_at DESC").bind(user).all<{data:string;version:number}>(),db.prepare("SELECT data FROM lists WHERE owner=? ORDER BY rowid").bind(user).all<{data:string}>(),db.prepare("SELECT data FROM preferences WHERE owner=?").bind(user).first<{data:string}>()]);return json({entries:notes.results.map(row=>({...JSON.parse(row.data),version:row.version})),lists:[...builtinLists,...custom.results.map(row=>JSON.parse(row.data))],settings:{...defaultSettings,...(prefs?JSON.parse(prefs.data):{})}})}catch(e){return failure(e)}}
export async function POST(request:Request){try{
const user=await owner();if(!user)return json({error:"Please sign in to save your notes."},401);
const origin=request.headers.get("origin");if(origin&&origin!==new URL(request.url).origin)return json({error:"Request origin does not match."},403);
const raw=await request.text();if(raw.length>2200000)return json({error:"Please import less than 2 MB at a time."},413);
let body;try{body=JSON.parse(raw)}catch{return json({error:"Invalid data format."},400)}
const db=database();const now=new Date().toISOString();
const custom=await db.prepare("SELECT id FROM lists WHERE owner=?").bind(user).all<{id:string}>();const validLists=new Set([...builtinLists.map(x=>x.id),...custom.results.map(x=>x.id)]);
if(body.action==="save"){
const entry=entrySchema.parse(body.entry);if(!validLists.has(entry.listId))return json({error:"Choose an existing list."},400);
const saved={...entry,updatedAt:now,version:entry.version+1};
if(entry.version===0){const result=await db.prepare("INSERT OR IGNORE INTO entries(owner,id,data,updated_at,version) VALUES(?,?,?,?,1)").bind(user,entry.id,JSON.stringify(saved),now).run();if(!result.meta.changes){const existing=await db.prepare("SELECT data,version FROM entries WHERE owner=? AND id=?").bind(user,entry.id).first<{data:string;version:number}>();const stored=JSON.parse(existing!.data);const comparable=(v:Record<string,unknown>)=>JSON.stringify(Object.fromEntries(Object.entries(v).filter(([k])=>!["version","updatedAt","createdAt"].includes(k)).sort(([a],[b])=>a.localeCompare(b))));if(comparable(stored)!==comparable(entry))return json({error:"This draft was already saved with different content. Your current text is preserved; reopen the saved note to merge it."},409);return json({entry:{...stored,version:existing!.version}})}}
else{const result=await db.prepare("UPDATE entries SET data=?,updated_at=?,version=version+1 WHERE owner=? AND id=? AND version=?").bind(JSON.stringify(saved),now,user,entry.id,entry.version).run();if(!result.meta.changes)return json({error:"This note changed on another device. Your draft is safe. Copy your changes, close the editor, and reopen the latest note."},409)}
return json({entry:saved});
}
if(body.action==="list") {const list=listSchema.parse(body.list);if(builtinLists.some(x=>x.id===list.id))return json({error:"This list already exists."},400);await db.prepare("INSERT INTO lists(owner,id,data) VALUES(?,?,?) ON CONFLICT(owner,id) DO UPDATE SET data=excluded.data").bind(user,list.id,JSON.stringify(list)).run();return json({list})}
if(body.action==="settings"){const settings=settingsSchema.parse(body.settings);await db.prepare("INSERT INTO preferences(owner,data) VALUES(?,?) ON CONFLICT(owner) DO UPDATE SET data=excluded.data").bind(user,JSON.stringify(settings)).run();return json({settings})}
if(body.action==="import"){
const entries=z.array(entrySchema).max(200).min(1).parse(body.entries);const importedLists=z.array(listSchema).max(100).parse(body.lists||[]);const statements=[];for(const list of importedLists){if(!validLists.has(list.id)){statements.push(db.prepare("INSERT OR IGNORE INTO lists(owner,id,data) VALUES(?,?,?)").bind(user,list.id,JSON.stringify(list)));validLists.add(list.id)}}
for(const entry of entries){const imported={...entry,listId:validLists.has(entry.listId)?entry.listId:"inbox",importedAt:entry.importedAt||now,updatedAt:now,version:1};statements.push(db.prepare("INSERT OR IGNORE INTO entries(owner,id,data,updated_at,version) VALUES(?,?,?,?,1)").bind(user,entry.id,JSON.stringify(imported),now))}
const results=await db.batch(statements);return json({imported:results.slice(statements.length-entries.length).reduce((total,r)=>total+(r.meta.changes||0),0)});
}
return json({error:"Unknown action."},400);
}catch(e){return failure(e)}}
