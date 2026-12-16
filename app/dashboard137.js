(function(root){'use strict';
const categories={
 cpu:'Procesor (CPU)',gpu:'Grafika (GPU / VRAM)',ram:'Pamięć RAM',disk:'Dyski i woluminy',thermal:'Temperatury i chłodzenie',power:'Bateria i zasilanie',display:'Matryca i ekrany',input:'Klawiatura, mysz i touchpad',media:'Kamera, mikrofon i dźwięk',network:'Sieć, internet i Bluetooth',windows:'Windows i awarie',devices:'USB i urządzenia',other:'Pozostałe testy'
};
const names={warn:'UWAGA',ok:'Brak wykrytej niezgodności',measurement:'Pomiar / informacja',unknown:'N/D / brak podstaw',na:'Nie dotyczy'};
const arr=v=>Array.isArray(v)?v:[],obj=v=>v!==null&&typeof v==='object'&&!Array.isArray(v);
const iso=v=>typeof v==='string'&&/^\d{4}-\d{2}-\d{2}T/.test(v)&&/(Z|[+-]\d{2}:\d{2})$/i.test(v)&&Number.isFinite(Date.parse(v))?new Date(v).toISOString():null;
const autoMap={temps:'thermal',space:'disk',smart:'disk',drivers:'devices',usb:'devices',network:'network',battery:'power',monitor:'display',audio:'media',bluetooth:'network'};
const categoryBySchema={
 'systempulse-cpu-logical-v1':'cpu','systempulse-gpu-inventory-v1':'gpu','systempulse-native-gpu-v1':'gpu','systempulse-d3d12-copy-v1':'gpu','systempulse-battery-v1':'power','systempulse-fans-v1':'thermal',
 'systempulse-temperature-snapshot-v1':'thermal','systempulse-monitor-v1':'display','systempulse-display-v1':'display','systempulse-refresh-v1':'display','systempulse-refresh-export-v1':'display',
 'systempulse-keyboard-v1':'input','systempulse-pointer-v1':'input','systempulse-camera-v1':'media','systempulse-microphone-v1':'media','systempulse-audio-v1':'media',
 'systempulse-network-v1':'network','systempulse-internet-v1':'network','systempulse-router-v1':'network','systempulse-speed-v1':'network','systempulse-bluetooth-v1':'network',
 'systempulse-crash-v1':'windows','systempulse-storage-events-v1':'disk','systempulse-windows-update-v1':'windows','systempulse-windows-repair-v1':'windows','systempulse-repair-services-v1':'windows','systempulse-processes-v1':'windows',
 'systempulse-driver-inventory-v1':'devices','systempulse-usb-v1':'devices'
};
const categoryByWorkload={'integer-js-v1':'cpu','typed-array-copy-verify-v1':'ram','webgl2-procedural-v1':'gpu','webgl2-rgba8ui-xor-readback-striped-v2':'gpu','sequential-file-write-through-read-verify-v1':'disk'};
function category(d){
 if(!obj(d))return 'other';
 if(Object.hasOwn(categoryBySchema,d.schema))return categoryBySchema[d.schema];
 if(Object.hasOwn(categoryByWorkload,d.workload))return categoryByWorkload[d.workload];
 if(Array.isArray(d.disks)||Array.isArray(d.drives))return 'disk';
 if(Array.isArray(d.sensors)||Object.hasOwn(d,'temperatureChecks'))return 'thermal';
 if(d.scope==='provider telemetry only; no PSU diagnosis')return 'power';
 return 'other';
}
function selectRuns(runs,mode='latest'){
 const records=arr(runs).filter(r=>r&&typeof r.name==='string'&&r.data!=null);
 if(mode!=='latest')return records.slice();
 const latest=new Map();
 for(const r of records){const t=iso(r.time);if(!t)continue;const key=JSON.stringify([r.name,r.data?.schema??null,r.data?.workload??null]);if(!latest.has(key)||t>latest.get(key))latest.set(key,t);}
 // Keep all undated and tied observations, never assign a fictitious date.
 return records.filter(r=>!iso(r.time)||iso(r.time)===latest.get(JSON.stringify([r.name,r.data?.schema??null,r.data?.workload??null])));
}
const newCounts=()=>({warn:0,ok:0,measurement:0,unknown:0,na:0});
function counts(rows){const out=newCounts();for(const r of rows)out[Object.hasOwn(out,r.status)?r.status:'unknown']++;return out;}
function fallback(name,detail='Brak podstaw do automatycznej oceny.'){return {name,status:'unknown',result:names.unknown,detail,advice:'Otwórz szczegółowy raport i zweryfikuj odczyt.'};}
function safeAssess(fn,run){
 try{const rows=arr(fn(run)?.rows).filter(r=>obj(r)&&typeof r.name==='string').map(r=>({name:r.name,status:Object.hasOwn(names,r.status)?r.status:'unknown',result:names[Object.hasOwn(names,r.status)?r.status:'unknown'],detail:String(r.detail??''),advice:String(r.advice??'')}));
 return rows.length?rows:[fallback(run.name)];}catch{return [fallback(run.name,'Nieprawidłowa lub nieobsługiwana struktura zapisanego raportu.')];}
}
function build(runs,assess,{mode='latest'}={}){
 const chosen=selectRuns(runs,mode),groups=Object.keys(categories).map(id=>({id,name:categories[id],checks:[]}));
 const map=new Map(groups.map(g=>[g.id,g]));
 function push(cat,run,label,data,assessments,sourceIndex){
  map.get(cat).checks.push({name:label,sourceTest:run.name,runId:run.id??null,sourceIndex,measurementTime:iso(data?.timestamp)||iso(data?.measurements?.timestamp)||iso(run.time),runTime:iso(run.time),assessments,measurements:data});
 }
 for(const [index,run] of chosen.entries()){
  const data=run.data;
  if(data?.schema==='systempulse-auto-v1'){
   if(!arr(data.rows).length){push('other',run,run.name,data,[fallback(run.name,'Brak ukończonych kontroli AUTO.')],index);continue;}
   for(const [i,row] of data.rows.entries()){
    if(!obj(row)){push('other',run,'Nieprawidłowa pozycja AUTO',row,[fallback('AUTO')],i);continue;}
    const name=String(row.name||row.id||'Kontrola AUTO'),cat=Object.hasOwn(autoMap,row.id)?autoMap[row.id]:category(row.measurements);
    const status=Object.hasOwn(names,row.status)?row.status:'unknown';
    const overview={name:name+' — podsumowanie AUTO',status,result:names[status],detail:String(row.detail||''),advice:String(row.advice||'Sprawdź zakres pomiaru.')};
    const detail=row.measurements!=null?safeAssess(assess,{...run,name,data:row.measurements}):[];
    push(cat,run,name,row,[overview,...detail],i);
   }
  }else push(category(data),run,run.name,data,safeAssess(assess,run),index);
 }
 const totals=newCounts();for(const g of groups){g.summary=counts(g.checks.flatMap(c=>c.assessments));g.runs=new Set(g.checks.map(x=>x.runId??x.sourceIndex)).size;for(const k of Object.keys(totals))totals[k]+=g.summary[k];}
 return {schema:'systempulse-dashboard-v1',scope:'Zapisane obserwacje, nie liczba uszkodzonych urządzeń. Mogą pochodzić z różnych komputerów i pokrywać się z AUTO. Brak danych nie dowodzi sprawności.',mode,sourceRuns:chosen.length,summary:totals,groups};
}
function view(report,cat='',status=''){
 const groups=[];
 for(const g of report.groups){if(cat&&g.id!==cat)continue;const checks=[];
  for(const c of g.checks){const assessments=status?c.assessments.filter(a=>a.status===status):c.assessments;if(assessments.length)checks.push({...c,assessments});}
  groups.push({...g,checks,summary:counts(checks.flatMap(c=>c.assessments)),runs:new Set(checks.map(c=>c.runId??c.sourceIndex)).size});
 }
 const rows=groups.flatMap(g=>g.checks.flatMap(c=>c.assessments.map(a=>({...a,category:g.name,sourceTest:c.sourceTest,time:c.measurementTime,runTime:c.runTime}))));
 const rank={warn:0,unknown:1,measurement:2,ok:3,na:4};rows.sort((a,b)=>rank[a.status]-rank[b.status]||String(b.time||'').localeCompare(String(a.time||'')));
 return {report:{...report,categoryFilter:cat||'all',statusFilter:status||'all',summary:counts(rows),groups},rows};
}
if(typeof module!=='undefined')module.exports={categories,names,category,selectRuns,build,view};
if(root?.document)root.spDashboard137={categories,names,build:(runs,options)=>build(runs,r=>root.spInsights136.assess(r),options),view};
})(typeof window==='undefined'?null:window);
