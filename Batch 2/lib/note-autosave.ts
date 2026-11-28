import type {Entry} from './model.ts';
// Serialize writes and keep the newest text when editing continues during a save.
export class NoteAutosave {
 current:Entry; private revision=0;private savedRevision=0;private version:number;private pending:Promise<void>|null=null;
 private save:(entry:Entry)=>Promise<Entry>;private committed:(entry:Entry,clean:boolean)=>void;
 constructor(entry:Entry,save:(entry:Entry)=>Promise<Entry>,committed:(entry:Entry,clean:boolean)=>void=()=>{}){this.save=save;this.committed=committed;this.current={...entry};this.version=entry.version;if(!entry.version&&(entry.title.trim()||entry.content.trim()))this.revision=1}
 update(entry:Entry){this.current={...entry};this.revision++}
 get dirty(){return this.revision!==this.savedRevision}
 flush():Promise<void>{if(this.pending)return this.pending;this.pending=this.run().finally(()=>{this.pending=null});return this.pending}
 private async run(){while(this.dirty){const revision=this.revision,entry={...this.current,version:this.version};if(!entry.title.trim()&&!entry.content.trim()&&!this.version){this.savedRevision=revision;return}entry.title=entry.title.trim()||entry.content.trim().split('\n')[0].slice(0,300)||'Untitled note';const saved=await this.save(entry);this.version=saved.version;this.current={...this.current,version:saved.version,updatedAt:saved.updatedAt};this.savedRevision=revision;this.committed(saved,!this.dirty)}}
}
