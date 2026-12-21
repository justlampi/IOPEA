export type List = {parentId?:string;deletedAt?:string|null;deletionBatch?:string;id:string;name:string;icon:string;color:string;kind:"note"|"task"|"book"|"album";layout?:"note"|"diary"|"dream"|"task"|"book"|"album";linkedListIds?:string[];folder?:string;defaultStatus?:string};
export type Entry = {reflectionCheckedAt?:string|null;completedIn?:Record<string,string>;removedFrom?:Record<string,string>;alsoIn?:string[];rawText?:string;startedDate?:string;comments?:string;bookShelf?:""|"inventory"|"wish";vibeMood?:number|null;vibeEnergy?:number|null;completionDates?:string[];habitHidden?:boolean;taskPriority?:"high"|"normal"|"low";agendaPriority?:"high"|"normal"|"low";agendaDate?:string;agendaCompletedDate?:string;id:string;title:string;content:string;listId:string;createdAt:string|null;updatedAt:string|null;importedAt:string|null;dueDate:string;completed:boolean;pinned:boolean;rating:number;ratingSet?:boolean;creator:string;status:string;finishedDate:string;deletedAt:string|null;version:number;entryDate?:string;sourceDate?:string;dateNote?:string};
export type Settings = {clean38?:boolean;cleanPalette?:string;customPalette?:string[];hiddenLists?:string[];listColumns?:number;listCardFill?:boolean;glassStrength?:number;glassTint?:string;compactStarter?:boolean;quotes?:string[];markers?:import('./markers.ts').Marker[];clearStyle?:boolean;studioStyle?:boolean;cleanStyle?:boolean;showTaskPriority?:boolean;smartOrder?:boolean;filingCounts?:Record<string,number>;recentFilings?:string[];collapsedFolders?:string[];folderSort?:Record<string,string>;theme:string;font:string;textSize:string;autoSort:boolean;inboxSuggestions?:boolean;previews:boolean;density:string;weekStart:string;scanLanguage:string;listColors?:Record<string,string>;listOrder?:string[];boardLists?:string[];workspaceInitialized?:boolean;folderHierarchyInitialized?:boolean;listSortMode?:"manual"|"most";habitsInitialized?:boolean;backupEmail?:string};
export const defaultSettings:Settings={theme:"paper",font:"system",textSize:"16",autoSort:true,previews:true,density:"comfortable",weekStart:"monday",scanLanguage:"eng",backupEmail:""};
export const newWorkspaceSettings:Settings={...defaultSettings,clearStyle:true,theme:"tillman-dark",font:"system",textSize:"18",compactStarter:true};
export const builtinLists:List[]=[
{id:"inbox",name:"Inbox",icon:"inbox",color:"#2563EB",kind:"note"},
{id:"diary",name:"Diary",icon:"pen",color:"#00856D",kind:"note"},
{id:"dream-journal",name:"Dream journal",icon:"moon",color:"#823ADA",kind:"note"},
{id:"short-term",name:"Short-term to-dos",icon:"check",color:"#0069E0",kind:"task"},
{id:"long-term",name:"Long-term to-dos",icon:"compass",color:"#C15D00",kind:"task"},
{id:"six-months",name:"Next six months",icon:"calendar",color:"#DF4F19",kind:"task"},
{id:"book-ideas",name:"Book ideas",icon:"pen",color:"#AA2DAB",kind:"note"},
{id:"philosophy",name:"Philosophy",icon:"bulb",color:"#AA6800",kind:"note"},
{id:"reflections",name:"Personal reflections",icon:"heart",color:"#CD285F",kind:"note"},
{id:"quick-thoughts",name:"Quick thoughts",icon:"spark",color:"#008785",kind:"note"},
{id:"books",name:"Books",icon:"book",color:"#723CD5",kind:"book"},
{id:"musicians-live",name:"Musicians we saw live",icon:"disc",color:"#AB2695",kind:"note"},
{id:"who-i-want-to-be",name:"Who I want to be",icon:"compass",color:"#116BC2",kind:"note"},
{id:"daily-agenda",name:"Daily agenda",icon:"calendar",color:"#D04C00",kind:"task"},
{id:"daily-habits",name:"Daily habits",icon:"check",color:"#128342",kind:"task"},
{id:"app",name:"App",icon:"folder",color:"#2954DB",kind:"note"},
{id:"tell-lena",name:"Tell Lena",icon:"heart",color:"#DA2652",kind:"note"},
{id:"idk",name:"IDK",icon:"folder",color:"#6552C4",kind:"note"},
{id:"facts",name:"Facts",icon:"folder",color:"#A26400",kind:"note"},
{id:"albums",name:"Albums",icon:"disc",color:"#CF3066",kind:"album"}];
export const starterListIds=new Set(["inbox","diary","dream-journal","short-term","six-months","philosophy","reflections","books","daily-agenda","daily-habits","idk","albums"]);
export function localDate(d=new Date()){return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,"0")}-${String(d.getDate()).padStart(2,"0")}`}
export function suggestList(text:string){
const t=text.toLowerCase();
if(/\b(book idea|novel idea|character|plot|buchidee|romanidee|story idea)\b/.test(t))return "book-ideas";
if(/\b(album|listened|listening|vinyl|musik|angehört)\b/.test(t))return "albums";
if(/\b(finished reading|read a book|book review|author|gelesen|reading|bücher|books)\b/.test(t))return "books";
if(/\b(six months|6 months|half year|next semester|halbjahr|sechs monate)\b/.test(t))return "six-months";
if(/\b(someday|long.term|one day|next year|langfristig|irgendwann|dream of)\b/.test(t))return "long-term";
if(/\b(philosoph|meaning of|consciousness|free will|existence|ethics|bewusstsein|sinn des)/.test(t))return "philosophy";
if(/\b(i feel|felt|regret|anxious|worried|grateful|guilt|sad|traurig|ich fühle|bereue|dankbar)\b/.test(t))return "reflections";
if(/\b(todo|to.do|need to|remember to|buy|call|email|finish|deadline|tomorrow|today|morgen|heute|erledigen|kaufen|anrufen)\b/.test(t))return "short-term";
return "inbox";
}
export function suggestedDate(text:string){const t=text.toLowerCase();const iso=t.match(/\b\d{4}-\d{2}-\d{2}\b/);if(iso)return iso[0];const d=new Date();if(/\b(tomorrow|morgen)\b/.test(t)){d.setDate(d.getDate()+1);return localDate(d)}if(/\b(today|heute)\b/.test(t))return localDate(d);return ""}
export function freshEntry(listId="inbox"):Entry {const now=new Date().toISOString();return {id:crypto.randomUUID(),title:"",content:"",listId,createdAt:now,updatedAt:now,importedAt:null,dueDate:"",completed:false,pinned:false,rating:0,creator:"",status:listId==="books"?"Read":listId==="albums"?"Listened":"",finishedDate:"",deletedAt:null,version:0}}
