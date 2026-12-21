import {beginSlide} from "@/lib/tab-slide";
import {starterListIds,newWorkspaceSettings} from '@/lib/model';
import {SortPicker} from '@/components/sort-picker';
import {firstQuote,listColorsForTheme} from '@/lib/colorways';
import {SettingsSheet} from "@/components/settings-sheet";
import {DailyDatePicker} from "@/components/daily-date-picker";
import {memberships,finishedIn,setFinished,removeMembership} from "@/lib/memberships";
import {listPath,filingChoices,collectionCounts,orderedCollections} from "@/lib/list-tree";
import {FolderOptions} from "@/components/folder-options";
"use client";
import {notesInScope,listAsText} from "@/lib/collection-tools";
import type {BackupImportOptions} from "@/lib/backup-import";
import {useLayoutEffect,useCallback,useDeferredValue,useMemo,useEffect,useRef,useState} from "react";
import {WordStats} from "@/components/word-stats";
import {DayBoard} from "@/components/day-board";

import {Waypoints,House,Maximize2,Minimize2,Link2,Mail,Moon,Camera,Feather,Inbox,CalendarDays,BookOpen,Disc3,CheckCheck,Compass,Lightbulb,Heart,Plus,Search,Settings2,Sparkles,ArrowUp,Layers,HardDrive,CircleAlert,PenLine,Pin,Trash2,MoreHorizontal,Check,ChevronLeft,ChevronRight,Download,Upload,Folder,RotateCcw,X,LoaderCircle} from "lucide-react";
import {SidebarProvider,Sidebar,SidebarContent,SidebarHeader,SidebarFooter,SidebarTrigger,useSidebar} from "@/components/ui/sidebar";
import {Select,SelectContent,SelectItem,SelectTrigger,SelectValue} from "@/components/ui/select";
import {Dialog,DialogContent,DialogTitle,DialogDescription} from "@/components/ui/dialog";
import {Appearance,palette,cleanListColors} from "@/components/appearance";
import {SearchOverlay} from "@/components/search-overlay";
import {HomeWriting} from "@/components/home-writing";
import {QuickCapture} from "@/components/quick-capture";
import {SplitNote} from "@/components/split-note";
import {DailyAgenda} from "@/components/daily-agenda";
import {agendaDay,completeAgenda,writtenDay,importedDay} from "@/lib/daily";
import {EntryFields} from "@/components/entry-fields";
import {HabitHistory} from "@/components/habit-history";
import {noteText,textPatch,searchNotes,searchDictionary,entryDetails,isDoneToday,toggleHabit,bookMatches} from "@/lib/note-features";
import {flushSync} from "react-dom";
import {NoteEditor} from "@/components/note-editor";
import {TopicGrid} from "@/components/topic-grid";
import {ReorderButton} from "@/components/reorder-button";
import {ListDragHandle} from "@/components/list-drag-handle";
import {CalendarImport} from "@/components/calendar-import";
import {AlertDialog,AlertDialogContent,AlertDialogTitle,AlertDialogDescription,AlertDialogFooter,AlertDialogCancel,AlertDialogAction} from "@/components/ui/alert-dialog";
import {DropdownMenu,DropdownMenuTrigger,DropdownMenuContent,DropdownMenuItem} from "@/components/ui/dropdown-menu";
import {Tabs,TabsList,TabsTrigger} from "@/components/ui/tabs";
import {Switch} from "@/components/ui/switch";
import {Checkbox} from "@/components/ui/checkbox";
import {Empty,EmptyTitle,EmptyDescription} from "@/components/ui/empty";
import {Skeleton} from "@/components/ui/skeleton";
import {Toaster} from "@/components/ui/sonner";
import {toast} from "sonner";
import {builtinLists,freshEntry,localDate,suggestList,suggestedDate,type Entry,type List,type Settings} from "@/lib/model";
import {MarkerSettings} from "@/components/marker-settings";
import {defaultMarkers} from "@/lib/markers";
import {BulkImport,SortReview} from "@/components/bulk-import";
import {ListDesigner} from "@/components/list-designer";
import {listLayout,listDefaults,relatedLists,moveToList,dateShortcuts} from "@/lib/organization";
import {EmailBackup} from "@/components/email-backup";
import {DeviceStorage,downloadBackup} from "@/components/device-storage";
import {getLocalData,localRequest,exportLocalData} from "@/lib/local-store";
import {HabitCustomizer} from "@/components/habit-customizer";
import {NoteWriting} from "@/components/note-writing";
import {RatedAlbums} from "@/components/rated-albums";
import {isBackSwipe} from "@/lib/navigation";
import {DayCalendar} from "@/components/day-calendar";
import {StorageUsage} from "@/components/storage-usage";
import {NoteCard} from "@/components/note-card";
import {DiaryScanner} from "@/components/diary-scanner";
import {DiaryArchive} from "@/components/diary-archive";
import {ShortTermBoard} from "@/components/short-term-board"; import {BookDates} from "@/components/book-dates"; import {ListColorPicker} from "@/components/list-color-picker";
const icons:Record<string,typeof Inbox>={moon:Moon,inbox:Inbox,check:CheckCheck,compass:Compass,calendar:CalendarDays,pen:PenLine,bulb:Lightbulb,heart:Heart,spark:Sparkles,book:BookOpen,disc:Disc3,folder:Folder};
function Icon({name,...props}:{name:string;size?:number;style?:React.CSSProperties}){const I=icons[name]||Folder;return <I {...props}/>}
function Choice({value,onChange,options,label}:{value:string;onChange:(s:string)=>void;options:{value:string;label:string}[];label:string}){return <Select value={value} onValueChange={onChange}><SelectTrigger aria-label={label} className="choice"><SelectValue/></SelectTrigger><SelectContent>{options.map(o=><SelectItem key={o.value} value={o.value}>{o.label}</SelectItem>)}</SelectContent></Select>}
function formatDate(value:string|null){if(!value)return "Date unknown";return new Date(value.length===10?`${value}T12:00:00`:value).toLocaleDateString(undefined,{month:"short",day:"numeric",year:"numeric"})}
const request=localRequest;
function storeDraft(key:string,value:unknown){try{if(value===null)localStorage.removeItem(key);else localStorage.setItem(key,JSON.stringify(value))}catch{/* Database saves are independent of temporary device draft storage. */}}
function readDraft(key:string){try{return JSON.parse(localStorage.getItem(key)||"null")}catch{return null}}
export default function Home(){return <SidebarProvider><Commonplace/><Toaster position="top-left" duration={2400} toastOptions={{className:"quiet-toast"}}/></SidebarProvider>}
function useEvent<A extends unknown[],R>(handler:(...args:A)=>R){const ref=useRef(handler);useLayoutEffect(()=>{ref.current=handler});return useCallback((...args:A)=>ref.current(...args),[])}
function Commonplace(){
const {setOpenMobile,openMobile}=useSidebar();
const [entries,setEntries]=useState<Entry[]>([]),[storedLists,setLists]=useState<List[]>(builtinLists),[settings,setSettings]=useState<Settings>(newWorkspaceSettings);
const cleanColors=useMemo(()=>settings.clean38?cleanListColors(settings):undefined,[settings]);
const lists=useMemo(()=>{
  const referenced=new Set(entries.flatMap(memberships));
  for(const list of storedLists){if(list.parentId)referenced.add(list.parentId);for(const id of list.linkedListIds||[])referenced.add(id)}
  for(const marker of settings.markers||[])referenced.add(marker.listId);
  const colors=listColorsForTheme(storedLists,settings.theme,settings.listColors);
  return storedLists.flatMap(list=>{
   const index=builtinLists.findIndex(b=>b.id===list.id);
   if(list.deletedAt||settings.compactStarter&&index>=0&&!starterListIds.has(list.id)&&!referenced.has(list.id))return [];
   return [{...list,color:cleanColors?settings.listColors?.[list.id]||(index>=0?cleanColors[index%cleanColors.length]:list.color):colors.get(list.id)||list.color}];
  });
 },[storedLists,entries,settings,cleanColors]);
const calendarLists=useMemo(()=>[...lists,...storedLists.filter(list=>list.deletedAt)],[lists,storedLists]);
const [bookFilter,setBookFilter]=useState("all"),[shortUrgency,setShortUrgency]=useState("all"),[shortColumns,setShortColumns]=useState(false),[editorDetails,setEditorDetails]=useState(false);
const [splitEntry,setSplitEntry]=useState<Entry|null>(null);
const [noteActions,setNoteActions]=useState<Entry|null>(null);
const pressTimer=useRef<ReturnType<typeof setTimeout>|null>(null),pressOrigin=useRef({x:0,y:0}),suppressNoteClick=useRef(false);
function cancelPress(){if(pressTimer.current)clearTimeout(pressTimer.current);pressTimer.current=null}
useEffect(()=>()=>cancelPress(),[]);
const [scopeOpen,setScopeOpen]=useState(false);
const [homeScope,setHomeScope]=useState("list:inbox");
const [filingNote,setFilingNote]=useState<Entry|null>(null),[filingIds,setFilingIds]=useState<string[]>([]);
const [view,setView]=useState("all"),[filter,setFilter]=useState("all"),[query,setQuery]=useState(""),[sort,setSort]=useState("createdAt.desc"),[loading,setLoading]=useState(true),[loadError,setLoadError]=useState(""),[sync,setSync]=useState("loading");
const [busy,setBusy]=useState(false),[editor,setEditor]=useState<Entry|null>(null),[baseline,setBaseline]=useState(""),[discard,setDiscard]=useState(false),[recovered,setRecovered]=useState<Entry|null>(()=>{const d=readDraft("commonplace-editor");return d&&typeof d.title==="string"&&typeof d.id==="string"?d:null});
const [settingsOpen,setSettingsOpen]=useState(false),[addListOpen,setAddListOpen]=useState(false),[editingList,setEditingList]=useState<List|undefined>(undefined),[importOpen,setImportOpen]=useState(false);
const [folderOptions,setFolderOptions]=useState<List|null>(null),[sortParent,setSortParent]=useState<string|undefined>();
const [listSearch,setListSearch]=useState("")
const [cal,setCal]=useState({day:localDate(),mode:'overview',week:false,deleted:false})
const [calendarEntryIds,setCalendarEntryIds]=useState<string[]>([]);
const [emailOpen,setEmailOpen]=useState(false),[calendarImport,setCalendarImport]=useState(false),[toolsOpen,setToolsOpen]=useState(false),[swiped,setSwiped]=useState<string|null>(null);

const [habitsOpen,setHabitsOpen]=useState(false),[scannerOpen,setScannerOpen]=useState(false);
const [selecting,setSelecting]=useState(false),[selected,setSelected]=useState<Set<string>>(new Set()),[batchList,setBatchList]=useState("inbox"),[sortReview,setSortReview]=useState<Entry[]|null>(null);
const selectionScope=JSON.stringify([view,query,filter,homeScope])
const [previousScope,setPreviousScope]=useState(selectionScope)
if(previousScope!==selectionScope){setPreviousScope(selectionScope);setSelected(new Set())}
const [dailyMode,setDailyMode]=useState('both'),[listFolder,setListFolder]=useState(''),[newBatchList,setNewBatchList]=useState(false),[newBatchName,setNewBatchName]=useState('');
const [today,setToday]=useState(localDate()),[dailyDay,setDailyDay]=useState(localDate());
const previousDailyToday=useRef(today);useEffect(()=>{setDailyDay(day=>day===previousDailyToday.current?today:day);previousDailyToday.current=today},[today]);
useEffect(()=>{const tick=()=>setToday(localDate());const id=setInterval(tick,30000);window.addEventListener('focus',tick);return()=>{clearInterval(id);window.removeEventListener('focus',tick)}},[]);
const dataRevision=useRef(-1),deferredQuery=useDeferredValue(query);
const mutationEpoch=useRef(0),settingsQueue=useRef<Promise<void>>(Promise.resolve()),settingsRevision=useRef(0);
const settingsDialogRef=useRef<HTMLDivElement>(null);
const [searchOpen,setSearchOpen]=useState(false),[searchInitial,setSearchInitial]=useState("")
useEffect(()=>{
 const root=document.documentElement
 let previous=window.scrollY,amount=0
 const scroll=()=>{
 const y=Math.max(0,window.scrollY)
 amount=y<60||root.hasAttribute('data-writing')||view==='all'&&y<innerHeight-200?0:Math.min(1,Math.max(0,amount+(y-previous)/125))
 previous=y
 root.style.setProperty('--nav-progress',String(amount))
 }
 window.addEventListener('scroll',scroll,{passive:true})
 return ()=>{window.removeEventListener('scroll',scroll);root.style.removeProperty('--nav-progress')}
},[view])

const dirty=editor!==null&&JSON.stringify(editor)!==baseline;
const refresh=useCallback(async(silent=false)=>{const epoch=mutationEpoch.current;try{const data=await getLocalData();if(epoch!==mutationEpoch.current)return;if(dataRevision.current!==data.revision){dataRevision.current=data.revision;setEntries(old=>{const known=new Map(old.map(n=>[n.id,n]));return data.entries.map(n=>{const previous=known.get(n.id);return previous?.version===n.version?previous:n})});setLists(data.lists);setSettings(data.settings);}setLoadError("");setSync("saved");}catch(e){setSync("offline");if(!silent)setLoadError((e as Error).message)}finally{setLoading(false)}},[]);
useEffect(()=>{void request('initialize-workspace',{}).then(()=>request('initialize-folders',{})).then(()=>refresh()).catch(e=>{setLoadError(e.message);setLoading(false)});const interval=setInterval(()=>{if(document.visibilityState==="visible")refresh(true)},30000);const onFocus=()=>refresh(true);window.addEventListener("focus",onFocus);window.addEventListener("online",onFocus);window.addEventListener("commonplace-changed",onFocus);let channel:BroadcastChannel|null=null;try{channel=new BroadcastChannel("commonplace-local");channel.onmessage=onFocus}catch{}return()=>{channel?.close();{clearInterval(interval);window.removeEventListener("focus",onFocus);window.removeEventListener("online",onFocus);window.removeEventListener("commonplace-changed",onFocus)}}},[refresh]);
useEffect(()=>{document.documentElement.dataset.theme=settings.clean38?"paper":settings.theme;
document.documentElement.dataset.palette=settings.clean38?settings.cleanPalette||'Soft Pastel':''
document.documentElement.style.setProperty('--custom-ink',palette(settings)[0])
document.documentElement.dataset.design=settings.clean38?'clean38':settings.clearStyle?'clear':settings.studioStyle?'studio':settings.cleanStyle?'clean':'classic';
document.documentElement.dataset.listFill=settings.listCardFill===false?'outline':'full';
document.querySelector('meta[name="theme-color"]')?.setAttribute('content',getComputedStyle(document.body).backgroundColor);document.documentElement.dataset.font=settings.font;document.documentElement.dataset.density=settings.density;document.documentElement.style.setProperty("--writing-size",`${settings.textSize}px`)},[settings]);



useEffect(()=>{const handler=(e:KeyboardEvent)=>{if((e.metaKey||e.ctrlKey)&&e.key==="k"){e.preventDefault();if(!document.querySelector('[role="dialog"]'))setSearchOpen(true)}};window.addEventListener("keydown",handler);return()=>window.removeEventListener("keydown",handler)},[]);
const habitDay=view==="calendar"?cal.day:view==="daily-habits"?dailyDay:today;
const active=useMemo(()=>entries.filter(e=>!e.deletedAt),[entries]),currentList=lists.find(l=>l.id===view);
const {direct:listCounts,total:totalListCounts}=useMemo(()=>collectionCounts(lists,active),[lists,active]);
const orderedLists=useMemo(()=>orderedCollections(lists,entries,settings.listOrder,settings.listSortMode),[lists,entries,settings.listOrder,settings.listSortMode]);
const rankedLists=useMemo(()=>{
 const pinAgenda=(items:List[])=>[...items].sort((a,b)=>Number(b.id==="daily-agenda")-Number(a.id==="daily-agenda"));
 if(!settings.smartOrder)return pinAgenda(orderedLists);
 const recent=new Map<string,number>();
 for(const id of settings.recentFilings||[])recent.set(id,(recent.get(id)||0)+1);
 const score=(id:string)=>Math.log1p(listCounts[id]||0)+Math.log1p(settings.filingCounts?.[id]||0)+2*Math.log1p(recent.get(id)||0);
 return pinAgenda([...orderedLists].sort((a,b)=>score(b.id)-score(a.id)));
},[orderedLists,listCounts,settings.smartOrder,settings.recentFilings,settings.filingCounts]);
const filingLists=useMemo(()=>filingChoices(rankedLists,currentList?.id),[rankedLists,currentList]);
async function reorderList(id:string,target:string){const order=orderedLists.map(l=>l.id),i=order.indexOf(id),j=order.indexOf(target);if(i<0||j<0||i===j)return;order.splice(i,1);order.splice(j,0,id);await changeSettings({...settings,listOrder:order,listSortMode:"manual"})}
const layout=listLayout(currentList),linkedLists=relatedLists(view,lists),inboxEntries=active.filter(n=>n.listId==="inbox"&&!finishedIn(n,"inbox"));
const editorList=lists.find(l=>l.id===editor?.listId);

type NavState={view:string;filter:string;query:string;sort:string;bookFilter:string;dailyTab:boolean;scroll:number};
const navigationHistory=useRef<NavState[]>([]),[historySize,setHistorySize]=useState(0),initializingHabits=useRef(false);
useEffect(()=>{if(view!=='daily-habits'||loading||loadError||settings.habitsInitialized||initializingHabits.current)return;initializingHabits.current=true;void request('initialize-habits',{}).then(()=>refresh()).catch(e=>toast.error(e.message)).finally(()=>{initializingHabits.current=false})},[view,loading,loadError,settings.habitsInitialized,refresh]);
const [navigationDirection,setNavigationDirection]=useState("forward");
const lastListsPage=useRef<NavState|null>(null);
const dailyTab=useRef(false);
const inLists=view==="lists"||!!currentList&&!(view==="daily-habits"&&dailyTab.current);
function inboxOffset(){
 return document.querySelector<HTMLElement>("main .writing-stage")?.offsetHeight??0;
}
function snapshotPage(){return {view,filter,query,sort,bookFilter,dailyTab:dailyTab.current,scroll:window.scrollY}}
function rememberPage(){const page=snapshotPage();if(inLists)lastListsPage.current=page;navigationHistory.current.push(page);setHistorySize(navigationHistory.current.length)}
function restorePage(page:NavState){dailyTab.current=page.dailyTab;setView(page.view);setFilter(page.filter);setQuery(page.query);setSort(page.sort);setBookFilter(page.bookFilter);requestAnimationFrame(()=>window.scrollTo({top:Math.max(page.scroll,inboxOffset()),behavior:'instant'}))}

function goBack(){const previous=navigationHistory.current.pop();if(!previous)return;setNavigationDirection("back");setHistorySize(navigationHistory.current.length);if(inLists)lastListsPage.current=snapshotPage();restorePage(previous)}
const tabs=["lists","all","daily-habits","focus"];
const tabPages=useRef(new Map<string,NavState>());
const tabId=inLists?"lists":view;
const moving=useRef(false);
function switchTab(target:string,drag=false){
 if(moving.current)return;
 if(target===tabId){
  if(target==="lists"&&view!=="lists")navigate("lists");
  else window.scrollTo({top:inboxOffset(),behavior:"smooth"});
  return;
 }
 if(tabs.includes(tabId))tabPages.current.set(tabId,snapshotPage());
 const saved=target==="lists"?lastListsPage.current:tabPages.current.get(target);
 const direction=tabs.indexOf(target)<tabs.indexOf(tabId)?-1:1;
 const before=snapshotPage();
 const oldLists=lastListsPage.current;
 const page=saved&&(target!=="lists"||saved.view==="lists"||lists.some(l=>l.id===saved.view))?saved:undefined;
 function mount(){
  rememberPage();
  dailyTab.current=target==="daily-habits";
  flushSync(()=>{
   setSelecting(false);
   setNavigationDirection(direction<0?"back":"forward");
   setView(page?.view??target);
   setFilter(page?.filter??"all");
   setSort(page?.sort??settings.folderSort?.[target]??"createdAt.desc");
   setQuery(page?.query??"");
   setBookFilter(page?.bookFilter??"all");
  });
  window.scrollTo({top:Math.max(page?.scroll??0,inboxOffset()),behavior:"instant"});
 }
 function rollback(){
  navigationHistory.current.pop();
  lastListsPage.current=oldLists;
  dailyTab.current=before.dailyTab;
  flushSync(()=>{
   setHistorySize(navigationHistory.current.length);
   setView(before.view);
   setFilter(before.filter);
   setQuery(before.query);
   setSort(before.sort);
   setBookFilter(before.bookFilter);
  });
  window.scrollTo({top:before.scroll,behavior:"instant"});
 }
 if(matchMedia("(prefers-reduced-motion: reduce)").matches||!tabs.includes(tabId)){
  mount();
  return;
 }
 moving.current=true;
 const slide=beginSlide(direction,mount,rollback,()=>{moving.current=false});
 if(!drag)slide.settle(true);
 return slide;
}
function startTabGesture(event:React.TouchEvent<HTMLElement>){
 if(moving.current||event.touches.length!==1||editor||settingsOpen||toolsOpen||openMobile||selecting)return;
 const node=event.target as HTMLElement;
 if(node.closest('[data-horizontal-interaction],.topbar,summary,input,textarea:focus,select,[contenteditable],.note-row,.topic-strip,.short-term-board,.list-drag-handle,[role=slider]')||window.getSelection()?.toString())return;
 const start=event.touches[0],time=performance.now();
 const index=tabs.indexOf(tabId);
 const reduced=matchMedia("(prefers-reduced-motion: reduce)").matches;
 let slide:ReturnType<typeof beginSlide>|undefined;
 let direction=0;
 let recent=[{x:start.clientX,time}];
 const listeners=new AbortController();
 const signal=listeners.signal;
 function cancel(){
  listeners.abort();
  slide?.settle(false);
 }
 function move(e:TouchEvent){
  if(e.touches.length!==1)return cancel();
  const dx=e.touches[0].clientX-start.clientX,dy=e.touches[0].clientY-start.clientY;
  if(!direction){
   if(Math.max(Math.abs(dx),Math.abs(dy))<9)return;
   if(Math.abs(dx)<Math.abs(dy)*1.5)return cancel();
   if(start.clientX<40&&historySize&&dx>0)return;
   if(index<0||!tabs[index-Math.sign(dx)]||reduced)return;
   if(e.cancelable)e.preventDefault();
   direction=-Math.sign(dx);
   slide=switchTab(tabs[index+direction],true);
  }
  if(e.cancelable)e.preventDefault();
  const now=performance.now();
  recent=recent.filter(sample=>now-sample.time<110);
  recent.push({x:e.touches[0].clientX,time:now});
  slide?.move(Math.min(1,Math.max(0,-direction*dx/window.innerWidth)));
 }
 function end(e:TouchEvent){
  listeners.abort();
  const dx=e.changedTouches[0].clientX-start.clientX,dy=e.changedTouches[0].clientY-start.clientY;
  const duration=performance.now()-time;
  if(slide){
   const distance=-direction*dx;
   const anchor=recent.find(sample=>performance.now()-sample.time<130)??recent.at(-1)!;
   const velocity=-direction*(e.changedTouches[0].clientX-anchor.x)/Math.max(16,performance.now()-anchor.time);
   const projected=distance+Math.max(-120,Math.min(120,velocity*140));
   slide.settle(distance>20&&projected>window.innerWidth*.32,velocity);
  }else if(start.clientX<40&&historySize&&isBackSwipe(dx,dy,duration))goBack();
  else if(index>=0&&Math.abs(dx)>74&&Math.abs(dx)>Math.abs(dy)*1.8){
   const target=tabs[index-Math.sign(dx)];
   if(target)switchTab(target);
  }
 }
 // Touch events keep their original target even after the tab is replaced.
 node.addEventListener("touchmove",move,{passive:false,signal});
 node.addEventListener("touchend",end,{signal});
 node.addEventListener("touchcancel",cancel,{signal});
 window.addEventListener("blur",cancel,{signal});
}
function navigate(id:string,fromDailyTab=false){if(id!==view){setSelecting(false);rememberPage();setNavigationDirection("forward")}requestAnimationFrame(()=>window.scrollTo({top:inboxOffset(),behavior:"instant"}));dailyTab.current=fromDailyTab;setView(id);setSort(settings.folderSort?.[id]||(lists.find(l=>l.id===id)?.kind==="book"?"finishedDate.desc":"createdAt.desc"));setFilter("all");setQuery("");setBookFilter("all");setOpenMobile(false)}
function openEditor(note?:Entry,showDetails=false){const value=note?{...note}:{...freshEntry(currentList?.id||"inbox"),...listDefaults(currentList)};flushSync(()=>{setEditor(value);setEditorDetails(showDetails);setRecovered(null)});if(!value.version&&!showDetails)document.querySelector<HTMLTextAreaElement>('[aria-label="Note text"]')?.focus();}
const saveEntry=useCallback(async(entry:Entry)=>{mutationEpoch.current++;setSync("saving");try{const result=await request("save",{entry,silent:true});setEntries(old=>[result.entry,...old.filter(x=>x.id!==result.entry.id)]);mutationEpoch.current++;setSync("saved");return result.entry as Entry}catch(e){setSync("offline");throw e}},[]);
useEffect(()=>{const promote=()=>{const cutoff=Date.now()-86400000;for(const note of entries){if(note.listId==='philosophy'&&!note.completed&&!note.deletedAt&&note.reflectionCheckedAt&&Date.parse(note.reflectionCheckedAt)<=cutoff)void saveEntry({...note,completed:true,completedIn:{...note.completedIn,philosophy:new Date().toISOString()}})}};promote();const id=setInterval(promote,60000);return()=>clearInterval(id)},[entries,saveEntry]);
useEffect(()=>{
 const bar=document.querySelector<HTMLElement>(".topbar");
 if(!bar)return;
 const measure=()=>document.documentElement.style.setProperty("--iopea-bar-height",bar.offsetHeight+"px");
 measure();const observer=new ResizeObserver(measure);observer.observe(bar);
 return ()=>observer.disconnect();
},[]);
const [deleteChoice,setDeleteChoice]=useState<{note:Entry,scope:string,resolve:(choice:string|null)=>void}|null>(null);
function confirmRemoval(note:Entry,scope?:string):Promise<string|null>{
 const ids=memberships(note);
 if(ids.length===1)return Promise.resolve("*");
 return new Promise(resolve=>setDeleteChoice({note,scope:scope&&ids.includes(scope)?scope:note.listId,resolve}));
}
function finishChoice(choice:string|null){deleteChoice?.resolve(choice);setDeleteChoice(null)}
function contextId(note:Entry){const scope=currentList?.id||(view==="all"&&homeScope.startsWith("list:")?homeScope.slice(5):undefined);return scope&&memberships(note).includes(scope)?scope:note.listId}
async function modify(entry:Entry,patch:Partial<Entry>){if(patch.deletedAt){const choice=await confirmRemoval(entry,contextId(entry));if(!choice)return;if(choice!=="*")patch=removeMembership(entry,choice,patch.deletedAt)}else if(patch.completed!==undefined&&!patch.id){const id=contextId(entry);patch=entry.listId==="daily-habits"?toggleHabit(entry,habitDay,patch.completed):id==="daily-agenda"?completeAgenda(entry,patch.completed):setFinished(entry,id,patch.completed)}if(patch.deletedAt===null&&!lists.some(l=>l.id===entry.listId))patch={...patch,listId:"inbox",deletionBatch:undefined} as Partial<Entry>;try{const saved=await saveEntry({...entry,...patch});if(patch.deletedAt)toast("Moved to Recently deleted",{action:{label:"Undo",onClick:()=>{void modify(saved,{deletedAt:null})}}})}catch(e){toast.error((e as Error).message)}}

async function splitSavedNote(source:Entry,parts:string[],listId:string,trashOriginal:boolean){mutationEpoch.current++;try{const result=await request('split-note',{id:source.id,version:source.version,parts,listId,trashOriginal,silent:true});setEntries(old=>[...result.entries,...old.map(n=>n.id===result.original.id?result.original:n)]);setSync('saved');toast.success(`${result.entries.length} notes created`);navigate(listId)}finally{mutationEpoch.current++}}
async function changeSettings(next:Settings){const revision=++settingsRevision.current;mutationEpoch.current++;setSettings(next);settingsQueue.current=settingsQueue.current.then(async()=>{try{await request("settings",{settings:next});if(revision===settingsRevision.current)toast.success("Settings saved",{id:"settings-saved",duration:1800})}catch(e){toast.error((e as Error).message);if(revision===settingsRevision.current){const data=await getLocalData();setSettings(data.settings)}}finally{mutationEpoch.current++}});await settingsQueue.current}
async function saveList(list:List){
 const result=await request("list",{list});
 setLists(old=>[...old.filter(l=>l.id!==list.id),result.list]);
 if((settings.listColors?.[list.id]||cleanColors&&builtinLists.some(item=>item.id===list.id))&&lists.find(item=>item.id===list.id)?.color!==list.color){
  await changeSettings({...settings,listColors:{...settings.listColors,[list.id]:list.color}});
 }
 navigate(list.id);
 toast.success(editingList?"List updated":"List created");
}
function createList(folder=''){setListFolder(folder);setEditingList(undefined);setAddListOpen(true);setOpenMobile(false)}
async function exportReadable(){const data=await exportLocalData();const text=lists.map(l=>"# "+l.name+"\n\n"+data.entries.filter(n=>n.listId===l.id&&!n.deletedAt).map(n=>noteText(n)+"\n\n"+entryDetails(n).join("\n")).join("\n\n---\n\n")).join("\n\n");const file=new File([text],`iopea-notes-${localDate()}.md`,{type:"text/markdown"});try{if(navigator.canShare?.({files:[file]}))await navigator.share({files:[file]});else{const url=URL.createObjectURL(file),a=document.createElement("a");a.href=url;a.download=file.name;document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),10000)}}catch(e){if((e as Error).name!=="AbortError")toast.error("Could not export notes")}}
async function downloadList(list:List){try{const file=new File([listAsText(entries,list.id)],`iopea-${list.name.replace(/[^\p{L}\p{N} -]/gu,'').trim()||'list'}.txt`,{type:'text/plain'});if(navigator.canShare?.({files:[file]}))await navigator.share({files:[file]});else{const url=URL.createObjectURL(file),a=document.createElement('a');a.href=url;a.download=file.name;document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),10000)}}catch(e){if((e as Error).name!=='AbortError')toast.error('Could not download this list')}}
async function exportData(){try{await downloadBackup(await exportLocalData(),`iopea-${localDate()}.json`,true);await request("exported",{});toast.success("Backup prepared. Save it in Files or another safe location.")}catch(e){if((e as Error).name!=="AbortError")toast.error("Couldn’t prepare the backup.")}}
async function importNotes(incoming:Entry[],importedLists:List[],options:BackupImportOptions={}){mutationEpoch.current++;try{const result=await request("import",{entries:incoming,lists:importedLists,...options});mutationEpoch.current++;await request("initialize-folders",{});await refresh();toast.success(`${result.imported} entries saved on this device${result.skipped?`; ${result.skipped} duplicates skipped`:""}${result.settingsRestored?" · backup settings restored":""}`);return result.imported as number}finally{mutationEpoch.current++}}
async function batch(operation:string,notes=entries.filter(n=>selected.has(n.id)),newList?:List){if(!notes.length)return;const removals=new Map<string,string>();if(operation==="delete"){for(const n of notes){const choice=await confirmRemoval(n,contextId(n));if(!choice)return;if(choice!=="*")removals.set(n.id,choice)}}setBusy(true);mutationEpoch.current++;try{const result=await request("bulk",{operation,listId:filingLists.some(l=>l.id===batchList)?batchList:"inbox",newList,day:habitDay,items:notes.map(n=>({id:n.id,version:n.version,listId:operation==="complete"?contextId(n):n.listId,removeFrom:removals.get(n.id)}))});setEntries(old=>old.map(n=>result.entries.find((r:Entry)=>r.id===n.id)||n));const createdList=result.list;if(createdList)setLists(old=>[...old,createdList]);setSelected(new Set());setSync("saved");toast.success(`${result.changed} entries ${operation==="delete"?"removed":operation==="restore"?"restored":operation==="complete"?"completed":"organized"}`,operation==="delete"&&!removals.size?{action:{label:"Undo",onClick:()=>{void batch("restore",result.entries).catch(()=>{})}}}:undefined)}catch(e){toast.error((e as Error).message);throw e}finally{setBusy(false);mutationEpoch.current++}}
function doneHere(n:Entry){return n.listId==="daily-habits"?isDoneToday(n,habitDay):finishedIn(n,contextId(n))}
const inboxFeed=view==="inbox"||view==="all"&&homeScope==="list:inbox";
const visible=useMemo(()=>{let visible=(deferredQuery.trim()?searchNotes(entries,deferredQuery,lists):(view==="trash"?entries.filter(e=>e.deletedAt):active).filter(e=>["all","notes","calendar","trash"].includes(view)||view==='books'&&lists.find(l=>l.id===e.listId)?.kind==='book'||view==='albums'&&lists.find(l=>l.id===e.listId)?.kind==='album'||view==="inbox"&&filter==="pinned"&&e.pinned||e.listId===view||e.alsoIn?.includes(view))).filter(e=>filter==="all"||filter==="pinned"&&e.pinned||filter==="open"&&!doneHere(e)||filter==="completed"&&doneHere(e));
if(view==='all'&&!deferredQuery.trim()&&homeScope!=='all')visible=homeScope.startsWith('list:')?visible.filter(n=>homeScope==="list:inbox"&&filter==="pinned"&&n.pinned||n.listId===homeScope.slice(5)||n.alsoIn?.includes(homeScope.slice(5))):notesInScope(visible,lists,homeScope);
if(view==='daily-habits'&&!deferredQuery.trim())visible=visible.filter(n=>!n.habitHidden);
if(currentList?.kind==='book'&&!deferredQuery.trim())visible=visible.filter(n=>bookMatches(n,bookFilter));
if(view==='short-term'&&!deferredQuery.trim()&&shortUrgency!=='all')visible=visible.filter(n=>(n.taskPriority||'unsorted')===shortUrgency);
const dateKeys:Record<string,keyof Entry>={entryDate:'entryDate',createdAt:'createdAt',updatedAt:'updatedAt',startedDate:'startedDate',finishedDate:'finishedDate',dueDate:'dueDate'};
const [dateKey,direction]=sort.split('.');
if(sort==="taskPriority"){
 const rank={high:0,normal:1,low:2};
 visible.sort((a,b)=>(a.taskPriority?rank[a.taskPriority]:3)-(b.taskPriority?rank[b.taskPriority]:3)||(b.createdAt||"").localeCompare(a.createdAt||""));
}else if(dateKeys[dateKey])visible.sort((a,b)=>{
 const left=String(a[dateKeys[dateKey]]||''),right=String(b[dateKeys[dateKey]]||'');
 return Number(!left)-Number(!right)||(direction==='asc'?left.localeCompare(right):right.localeCompare(left));
});
else visible.sort((a,b)=>(inboxFeed?0:Number(b.pinned)-Number(a.pinned))||(sort==="oldest"?(a.entryDate||a.createdAt||a.importedAt||"").localeCompare(b.entryDate||b.createdAt||b.importedAt||""):sort==="title"?a.title.localeCompare(b.title):sort==="rating"?b.rating-a.rating:sort==="due"?(a.dueDate||"9999").localeCompare(b.dueDate||"9999"):(b.entryDate||b.createdAt||b.importedAt||"").localeCompare(a.entryDate||a.createdAt||a.importedAt||"")));
if(view==="daily-habits")visible.sort((a,b)=>Number(doneHere(a))-Number(doneHere(b)));return visible},[entries,active,lists,view,deferredQuery,filter,bookFilter,shortUrgency,sort,today,homeScope,dailyDay]);
const foldHistory=!query&&filter!=="completed"&&view!=="trash"&&view!=="daily-agenda";
const bookView=currentList?.kind==="book"&&!query;
const wantedBooks=bookView?visible.filter(n=>n.status==="Want to read"):[];
const displayed=bookView?visible.filter(n=>n.status!=="Want to read"):foldHistory?visible.filter(n=>!doneHere(n)):visible;
const bookYears=new Map<string,Entry[]>();
if(bookView)for(const book of displayed){
 const year=book.startedDate?.slice(0,4)||"";
 const group=bookYears.get(year)||[];
 group.push(book);
 bookYears.set(year,group);
}
const completedRows=foldHistory&&!bookView?visible.filter(doneHere).sort((a,b)=>(b.completedIn?.[contextId(b)]||b.agendaCompletedDate||"").localeCompare(a.completedIn?.[contextId(a)]||a.agendaCompletedDate||"")):[];
const archiveScope=currentList?.id||(view==="all"&&homeScope.startsWith("list:")?homeScope.slice(5):undefined);
const deletedRows=archiveScope&&!query&&filter==="all"?entries.filter(n=>n.deletedAt&&memberships(n).includes(archiveScope)||!memberships(n).includes(archiveScope)&&n.removedFrom?.[archiveScope]).sort((a,b)=>(b.deletedAt||b.removedFrom?.[archiveScope]||"").localeCompare(a.deletedAt||a.removedFrom?.[archiveScope]||"")):[];
const matchingLists=useMemo(()=>{const q=deferredQuery.trim().toLowerCase();return q?orderedLists.filter(l=>listPath(l,lists).toLowerCase().includes(q)):[]},[deferredQuery,orderedLists]);
const heading=view==="focus"?"Focus":view==="notes"?"Notes":view==="lists"?"Your lists":view==="all"?"Home":view==="calendar"?"Calendar":view==="trash"?"Recently deleted":currentList?.name||"All notes";

const listOptions=filingLists.map(l=>({value:l.id,label:listPath(l,lists)}));
const selectableIds=view==="calendar"?calendarEntryIds:visible.map(n=>n.id);
const selectedHere=selectableIds.filter(id=>selected.has(id));
const [copyFallback,setCopyFallback]=useState<string|null>(null);
async function handleSelectedText(action:'copy'|'combine'){
 const byId=new Map(entries.map(n=>[n.id,n]));
 const text=selectedHere.map(id=>byId.get(id)).filter((n):n is Entry=>!!n).map(noteText).join('\n\n');
 if(!text.trim())return;
 if(action==='copy'){
  try{await navigator.clipboard.writeText(text);toast.success('Selected text copied')}
  catch{setCopyFallback(text)}
  return;
 }
 if(text.length>100000){toast.error('Select fewer entries for one note, or use Copy text.');return}
 setBusy(true);
 try{
  const destination=currentList||lists.find(l=>view==='all'&&homeScope==='list:'+l.id);
  const saved=await saveEntry({...freshEntry(destination?.id||'inbox'),...listDefaults(destination),...textPatch(text)});
  setSelected(new Set());setSelecting(false);openEditor(saved);
 }catch(e){toast.error((e as Error).message)}finally{setBusy(false)}
}
const combineFromCard=useEvent(()=>void handleSelectedText("combine")),newListFromCard=useEvent(()=>{setNewBatchName("");setNewBatchList(true)});
const onSplitCard=useEvent((n:Entry)=>setSplitEntry(n));
const onOpenCard=useEvent(openEditor),onModifyCard=useEvent(modify),onActionsCard=useEvent((n:Entry)=>setNoteActions(n)),onSelectCard=useEvent((id:string,value:boolean)=>{setSelecting(true);setSelected(old=>{const next=new Set(old);if(value)next.add(id);else next.delete(id);return next})});
const openCardList=useEvent(navigate),openConcept=useEvent((tag:string)=>{setSearchInitial(tag);setSearchOpen(true)}),copyCard=useEvent(async(n:Entry)=>{const text=noteText(n);try{await navigator.clipboard.writeText(text);toast.success("Note copied")}catch{setCopyFallback(text)}});
const inboxFiling=filingNote&&memberships(filingNote).includes("inbox");
async function saveFiling(ids:string[]){
    if(!filingNote||busy||!ids.length)return;
    setBusy(true);
    try{
     const original=memberships(filingNote);
     const now=new Date().toISOString();
     const removedFrom={...filingNote.removedFrom};
     for(const id of original)if(!ids.includes(id))removedFrom[id]=now;
     for(const id of ids)delete removedFrom[id];
     const completedIn={...filingNote.completedIn};
     if(filingNote.completed)for(const id of original)completedIn[id]??=filingNote.updatedAt||now;
     await saveEntry({...filingNote,...(ids.includes("daily-agenda")&&!original.includes("daily-agenda")?{agendaDate:today}:{}),listId:ids[0],alsoIn:ids.slice(1),completed:ids.every(id=>!!completedIn[id]),completedIn,removedFrom});
     setFilingNote(null);
    }catch(error){toast.error((error as Error).message)}finally{setBusy(false)}
}
const onFileCard=useEvent((entry:Entry)=>{setListSearch("");setFilingNote(entry);setFilingIds(memberships(entry))});
function row(entry:Entry){const list=lists.find(l=>l.id===entry.listId)||storedLists.find(l=>l.id===entry.listId)||builtinLists[0];return <NoteCard showWritten={contextId(entry)==="philosophy"} showPriority={settings.showTaskPriority!==false&&contextId(entry)==="short-term"} onFile={onFileCard} onList={openCardList} onConcept={openConcept} onCopy={copyCard} key={entry.id} entry={entry} studio={!!settings.studioStyle} onCombine={combineFromCard} onNewList={newListFromCard} list={list} listNames={memberships(entry).map(id=>lists.find(l=>l.id===id)?.name).filter(Boolean).join(" · ")||list.name} email={settings.backupEmail||""} done={doneHere(entry)} layout={view===entry.listId?listLayout(list):'note'} previews={settings.previews||view==='notes'||!!deferredQuery} selecting={selecting} selected={selected.has(entry.id)} today={habitDay} onOpen={onOpenCard} onModify={onModifyCard} onActions={onActionsCard} onSplit={onSplitCard} onSelect={onSelectCard}/>}
async function sortListsBySize(){await changeSettings({...settings,listSortMode:settings.listSortMode==='most'?'manual':'most'})}
function startSort(notes:Entry[],parentId?:string){const pending=notes.filter(n=>!(parentId==="inbox"||!parentId&&n.listId==="inbox")||!finishedIn(n,"inbox"));if(!pending.length){toast("No unfinished notes to sort");return}setSortParent(parentId);setSortReview(pending)}
async function applySorting(notes:Entry[]){const removals=new Map<string,string>();for(const item of notes){if(item.listId!=="__iopea_deleted__")continue;const n=entries.find(n=>n.id===item.id)!;const choice=await confirmRemoval(n,sortParent);if(!choice)throw Error("Deletion canceled. Your choices are still here.");if(choice!=="*")removals.set(n.id,choice)}mutationEpoch.current++;try{const result=await request('sort-review',{items:notes.map(n=>({id:n.id,version:n.version,listId:n.listId,alsoIn:n.alsoIn,completed:n.completed,removeFrom:removals.get(n.id)})),silent:true});const changed=new Map<string,Entry>(result.entries.map((n:Entry)=>[n.id,n]));setEntries(old=>old.map(n=>changed.get(n.id)||n));setSettings(old=>({...old,filingCounts:result.filingCounts,recentFilings:result.recentFilings}));toast.success(`${result.changed} ${result.changed===1?'note':'notes'} organized`)}finally{mutationEpoch.current++}}
async function clearFolder(list:List,notes:Entry[]){await request('clear-scope',{scope:'tree:'+list.id,items:notes.map(n=>({id:n.id,version:n.version})),confirm:true});await refresh();toast.success('Contents moved to Recently deleted')}
async function deleteFolder(list:List,notes:Entry[],listIds:string[]){await request('delete-folder',{id:list.id,listIds,items:notes.map(n=>({id:n.id,version:n.version})),confirm:true});await refresh();navigate('lists');toast.success('Folder moved to Recently deleted')}
async function restoreFolder(id:string){try{await request('restore-folder',{id});await refresh();toast.success('Folder restored')}catch(e){toast.error((e as Error).message)}}

async function removeList(list:List){await request('remove-list',{id:list.id,confirm:true});await refresh();navigate('lists');toast.success('List removed; its notes are in Inbox')}
function selectionActions(){return <><button className="secondary" disabled={!selectedHere.length||busy} onClick={()=>void handleSelectedText("copy")}>Copy text</button><button className="secondary" disabled={!selectedHere.length||busy} onClick={()=>void handleSelectedText("combine")}>Combine into new note</button>{view==="trash"?<button className="secondary" disabled={!selected.size||busy} onClick={()=>{void batch("restore").catch(()=>{})}}>Restore selected</button>:<><select className="field" aria-label="Move selected entries to" value={listOptions.some(l=>l.value===batchList)?batchList:"inbox"} onChange={e=>setBatchList(e.target.value)}>{listOptions.map(l=><option key={l.value} value={l.value}>{l.label}</option>)}</select><button className="secondary" disabled={!selected.size||busy} onClick={()=>{void batch("move").catch(()=>{})}}>Move</button><button className="secondary" disabled={!selected.size||busy} onClick={()=>{setNewBatchName('');setNewBatchList(true)}}>Move to new list</button><button className="secondary" disabled={!selected.size||busy} onClick={()=>startSort(entries.filter(n=>selected.has(n.id)))}>Suggest lists</button><button className="secondary" disabled={!selectedHere.length||busy} onClick={()=>void batch("complete",entries.filter(n=>selectedHere.includes(n.id)&&!n.deletedAt)).catch(()=>{})}>Mark selected completed</button><button className="textbutton danger" disabled={!selected.size||busy} onClick={()=>{void batch("delete").catch(()=>{})}}><Trash2 size={15}/>Delete selected</button></>}</>}
function sideList(l:List){return <div className="sidebar-list" data-reorder-list={l.id} data-parent={l.parentId||""} key={l.id}><ReorderButton id={l.id} onMove={reorderList} className={`navitem ${view===l.id?'active':''}`} onClick={()=>navigate(l.id)} onDragOver={e=>e.preventDefault()} onDrop={e=>{e.preventDefault();const note=entries.find(n=>n.id===e.dataTransfer.getData('text/commonplace'));if(note)modify(note,moveToList(note,l))}}><Icon name={l.icon} style={{color:l.color}}/>{l.name}<span>{listCounts[l.id]||null}</span></ReorderButton></div>}
const hiddenIds=new Set(settings.hiddenLists);
const visibleLists=orderedLists.filter(l=>!hiddenIds.has(l.id));
const hiddenLists=orderedLists.filter(l=>hiddenIds.has(l.id));
function toggleHidden(id:string){
 const next=new Set(hiddenIds);
 if(next.has(id))next.delete(id);else next.add(id);
 void changeSettings({...settings,hiddenLists:[...next]});
}
function listPreview(l:List){const nested=visibleLists.filter(child=>child.parentId===l.id);return <article className="list-preview" data-reorder-list={l.id} data-parent={l.parentId||""} style={{'--list-color':l.color} as React.CSSProperties} key={l.id}><ReorderButton id={l.id} onMove={reorderList} onClick={()=>navigate(l.id)}><Icon name={l.icon}/><h2>{l.name}</h2><span>{totalListCounts[l.id]||0} {(totalListCounts[l.id]||0)===1?'note':'notes'}{nested.length?` · ${nested.length} subfolders`:""}</span>{active.filter(n=>n.listId===l.id||n.alsoIn?.includes(l.id)).slice(0,2).map(n=><p key={n.id}>{n.title}</p>)}</ReorderButton></article>}
const children=currentList?visibleLists.filter(l=>l.parentId===currentList.id):[];
function sidebarTree(parentId?:string,depth=0):React.ReactNode{return depth>50?null:visibleLists.filter(l=>(l.parentId||undefined)===parentId&&l.id!=='inbox').map(l=><div key={l.id} className="sidebar-tree-node">{sideList(l)}{visibleLists.some(c=>c.parentId===l.id)&&<details className="sidebar-children"><summary>Subfolders</summary>{sidebarTree(l.id,depth+1)}</details>}</div>)}

return <><Sidebar className="app-sidebar"><SidebarHeader><button className="brand" onClick={()=>navigate("all")} aria-label="iopea home"><img src="/favicon.svg" alt="" className="brand-icon"/><span>iopea<small>A constellation of thoughts</small></span></button>
<nav className="desktop-navigation" aria-label="Notebook">
  <button className="navitem" aria-current={view==="all"?"page":undefined} onClick={()=>navigate("all")}><House/>Home</button>
  <button className="navitem" aria-current={view==="lists"?"page":undefined} onClick={()=>navigate("lists")}><Folder/>All lists</button>
<button className="navitem" aria-current={view==="daily-habits"?"page":undefined} onClick={()=>navigate("daily-habits",true)}><CheckCheck/>Daily</button>
<button className="navitem" aria-current={view==="focus"?"page":undefined} onClick={()=>navigate("focus")}><Waypoints/>Focus</button>
</nav>
</SidebarHeader><SidebarContent><div className="navlabel">YOUR LISTS<button className="small-icon" aria-label="Create a list" onClick={()=>createList()}><Plus size={16}/></button></div><div className="navsection">{sidebarTree()}</div>
{hiddenLists.length>0&&<details className="hidden-lists"><summary>Hidden lists ({hiddenLists.length})</summary>
{hiddenLists.map(l=><div key={l.id}><button onClick={()=>navigate(l.id)}>{listPath(l,lists)}</button><button aria-label={"Show "+l.name} onClick={()=>toggleHidden(l.id)}>Show</button></div>)}
</details>}</SidebarContent><SidebarFooter><button className="navitem" onClick={()=>{setOpenMobile(false);setSettingsOpen(true)}}><Settings2/>Settings</button></SidebarFooter></Sidebar><main className={`workspace view-${view} ${view==='short-term'&&shortColumns?'short-columns':''}`} onTouchStart={startTabGesture}><header className="topbar"><SidebarTrigger aria-label="Toggle lists sidebar"/>{historySize>0&&<button className="iconbutton back-button" aria-label="Previous page" onClick={goBack}><ChevronLeft size={20}/></button>}<div className="sync-label" role="status">{sync==="saved"?<HardDrive size={16}/>:sync==="offline"?<CircleAlert size={16}/>:<LoaderCircle size={16} className="spin"/>}<span>{sync==="saved"?"Saved on this device":sync==="offline"?"Storage needs attention":sync==="saving"?"Saving…":"Opening storage…"}</span></div><button className="iconbutton search-launch" aria-label="Search notes" aria-keyshortcuts="Meta+k Control+k" onClick={()=>setSearchOpen(true)}><Search size={20}/></button><button className="iconbutton calendar-access" aria-label="Open calendar" aria-pressed={view==='calendar'} onClick={()=>navigate("calendar")}><CalendarDays size={21}/></button></header><div key={view} className={`main-inner page-enter-${navigationDirection}`}>{view==="all"&&<HomeWriting widgets={<DayBoard lists={lists} entries={active} save={saveEntry} open={onOpenCard} calendar={()=>navigate("calendar")}/>} quotes={settings.quotes} markers={settings.markers} lists={rankedLists} defaultListId={currentList?.id||"inbox"} autoSort={settings.autoSort} blocked={loading||!!loadError} save={saveEntry}/>}<div className="pageheading"><div><h1>{heading}<span className="heading-dot">.</span></h1>{view==="all"&&<small className="home-count">{active.length} active {active.length===1?"note":"notes"} · {entries.filter(n=>n.createdAt&&localDate(new Date(n.createdAt))===today).length} written today</small>}</div>{(view==="all"||view==="calendar")&&<div className="workspace-tools"><button className="secondary" onClick={()=>setToolsOpen(true)}><MoreHorizontal size={16}/>Tools</button></div>}{view==="lists"&&<button className="compact-control" onClick={()=>createList()}>+ New list</button>}{currentList&&view!=='short-term'&&<button className="compact-control" onClick={()=>createList(currentList.id)}>+ Subfolder</button>}{currentList&&!query&&<>{view!=='short-term'&&<details className="folder-menu"><summary className="compact-control" aria-label="Folder actions">…</summary><div>{currentList.id!=="inbox"&&<button className="textbutton" onClick={event=>{event.currentTarget.closest("details")?.removeAttribute("open");toggleHidden(currentList.id)}}>{hiddenIds.has(currentList.id)?"Show list":"Hide list"}</button>}<button className="textbutton" onClick={()=>downloadList(currentList)}><Download size={16}/>Download list as text</button><button className="secondary" disabled={!active.some(n=>(n.listId===currentList.id||n.alsoIn?.includes(currentList.id))&&(currentList.id!=="inbox"||!finishedIn(n,"inbox")))} onClick={()=>startSort(active.filter(n=>(n.listId===currentList.id||n.alsoIn?.includes(currentList.id))),currentList.id)}>Sort this folder</button><button className="secondary" onClick={()=>navigate("lists")}>Lists</button><button className="secondary" onClick={()=>setToolsOpen(true)}>Tools</button></div></details>}</>}{view==='short-term'&&!query&&<div className="short-heading-actions"><DropdownMenu><DropdownMenuTrigger asChild><button type="button" className="iconbutton" aria-label="Short-term list actions"><MoreHorizontal size={20}/></button></DropdownMenuTrigger><DropdownMenuContent align="end">{currentList&&<><DropdownMenuItem onSelect={()=>createList(currentList.id)}>New subfolder</DropdownMenuItem>{currentList.id!=="inbox"&&<DropdownMenuItem onSelect={()=>toggleHidden(currentList.id)}>{hiddenIds.has(currentList.id)?"Show list":"Hide list"}</DropdownMenuItem>}<DropdownMenuItem onSelect={()=>void downloadList(currentList)}>Download list as text</DropdownMenuItem><DropdownMenuItem onSelect={()=>startSort(active.filter(n=>memberships(n).includes(currentList.id)),currentList.id)}>Sort into lists</DropdownMenuItem></>}<DropdownMenuItem onSelect={()=>setToolsOpen(true)}>Tools</DropdownMenuItem></DropdownMenuContent></DropdownMenu></div>}</div>
{loadError&&<div className="error-banner" role="alert"><span>{loadError}</span><button onClick={()=>refresh()}>Try again</button></div>}
{recovered&&<div className="draft-banner"><span>You have an unfinished note.</span><button onClick={()=>{setEditor(recovered);setBaseline("");setRecovered(null)}}>Resume writing</button><button onClick={()=>{setRecovered(null);storeDraft("commonplace-editor",null)}} aria-label="Dismiss recovered draft"><X size={16}/></button></div>}
{currentList&&<div className="linked-lists">{linkedLists.length>0&&<span><Link2 size={15}/>Related lists</span>}{linkedLists.map(l=><button className="secondary" key={l.id} onClick={()=>navigate(l.id)}>{l.name}<ChevronRight size={15}/></button>)}{!builtinLists.some(l=>l.id===view)&&<button className="textbutton" onClick={()=>{setEditingList(currentList);setAddListOpen(true)}}><Settings2 size={16}/>Edit list & links</button>}</div>}
{currentList&&!query&&<section className="folder-workspace"><div className="folder-toolbar">{currentList.parentId&&<button className="textbutton" onClick={()=>navigate(currentList.parentId!)}><ChevronLeft size={15}/>{lists.find(l=>l.id===currentList.parentId)?.name}</button>}</div>{children.length>0&&<><div className="subfolder-heading"><h2><button className="folder-fold" aria-expanded={!settings.collapsedFolders?.includes(view)} onClick={()=>{const folded=new Set(settings.collapsedFolders);if(folded.has(view))folded.delete(view);else folded.add(view);void changeSettings({...settings,collapsedFolders:[...folded]})}}><ChevronRight size={16}/>Subfolders ({children.length})</button></h2><button className="textbutton" onClick={sortListsBySize}>{settings.listSortMode==='most'?'My manual order':'Most written in'}</button></div>{!settings.collapsedFolders?.includes(view)&&<><div className="list-overview subfolder-overview" data-columns={settings.listColumns} style={settings.listColumns?{gridTemplateColumns:'repeat('+settings.listColumns+',minmax(0,1fr))'}:undefined}>{children.map(listPreview)}</div><p className="footnote">Notes below are saved directly in {currentList.name}. Sort them into a subfolder whenever you’re ready.</p></>}</>}</section>}
{view==='trash'&&storedLists.some(l=>l.deletedAt)&&<section className="deleted-folders"><h2>Deleted folders</h2>{storedLists.filter(l=>l.deletedAt&&!storedLists.find(p=>p.id===l.parentId)?.deletedAt).map(l=><div key={l.id}><span>{listPath(l,storedLists)}</span><button className="secondary" onClick={()=>restoreFolder(l.id)}>Restore folder</button></div>)}</section>}
{(view==="all"||view==="inbox")&&inboxEntries.length>0&&<button className="organize-pill" onClick={()=>startSort(inboxEntries)}><Inbox size={16}/>{inboxEntries.length} to organize</button>}
{!["all","focus","calendar","trash","lists","notes","daily-habits","daily-agenda"].includes(view)&&!query&&<QuickCapture quotes={settings.quotes} markers={settings.markers} lists={rankedLists} defaultListId={currentList?.id||"inbox"} autoSort={settings.autoSort} blocked={loading||!!loadError} save={saveEntry}/>}{view==='diary'&&!query&&<DiaryArchive entries={displayed} renderEntry={row}/>}

{view==='short-term'&&!query&&<div className={`short-term-controls ${shortColumns?'board-open':''}`}>{shortColumns?<strong>By urgency</strong>:<><label className="short-urgency-filter"><span className="sr-only">Filter by urgency</span><select className="compact-control" value={shortUrgency} onChange={event=>setShortUrgency(event.target.value)}>{[['all','All urgencies'],['high','High urgency'],['normal','Medium urgency'],['low','Low urgency'],['unsorted','Sort new']].map(([value,label])=><option key={value} value={value}>{label}</option>)}</select></label></>}<button type="button" className="compact-control" aria-expanded={shortColumns} onClick={()=>{setShortUrgency('all');setShortColumns(!shortColumns)}}>{shortColumns?<><X size={15}/> Close board</>:<><Layers size={15}/> Three columns</>}</button></div>}
{matchingLists.length>0&&<section className="search-list-results" aria-label="Matching lists"><h2>Lists</h2>{matchingLists.map(l=><button key={l.id} onClick={()=>navigate(l.id)}><i style={{background:l.color}}/><span>{listPath(l,lists)}</span><small>{listCounts[l.id]||0} notes</small><ChevronRight size={16}/></button>)}</section>}{view!=="all"&&view!=="focus"&&view!=="calendar"&&!currentList&&<div className="workspace-tools">{view!=="lists"&&<button className="secondary" onClick={()=>navigate("lists")}><Folder size={16}/>Lists</button>}<button className="secondary" onClick={()=>setToolsOpen(true)}><MoreHorizontal size={16}/>Tools</button></div>}
{selecting&&<div className="batch-toolbar"><button className="iconbutton" aria-label="Finish selecting" onClick={()=>{setSelecting(false);setSelected(new Set())}}><X size={17}/></button><label><Checkbox aria-label="Select all matching entries" checked={selectableIds.length>0&&selectableIds.every(id=>selected.has(id))} onCheckedChange={v=>setSelected(v?new Set(selectableIds):new Set())}/>Select all · {selectedHere.length} selected</label>{settings.studioStyle?<details className="selection-menu"><summary aria-label="Selected note actions"><MoreHorizontal size={20}/></summary><div>{selectionActions()}</div></details>:selectionActions()}</div>}
{view==="lists"?<section><div className="columns-control" role="group" aria-label="List columns"><span>Columns</span><button aria-pressed={!settings.listColumns} onClick={()=>void changeSettings({...settings,listColumns:undefined})}>Auto</button>{[2,3,4].map(count=><button key={count} aria-pressed={settings.listColumns===count} onClick={()=>void changeSettings({...settings,listColumns:count})}>{count}</button>)}</div><div className="list-overview" data-columns={settings.listColumns} style={settings.listColumns?{gridTemplateColumns:'repeat('+settings.listColumns+',minmax(0,1fr))'}:undefined}>{visibleLists.filter(l=>!l.parentId).map(listPreview)}</div></section>:view==="daily-agenda"?<DailyAgenda entries={entries} save={saveEntry} onOpen={openEditor} today={today}/>:view==="focus"?<><DayBoard lists={lists} focus entries={active} save={saveEntry} open={onOpenCard} calendar={()=>navigate("calendar")}/><details className="day-check"><summary>Word statistics</summary><WordStats entries={active} find={openConcept}/></details></>:view==="calendar"?<DayCalendar save={saveEntry} state={cal} change={setCal} addNote={(day,id)=>{setCal({...cal,mode:'journal'});openEditor({...freshEntry(id),entryDate:day})}} onVisibleEntries={setCalendarEntryIds} onOpenNote={onOpenCard} entries={entries} lists={calendarLists} weekStart={settings.weekStart} today={today} renderEntry={row} onImport={()=>setCalendarImport(true)}/>:<>{currentList?.kind==="book"&&!query&&<details className="book-index"><summary>Book index · {visible.length}</summary>{visible.map(n=><button key={n.id} onClick={()=>openEditor(n)}><span className="book-index-title"><strong>{n.title}</strong><small>{n.creator||"Unknown author"}</small></span><BookDates entry={n}/></button>)}</details>}{currentList?.kind==='album'&&!query&&<RatedAlbums entries={active.filter(n=>view==='albums'?lists.find(l=>l.id===n.listId)?.kind==='album':n.listId===view)} onOpen={openEditor}/>} {view==='daily-habits'&&<><DailyDatePicker day={dailyDay} today={today} onChange={setDailyDay}/><div className="segmented daily-view">{[['both','Both'],['habits','Habits'],['agenda','Agenda']].map(([id,label])=><button key={id} aria-pressed={dailyMode===id} onClick={()=>setDailyMode(id)}>{label}</button>)}</div>{dailyMode!=='habits'&&<DailyAgenda entries={entries} save={saveEntry} onOpen={openEditor} today={today} selectedDay={dailyDay} onDayChange={setDailyDay}/>}</>}{(view!=='daily-habits'||dailyMode!=='agenda')&&<><div className={view==="daily-habits"?"sectionheading recentheading habit-controls":"sectionheading recentheading"}><div className="note-heading"><h2 onClick={view==="daily-habits"?()=>setFilter("all"):undefined}>{query?`Results for “${query}”`:view==="all"?(homeScope==='list:inbox'?"Inbox":homeScope==='all'?"Your notes":homeScope.startsWith('folder:')?homeScope.slice(7):lists.find(l=>l.id===homeScope.slice(5))?.name||"Your notes"):currentList?.kind==="task"&&view!=="daily-habits"?[filter!=="completed"&&visible.filter(n=>!doneHere(n)).length+" open",filter!=="open"&&visible.filter(doneHere).length+" done"].filter(Boolean).join(" · "):`${(view==="daily-habits"?active.filter(n=>n.listId===view&&!n.habitHidden).length:visible.length)} ${view==="daily-habits"?"habit":currentList?.kind==="book"?"book":currentList?.kind==="album"?"album":currentList?.kind==="task"?"to-do":"note"}${visible.length===1?"":"s"}`}</h2>{view!=="trash"&&<Tabs value={filter} onValueChange={setFilter}><TabsList>{view!=="daily-habits"&&view!=="all"&&<TabsTrigger value="all">All</TabsTrigger>}{view!=="daily-habits"&&<TabsTrigger value="pinned">Pinned</TabsTrigger>}{currentList?.kind==="task"&&<><TabsTrigger value="open">Open</TabsTrigger></>}</TabsList></Tabs>}{bookView&&<label className="book-filter"><span className="sr-only">Book status</span><select className="compact-control" value={bookFilter} onChange={e=>setBookFilter(e.target.value)}>{[["all","All books"],["read","Read"],["reading","Open books"],["want","Want to read"],["inventory","My inventory"],["wish","Want to get"]].map(([id,label])=><option key={id} value={id}>{label}</option>)}</select></label>}</div><div className="note-view-controls">{view==="all"&&!query&&<div className="scope-picker"><button className="compact-control" aria-pressed={homeScope==="list:inbox"} onClick={()=>{setHomeScope("list:inbox");setFilter("all");setScopeOpen(false)}}>Inbox</button><button className="compact-control" aria-pressed={homeScope==="all"} onClick={()=>{setHomeScope("all");setScopeOpen(!scopeOpen);setFilter("all")}}>All ▾</button>{scopeOpen&&<div className="scope-choices">{orderedLists.map(l=><button className="compact-control" key={l.id} onClick={()=>{setHomeScope("list:"+l.id);setFilter("all");setScopeOpen(false)}}>{listPath(l,lists)}</button>)}</div>}</div>}{<SortPicker label="Sort notes" value={sort} onChange={value=>{setSort(value);if(currentList)void changeSettings({...settings,folderSort:{...settings.folderSort,[view]:value}})}} options={[...(currentList?.id==="short-term"||view==="all"&&homeScope==="list:short-term"?[{value:"taskPriority",label:"Urgency · red, yellow, green"}]:[]),{value:"newest",label:"Newest first"},{value:"oldest",label:"Oldest first"},{value:"title",label:"Title A–Z"},{value:"due",label:"Due date"},{value:"rating",label:"Highest rated"},...[["entryDate","Entry date"],["createdAt","Written"],["updatedAt","Last edited"],["dueDate","Due date"],...(["book","diary","dream"].includes(layout)?[["startedDate","Started reading"],["finishedDate","Finished reading"]]:[])].flatMap(([key,label])=>[{value:key+".desc",label:label+" · newest first"},{value:key+".asc",label:label+" · oldest first"}])]}/>}{view==="daily-habits"&&<button className="compact-control" aria-label="Customize habits" onClick={()=>setHabitsOpen(true)}><Settings2 size={15}/></button>}</div></div>{loading?<div className="loading-notes"><Skeleton className="h-20 w-full"/><Skeleton className="h-20 w-full"/></div>:visible.length?<div className={`entries-layout entries-${layout}`}>{bookView?[...bookYears.keys()].sort((a,b)=>a&&b?b.localeCompare(a):Number(!a)-Number(!b)).map(year=><section className="task-date-group" key={year}><h3>{year||"No start date"}</h3>{bookYears.get(year)!.map(row)}</section>):view==='short-term'&&shortColumns?<ShortTermBoard entries={displayed} renderEntry={row}/>:displayed.map(row)}</div>:!loadError&&<Empty className="empty-state"><Feather size={30}/><EmptyTitle>{query?"No matching notes.":view==="trash"?"Nothing in Recently deleted.":filter!=="all"?"No notes in this view yet.":"Make room for your first thought."}</EmptyTitle><EmptyDescription>{query?"Try another word, or clear your search.":view==="trash"?"Deleted notes can be restored here.":"You don’t have to know where it belongs yet."}</EmptyDescription>{!query&&view!=="all"&&view!=="trash"&&<button className="textbutton" onClick={()=>openEditor()}>Write a note</button>}</Empty>}{wantedBooks.length>0&&<details className="note-archive" open={bookFilter==="want"}><summary>Want to read ({wantedBooks.length})</summary>{wantedBooks.map(row)}</details>}{completedRows.length>0&&<details className="note-archive"><summary>{view==="daily-habits"?"Completed that day":"Completed"} ({completedRows.length})</summary>{completedRows.map(row)}</details>}{view==='daily-habits'&&dailyMode!=='agenda'&&<HabitHistory entries={entries} day={dailyDay} onDayChange={setDailyDay}/>}{deletedRows.length>0&&<details className="note-archive"><summary>Deleted ({deletedRows.length})</summary>{deletedRows.map(n=>n.deletedAt?row(n):<div key={n.id}>{n.title} <button className="secondary" onClick={()=>modify(n,{alsoIn:[...n.alsoIn||[],archiveScope!],removedFrom:Object.fromEntries(Object.entries(n.removedFrom||{}).filter(([id])=>id!==archiveScope))})}>Restore to this folder</button></div>)}</details>}</>}</>}
</div></main><nav className="phone-navigation" onTouchStart={startTabGesture} aria-label="Phone navigation" data-current-tab={inLists?'lists':view==='all'?'inbox':view==='daily-habits'&&dailyTab.current?'daily':view==='focus'?'focus':undefined}><button aria-current={inLists?'page':undefined} onClick={()=>switchTab("lists")}><Folder size={20}/><span>Lists</span></button><button aria-current={view==='all'?'page':undefined} onClick={()=>switchTab('all')}><Inbox size={20}/><span>Inbox</span></button><button onClick={()=>switchTab('daily-habits')} aria-current={view==='daily-habits'&&dailyTab.current?'page':undefined}><CheckCheck size={20}/><span>Daily</span></button><button aria-current={view==='focus'?'page':undefined} onClick={()=>switchTab('focus')}><Waypoints size={20}/><span>Focus</span></button></nav>
{searchOpen&&<SearchOverlay entries={entries} lists={lists} open={!editor} initial={searchInitial} all={text=>{setSearchInitial("");setSearchOpen(false);navigate("notes");setQuery(text)}} close={()=>{setSearchOpen(false);setSearchInitial("")}} edit={onOpenCard} navigate={navigate}/>}
{editor&&<NoteEditor markers={settings.markers} onSplit={n=>{setEditor(null);setSplitEntry(n)}} initialDetails={editorDetails} key={editor.id} entry={editor} lists={rankedLists} save={saveEntry} weekStart={settings.weekStart} onClose={()=>{setEditor(null);setRecovered(null)}}/>}
{folderOptions&&<FolderOptions list={folderOptions} lists={lists} entries={entries} onClose={()=>setFolderOptions(null)} onClear={notes=>clearFolder(folderOptions,notes)} onDelete={(notes,ids)=>deleteFolder(folderOptions,notes,ids)}/>}
{addListOpen&&<ListDesigner theme={settings.theme} colors={cleanColors} initialFolder={listFolder} onDelete={removeList} lists={lists} editing={editingList} onClose={()=>{setAddListOpen(false);setEditingList(undefined)}} onSave={saveList}/>}
<SettingsSheet open={settingsOpen} onOpenChange={setSettingsOpen} sections={[{id:'quotes',title:'Writing quotes',description:'One quote per line.',group:'Personalize',content:<textarea className="field" aria-label="Writing quotes" defaultValue={(settings.quotes||[firstQuote]).join("\n")} onBlur={e=>{const quotes=e.target.value.split("\n").map(q=>q.trim()).filter(Boolean);if(JSON.stringify(quotes)!==JSON.stringify(settings.quotes||[firstQuote]))void changeSettings({...settings,quotes})}}/>},{id:'markers',title:'Text markers',description:'File new notes by a word or phrase.',group:'Personalize',content:<MarkerSettings rules={settings.markers??defaultMarkers} lists={lists} save={markers=>void changeSettings({...settings,markers})}/>},{id:'appearance',title:'Appearance',description:'Background, writing font and text size.',group:'Personalize',content:(<div className="settings-section"><h3>Appearance</h3><label>Design template<Choice label="Design template" value={settings.clean38?"clean38":settings.clearStyle?"clear":settings.studioStyle?"studio":settings.cleanStyle?"clean":"classic"} options={[{value:"clean38",label:"Clean 3.8"},{value:"classic",label:"Classic"},{value:"clean",label:"Clean · iOS"},{value:"studio",label:"Studio · vivid iOS"},{value:"clear",label:"Clear · iPhone"}]} onChange={v=>changeSettings({...settings,clean38:v==="clean38",clearStyle:v==="clear",studioStyle:v==="studio",cleanStyle:v==="clean"})}/></label><label><input type="checkbox" checked={!!settings.smartOrder} onChange={e=>changeSettings({...settings,smartOrder:e.target.checked})}/> Rank list choices by usage</label>{settings.clean38?<Appearance settings={settings} save={changeSettings}/>:(<label>Colorway<Choice label="Colorway" value={settings.theme} onChange={theme=>changeSettings({...settings,theme})} options={[["tillman-dark","Tillmann · violet"],["tillman-ocean","Tillmann · ocean"],["tillman-sunset","Tillmann · sunset"],["tillman-forest","Tillmann · forest"],["tillman","Tillmann · light"],["paper","Paper"],["mist","Mist"],["sand","Sand"],["night","Night"]].map(([value,label])=>({value,label}))}/></label>)}<div className="setting-toggle"><span>Fill cards with their list color</span><Switch aria-label="Fill cards with their list color" checked={settings.listCardFill!==false} onCheckedChange={listCardFill=>changeSettings({...settings,listCardFill})}/></div><div className="editor-fields"><label>Writing font<Choice label="Writing font" value={settings.font} onChange={font=>changeSettings({...settings,font})} options={[{value:"system",label:"System"},{value:"serif",label:"Serif"},{value:"rounded",label:"Rounded"},{value:"mono",label:"Monospace"},{value:"humanist",label:"Avenir Next"},{value:"classic-serif",label:"Palatino"},{value:"modern-serif",label:"Baskerville"},{value:"grotesk",label:"Helvetica Neue"}]}/></label><label>Text size<Choice label="Text size" value={settings.textSize} onChange={textSize=>changeSettings({...settings,textSize})} options={[{value:"16",label:"Standard"},{value:"18",label:"Comfortable"},{value:"20",label:"Large"}]}/></label></div><div className="font-preview" aria-label="Writing font preview"><strong>A thought worth keeping.</strong><p>To be like the rock that the waves keep crashing over.</p></div></div>)},{id:'lists',title:'List colors & order',description:'Choose colors and arrange your lists.',group:'Personalize',content:(<div className="settings-section"><h3>List colors & order</h3><p>Drag the grip to reorder. Tap a swatch to choose a suggested or custom color.</p><button className="secondary" onClick={sortListsBySize}>{settings.listSortMode==='most'?'Return to my manual order':'Most written in'}</button><div className="list-settings">{orderedLists.map(l=><div className="list-setting-row" data-reorder-list={l.id} key={l.id}><details className="list-color-details"><summary><i style={{background:l.color}} aria-hidden="true"/><span>{listPath(l,lists)}</span></summary><ListColorPicker theme={settings.theme} colors={cleanColors} color={l.color} label={`Custom color for ${l.name}`} onChange={color=>void changeSettings({...settings,listColors:{...settings.listColors,[l.id]:color}})}/></details>{l.id!=='inbox'&&<button className="iconbutton" aria-label={`Delete ${listPath(l,lists)}`} onClick={()=>{setSettingsOpen(false);setFolderOptions(l)}}><Trash2 size={16}/></button>}{settings.listSortMode!=="most"&&<ListDragHandle id={l.id} name={l.name} onMove={reorderList}/>}</div>)}</div></div>)},{id:'reading',title:'Reading & organization',description:'Note spacing, previews, week start and scan language.',group:'Personalize',content:(<div className="settings-section"><h3>Reading & organization</h3><label>Note spacing<Choice label="Note spacing" value={settings.density} onChange={density=>changeSettings({...settings,density})} options={[{value:"comfortable",label:"Comfortable"},{value:"compact",label:"Compact"}]}/></label><div className="setting-toggle"><span>Show note previews</span><Switch aria-label="Show note previews" checked={settings.previews} onCheckedChange={previews=>changeSettings({...settings,previews})}/></div><div className="setting-toggle"><span>Show short-term to-do urgency</span><Switch aria-label="Show short-term to-do urgency" checked={settings.showTaskPriority!==false} onCheckedChange={showTaskPriority=>changeSettings({...settings,showTaskPriority})}/></div><label>Week begins on<Choice label="Week begins on" value={settings.weekStart} onChange={weekStart=>changeSettings({...settings,weekStart})} options={[{value:"monday",label:"Monday"},{value:"sunday",label:"Sunday"}]}/></label><label>Diary scan language<Choice label="Diary scan language" value={settings.scanLanguage} onChange={scanLanguage=>changeSettings({...settings,scanLanguage})} options={[{value:"eng",label:"English"},{value:"deu",label:"German"},{value:"eng+deu",label:"English & German"}]}/></label></div>)},{id:'suggestions',title:'List suggestions',description:'Optional keyword suggestions for new thoughts.',group:'Personalize',content:(<div className="settings-section setting-toggle"><div><h3>Suggest a list</h3><p>Use simple keywords when you capture a thought. You can always choose another list.</p></div><Switch aria-label="Suggest a list" checked={settings.autoSort} onCheckedChange={autoSort=>changeSettings({...settings,autoSort})}/></div>)},{id:'backup',title:'Import & backup',description:'Bring in notes or save a separate copy.',group:'Your data',content:(<div className="settings-section"><h3>Your notes, yours to keep</h3><div className="data-buttons"><button className="secondary" onClick={()=>{setSettingsOpen(false);setImportOpen(true)}}><Upload size={16}/>Bulk import</button><button className="secondary" onClick={exportData} disabled={loading||!!loadError}><Download size={16}/>Export backup</button><button className="secondary" onClick={()=>{setSettingsOpen(false);setEmailOpen(true)}}><Mail size={16}/>Email my notes</button></div><p>Import pasted text, .txt, .md, JSON backups, or ZIPs containing backups. Original dates are kept when available.</p></div>)},{id:'storage',title:'Storage & deletion',description:'Storage estimates and tucked-away deletion controls.',group:'Your data',content:(<StorageUsage/>)},{id:'offline',title:'Offline & updates',description:'Offline readiness, app updates and recovery copies.',group:'Your data',content:(<DeviceStorage/>)},{id:'scan',title:'Diary scanner',description:'Scan pages privately on this device.',group:'Tools & help',content:(<div className="settings-section"><h3>Private tools</h3><div className="data-buttons"><button className="secondary" onClick={()=>{setSettingsOpen(false);setScannerOpen(true)}}><Camera size={16}/>Scan a diary</button></div><p>Scans are processed on this device. English and German recognition files are included in the offline installation.</p></div>)},{id:'search',title:'Search guide',description:'Shortcuts for finding notes, books and deleted entries.',group:'Tools & help',content:(<div className="settings-section"><h3>Search dictionary</h3><p>Type words to search across every note, or combine these shortcuts with your search. Use quotes for a literal word.</p><dl className="search-dictionary">{searchDictionary.map(([term,description])=><div key={term}><dt>{term}</dt><dd>{description}</dd></div>)}</dl></div>)},{id:'iphone',title:'On your iPhone',description:'Home Screen installation and keeping your data safe.',group:'Tools & help',content:(<div className="settings-section"><h3>On your iPhone</h3><img className="install-icon-preview" src="/iopea-touch-icon-v3.png" alt="iopea Cassiopeia app icon"/><p>The Home Screen icon uses this constellation. If your shortcut still shows an I, export a backup, then add the updated app from Safari. iOS may keep an existing shortcut’s old image.</p><p>Install from Safari using Share → Add to Home Screen. Open the installed app before importing your backup, so entries go into its own storage.</p><p>Wait for “Ready offline” in device storage before going offline. Each device keeps its own notes; use backups to transfer them. Email and cloud sharing are optional and use your chosen service.</p></div>)}]}/>
<EmailBackup open={emailOpen} onOpenChange={setEmailOpen}/>
<Dialog open={!!filingNote} onOpenChange={open=>{if(!open&&!busy)setFilingNote(null)}}>
 {inboxFiling?<DialogContent className="inbox-search" showCloseButton={false}>
   <DialogTitle className="sr-only">Find a list</DialogTitle>
   <DialogDescription className="sr-only">Choose a destination to file immediately.</DialogDescription>
   <label className="list-search"><Search size={18}/><input type="search" placeholder="Find a list" aria-label="Find a list" value={listSearch} onChange={event=>setListSearch(event.target.value)}/></label>
   {<div className="filing-matches" key={listSearch}>
    {rankedLists.filter(l=>l.id!=="inbox"&&listPath(l,lists).toLowerCase().includes(listSearch.trim().toLowerCase())).map(l=>
     <button key={l.id} disabled={busy} style={{"--topic-color":l.color} as React.CSSProperties}
      onClick={()=>saveFiling([l.id,...filingIds.filter(id=>id!=="inbox"&&id!==l.id)])}>
      {listPath(l,lists)}
     </button>)}
   </div>}
  </DialogContent>:
 <DialogContent className="app-dialog note-filing-dialog">
  <DialogTitle>Sort into lists</DialogTitle>
  <DialogDescription>Tap a list to add or remove this note. Keep at least one list selected.</DialogDescription>
  {filingNote&&<>
   <label className="list-search"><Search size={18}/><input type="search" placeholder="Find a list" aria-label="Find a list" value={listSearch} onChange={event=>setListSearch(event.target.value)}/></label>
   <TopicGrid lists={rankedLists.filter(l=>listPath(l,lists).toLowerCase().includes(listSearch.trim().toLowerCase()))} value={filingIds} onChange={id=>setFilingIds(ids=>ids.includes(id)?ids.filter(member=>member!==id):[...ids.filter(member=>member!=="inbox"),id])}/>
   <button className="primary" disabled={!filingIds.length||busy} onClick={()=>saveFiling(filingIds)}>Save lists</button>
  </>}
 </DialogContent>}
</Dialog>
<Dialog open={!!deleteChoice} onOpenChange={open=>{if(!open)finishChoice(null)}}><DialogContent className="app-dialog"><DialogTitle>Remove this note?</DialogTitle><DialogDescription>{deleteChoice?.note.title} is filed in several lists.</DialogDescription>{deleteChoice&&<><label>Remove from one list<select className="field" value={deleteChoice.scope} onChange={e=>setDeleteChoice({...deleteChoice,scope:e.target.value})}>{memberships(deleteChoice.note).map(id=><option key={id} value={id}>{lists.find(l=>l.id===id)?.name||id}</option>)}</select></label><button className="secondary" onClick={()=>finishChoice(deleteChoice.scope)}>Remove from this list only</button><button className="secondary danger" onClick={()=>finishChoice("*")}>Delete everywhere</button><button className="textbutton" onClick={()=>finishChoice(null)}>Cancel</button></>}</DialogContent></Dialog><Dialog open={copyFallback!==null} onOpenChange={v=>{if(!v)setCopyFallback(null)}}><DialogContent className="app-dialog"><DialogTitle>Copy selected text</DialogTitle><DialogDescription>Select the text and use Copy.</DialogDescription><textarea className="field bulk-paste" aria-label="Selected entries as text" readOnly value={copyFallback||''} onFocus={e=>e.currentTarget.select()}/></DialogContent></Dialog><BulkImport open={importOpen} onOpenChange={setImportOpen} existing={entries} lists={storedLists} onImport={importNotes}/>{sortReview&&<SortReview onCreateList={async name=>{
 const list={id:crypto.randomUUID(),name,kind:"note",icon:"folder",color:"#5577c5",parentId:sortParent};
 const result=await request("list",{list});
 setLists(old=>[...old,result.list]);
 }} entries={sortReview} lists={rankedLists} suggestions={settings.inboxSuggestions??false} onSuggestionsChange={inboxSuggestions=>void changeSettings({...settings,inboxSuggestions})} parentId={sortParent} onClose={()=>setSortReview(null)} onSave={applySorting}/>}
<Dialog open={toolsOpen} onOpenChange={setToolsOpen}><DialogContent className="app-dialog"><DialogTitle>Your tools</DialogTitle><DialogDescription>Import, scan, organize and keep a copy.</DialogDescription><div className="tools-grid">{[{name:"Bulk import",run:()=>setImportOpen(true)},{name:"Scan a diary",run:()=>setScannerOpen(true)},{name:"Recently deleted",run:()=>navigate("trash")},{name:"Email my notes",run:()=>setEmailOpen(true)},{name:"Download backup",run:()=>exportData()},{name:"Readable notes by list",run:()=>exportReadable()},{name:"Import Apple Calendar",run:()=>setCalendarImport(true)},{name:"Select entries",run:()=>setSelecting(true)}].map(t=><button className="secondary" key={t.name} onClick={()=>{setToolsOpen(false);t.run()}}>{t.name}</button>)}</div></DialogContent></Dialog><CalendarImport open={calendarImport} onOpenChange={setCalendarImport} existing={entries} onImport={importNotes}/><Dialog open={!!noteActions} onOpenChange={v=>{if(!v){setNoteActions(null);suppressNoteClick.current=false}}}><DialogContent className="app-dialog note-actions-dialog"><DialogTitle>{noteActions?.title||'Note actions'}</DialogTitle><DialogDescription>Select this note to choose several, or move it directly into a list. On a computer, you can also drag a note into a sidebar list.</DialogDescription>{noteActions&&<><button className="primary" onClick={()=>{setSelecting(true);setSelected(old=>new Set([...old,noteActions.id]));setNoteActions(null)}}>Select this note</button><TopicGrid lists={filingLists} value={noteActions.listId} onChange={async id=>{await modify(noteActions,moveToList(noteActions,lists.find(l=>l.id===id)!));setNoteActions(null);suppressNoteClick.current=false}}/><div className="data-buttons"><button className="secondary" onClick={()=>{const note=noteActions;setNoteActions(null);suppressNoteClick.current=false;openEditor(note)}}>Edit note</button><button className="secondary" disabled={!!noteActions.deletedAt} onClick={()=>{setSplitEntry(noteActions);setNoteActions(null)}}>Split into notes</button><button className="secondary" onClick={()=>{modify(noteActions,{pinned:!noteActions.pinned});setNoteActions(null)}}>{noteActions.pinned?'Unpin':'Pin'}</button>{!noteActions.deletedAt&&<button className="secondary" onClick={()=>{modify(noteActions,{completed:!doneHere(noteActions)});setNoteActions(null)}}>{doneHere(noteActions)?"Reopen":"Mark completed"}</button>}<button className="textbutton danger" onClick={()=>{modify(noteActions,{deletedAt:noteActions.deletedAt?null:new Date().toISOString()});setNoteActions(null)}}>{noteActions.deletedAt?'Restore':'Delete'}</button></div></>}</DialogContent></Dialog><Dialog open={newBatchList} onOpenChange={setNewBatchList}><DialogContent className="app-dialog"><DialogTitle>Move {selected.size} notes to a new list</DialogTitle><DialogDescription>Create a notes list and move your selection together.</DialogDescription><input className="field" aria-label="New selected list name" value={newBatchName} maxLength={60} onChange={e=>setNewBatchName(e.target.value)}/><button className="primary" disabled={!newBatchName.trim()||!selected.size||busy} onClick={async()=>{try{await batch('move',entries.filter(n=>selected.has(n.id)),{id:crypto.randomUUID(),name:newBatchName.trim(),kind:'note',icon:'folder',color:'#7394c3'});setNewBatchList(false)}catch{}}}>Create list & move notes</button></DialogContent></Dialog>{splitEntry&&<SplitNote key={splitEntry.id} entry={splitEntry} lists={rankedLists} onClose={()=>setSplitEntry(null)} onSplit={splitSavedNote}/>}<HabitCustomizer open={habitsOpen} onOpenChange={setHabitsOpen} entries={entries} save={saveEntry}/><DiaryScanner open={scannerOpen} onOpenChange={setScannerOpen} language={settings.scanLanguage} onDraft={openEditor}/></>}
