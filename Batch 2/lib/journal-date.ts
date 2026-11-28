/** Preserve original labels; only resolve unambiguous calendar dates. */
export function journalDate(text:string,year:string,dream=false){
 const match=text.match(/^(?:Night\s+)?(\d[\d./-]*)(?=[:\s])/i);if(!match)return {};
 const sourceDate=match[1];
 const valid=(y:number,m:number,d:number)=>{if(y<1000||y>9999||m<1||m>12||d<1||d>31)return '';const s=`${y}-${String(m).padStart(2,'0')}-${String(d).padStart(2,'0')}`;return new Date(s).toISOString().slice(0,10)===s?s:''};
 const parts=(s:string)=>s.replace(/[./]+$/,'').split(/[./]/).map(Number);
 const fullYear=(n:number)=>n<100?2000+n:n;
 const range=sourceDate.split('/');
 if(dream&&range.length===2){
  const a=parts(range[0]),b=parts(range[1]);
  if(a.length<=3&&b.length>=2&&b.length<=3){
   const y=b[2]?fullYear(b[2]):a[2]?fullYear(a[2]):Number(year);
   const end=y?valid(y,b[1],b[0]):'';
   const month=a[1]||b[1],startYear=a[2]?fullYear(a[2]):y-(month>b[1]?1:0);
   const start=y?valid(startYear,month,a[0]):'';
   if(start&&end&&(Date.parse(end)-Date.parse(start))===86400000)return {sourceDate,entryDate:end,nightStartedDate:start,dateNote:`Night ${start} → ${end}; calendar uses wake-up date.${!a[2]&&!b[2]?' Year supplied for this import.':''}`};
  }
  return {sourceDate,entryDate:'',dateNote:'Night range needs review or a missing year. Original label preserved.'};
 }
 if(range.length>1)return {sourceDate,entryDate:'',dateNote:'Date with slashes needs review; original label preserved.'};
 if(/^\d{4}-\d{2}-\d{2}$/.test(sourceDate)){const [y,m,d]=sourceDate.split('-').map(Number);return {sourceDate,entryDate:valid(y,m,d),dateNote:valid(y,m,d)?'':'This date needs review.'}}
 const p=parts(sourceDate);const y=p[2]?fullYear(p[2]):Number(year),entryDate=p.length>=2&&p.length<=3&&y?valid(y,p[1],p[0]):'';
 return {sourceDate,entryDate,dateNote:entryDate?(p[2]?'':'Year supplied for this import; original label preserved.'):(y?'This date needs review.':'Year not supplied. Choose a calendar date if known.')};
}
