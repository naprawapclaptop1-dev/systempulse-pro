(function(root){'use strict';
const iterations=2000000,rounds=3,integerChecksum='8995411A',floatingChecksum=128117832;
const states={measured:'Zmierzono',unavailable:'Niedostępny',checksumMismatch:'Niezgodny wynik obliczeń',notTested:'Nie wykonano'};
const finite=v=>typeof v==='number'&&Number.isFinite(v);
const int=(v,min,max)=>Number.isInteger(v)&&v>=min&&v<=max;
const samples=v=>Array.isArray(v)&&v.length===rounds&&v.every(x=>finite(x)&&x>0);
const key=x=>'G'+x.group+'-L'+x.logical;
function valid(r){
 if(r?.schema!=='systempulse-cpu-logical-v1'||r.workload!=='dotnet-scalar-int-fp-v1'||typeof r.timestamp!=='string'||!Number.isFinite(Date.parse(r.timestamp))||typeof r.architecture!=='string'||r.architecture.length>32||typeof r.runtime!=='string'||r.runtime.length>64||!Number.isSafeInteger(r.timerFrequency)||r.timerFrequency<=0||r.iterations!==iterations||r.rounds!==rounds||!int(r.activeLogicalCount,0,4294967295)||typeof r.topologyComplete!=='boolean'||typeof r.timedOut!=='boolean'||!finite(r.elapsedMs)||r.elapsedMs<0||!['complete','partial','cancelled'].includes(r.status)||!Array.isArray(r.errors)||r.errors.length>32||!r.errors.every(e=>typeof e==='string'&&e.length<=512)||!Array.isArray(r.rows)||r.rows.length>1024)return false;
 const ids=new Set();
 for(const x of r.rows){
  if(!x||!int(x.group,0,65535)||!int(x.logical,0,63)||x.id!==key(x)||ids.has(x.id)||typeof x.name!=='string'||x.name.length>128||!['core','numa','cache','efficiency'].every(k=>int(x[k],0,255))||typeof x.parked!=='boolean'||typeof x.allocatedElsewhere!=='boolean'||!Object.hasOwn(states,x.state)||typeof x.reason!=='string'||x.reason.length>512)return false;
  ids.add(x.id);
  if(x.state==='measured'){if(x.allocatedElsewhere||!stats(x.integerMs)||!stats(x.floatingMs)||x.integerChecksum!==integerChecksum||x.floatingChecksum!==floatingChecksum)return false;}
  else if(x.integerMs!==null||x.floatingMs!==null||x.integerChecksum!==null||x.floatingChecksum!==null)return false;
 }
 if(r.topologyComplete&&(r.activeLogicalCount!==r.rows.length||r.activeLogicalCount===0))return false;
 if(r.status==='complete'&&(!r.topologyComplete||r.timedOut||!r.rows.length||r.rows.some(x=>x.state!=='measured')))return false;
 return true;
}
function median(v){if(!v.length)return null;const a=[...v].sort((a,b)=>a-b),mid=Math.floor(a.length/2);return a.length%2?a[mid]:(a[mid-1]+a[mid])/2;}
function stats(ms){if(!samples(ms))return null;const rates=ms.map(t=>iterations/t/1000);if(!rates.every(finite))return null;const m=median(rates),spread=100*(Math.max(...rates)-Math.min(...rates))/m;if(m<=0||!finite(spread))return null;return {ratesMiterPerSec:rates,medianMiterPerSec:m,spreadPct:spread};}
const note='Pomiar skalarnych obliczeń .NET JIT, nie pomiar IPC, zegara ani wydajności całego procesora. Każdy logiczny CPU testowano kolejno, nie równocześnie. Rdzeń, cache, NUMA i klasa efektywności pochodzą z CPU Sets; nie oznaczają automatycznie P-core/E-core. Różnice wyników mogą wynikać z temperatury, turbo, planu zasilania i obciążenia. Porównuj tę samą wersję testu na tym samym komputerze, w podobnych warunkach.';
function reportData(r){
 const rows=r.rows.map(x=>({...x,stateLabel:states[x.state],integer:stats(x.integerMs),floating:stats(x.floatingMs)})),map=new Map();
 for(const x of rows){if(x.state!=='measured'||!x.integer||!x.floating)continue;const k=x.efficiency;if(!map.has(k))map.set(k,[]);map.get(k).push(x);}
 const classes=[...map.entries()].sort((a,b)=>a[0]-b[0]).map(([efficiency,xs])=>({name:'Klasa efektywności '+efficiency,efficiency,measured:xs.length,integerMedian:median(xs.map(x=>x.integer.medianMiterPerSec)),floatingMedian:median(xs.map(x=>x.floating.medianMiterPerSec))}));
 for(const x of rows){const c=classes.find(v=>v.efficiency===x.efficiency);x.integerRelativePct=x.integer&&c?.measured>=2?x.integer.medianMiterPerSec/c.integerMedian*100:null;x.floatingRelativePct=x.floating&&c?.measured>=2?x.floating.medianMiterPerSec/c.floatingMedian*100:null;}
 return {...r,rows,classes,summary:{discovered:rows.length,measured:rows.filter(x=>x.state==='measured').length,notMeasured:rows.filter(x=>x.state!=='measured').length,checksumMismatch:rows.filter(x=>x.state==='checksumMismatch').length},note};
}
function filter(r,k,q){q=String(q||'').trim().toLowerCase();return r.rows.filter(x=>(k==='all'||x.state===k)&&(!q||[x.id,x.name,'klasa '+x.efficiency,'rdzeń '+x.core].some(v=>String(v).toLowerCase().includes(q))));}
if(typeof module!=='undefined')module.exports={valid,stats,median,reportData,filter,note};
if(!root?.chrome?.webview)return;
const bridge=root.chrome.webview,bar=document.getElementById('sp-tools071');if(!bar)return;
const b=document.createElement('button');b.type='button';b.dataset.spTool='true';b.dataset.spToolId='cpu145';b.textContent='CPU – rdzenie';bar.append(b);
const d=document.createElement('dialog');d.className='sp-bench076 sp-report132';
d.innerHTML='<h2>CPU – test procesorów logicznych</h2><p>Krótki test jednego wątku naraz, z trzema próbami INT i FP. Zakończ inne obciążenia, obserwuj temperatury. Maksymalny budżet pętli: 90 s; przerwanie następuje między próbami.</p><div class="sp-smart-actions"><button data-start>Testuj CPU</button><button data-stop disabled>Przerwij</button><button data-export disabled>PDF / Word / Excel / JSON</button><button data-close>Zamknij</button></div><p data-info role="status">Gotowy.</p><p data-summary></p><p data-note></p><details><summary>Klasy efektywności</summary><div data-classes></div></details><div class="sp-smart-actions"><select data-kind aria-label="Stan pomiaru"><option value="all">Wszystkie</option><option value="measured">Zmierzono</option><option value="unavailable">Niedostępne</option><option value="checksumMismatch">Niezgodność obliczeń</option><option value="notTested">Nie wykonano</option></select><input data-search type="search" placeholder="G0-L0, rdzeń, klasa" aria-label="Szukaj CPU"><button data-prev disabled>Wstecz</button><span data-page></span><button data-next disabled>Dalej</button></div><div class="sp-smart-table"><table><thead><tr><th>CPU logiczny / topologia</th><th>Stan</th><th>INT: mln iteracji/s</th><th>FP: mln iteracji/s</th><th>% mediany klasy</th></tr></thead><tbody></tbody></table></div><pre data-errors hidden></pre>';
document.body.append(d);
const $=s=>d.querySelector(s),say=(s,t)=>{$(s).textContent=t;},fmt=v=>finite(v)?v.toLocaleString('pl-PL',{maximumFractionDigits:2}):'N/D';
let active=false,result=null,page=0;
say('[data-note]',note);
function render(){const rows=result?filter(result,$('[data-kind]').value,$('[data-search]').value):[],pages=Math.max(1,Math.ceil(rows.length/40));page=Math.max(0,Math.min(page,pages-1));$('[data-start]').disabled=active;$('[data-stop]').disabled=!active;$('[data-export]').disabled=active||!result;$('[data-prev]').disabled=page===0;$('[data-next]').disabled=page+1>=pages;say('[data-page]',page+1+'/'+pages+' · '+rows.length);
 const body=$('tbody');body.replaceChildren();for(const x of rows.slice(page*40,(page+1)*40)){const tr=document.createElement('tr');for(const v of [x.name+'\nRdzeń '+x.core+' / NUMA '+x.numa+' / cache '+x.cache+' / klasa '+x.efficiency+(x.parked?' / zaparkowany przy odczycie':''),x.stateLabel+'\n'+x.reason,x.integer?fmt(x.integer.medianMiterPerSec)+' · rozrzut '+fmt(x.integer.spreadPct)+'%':'N/D',x.floating?fmt(x.floating.medianMiterPerSec)+' · rozrzut '+fmt(x.floating.spreadPct)+'%':'N/D','INT '+fmt(x.integerRelativePct)+' / FP '+fmt(x.floatingRelativePct)]){const td=document.createElement('td');td.textContent=v;tr.append(td);}body.append(tr);}
 const box=$('[data-classes]');box.replaceChildren();if(!result){say('[data-summary]','');return;}say('[data-summary]','Aktywne wg Windows: '+result.activeLogicalCount+' | Wykryte: '+result.summary.discovered+' | Zmierzone: '+result.summary.measured+' | Niezgodności: '+result.summary.checksumMismatch+' | Niezmierzone: '+result.summary.notMeasured);
 for(const c of result.classes){const p=document.createElement('p');p.textContent=c.name+' · '+c.measured+' CPU · mediana INT '+fmt(c.integerMedian)+' / FP '+fmt(c.floatingMedian)+' mln iteracji/s';box.append(p);}if(!result.classes.length)box.textContent='Brak potwierdzonych pomiarów.';}
b.onclick=()=>{if(!d.open)d.showModal();};$('[data-close]').onclick=()=>d.close();
function cancel(){if(active){say('[data-info]','Przerywanie testu…');try{bridge.postMessage('cpu145:cancel');}catch{}}}
d.addEventListener('close',cancel);$('[data-stop]').onclick=cancel;
for(const el of [$('[data-kind]'),$('[data-search]')])el.oninput=()=>{page=0;render();};$('[data-prev]').onclick=()=>{page--;render();};$('[data-next]').onclick=()=>{page++;render();};
$('[data-start]').onclick=()=>{if(active)return;active=true;result=null;page=0;$('[data-errors]').hidden=true;say('[data-info]','Oczekiwanie na zgodę i pomiar CPU…');render();try{bridge.postMessage('cpu145:start');}catch{active=false;say('[data-info]','Host Windows niedostępny.');render();}};
bridge.addEventListener('message',e=>{if(!active||typeof e.data!=='string'||!e.data.startsWith('cpu145:'))return;try{const m=JSON.parse(e.data.slice(7));if(m.type==='progress'){if(int(m.done,0,1024)&&int(m.total,1,1024)&&m.done<=m.total)say('[data-info]','Sprawdzono '+m.done+' / '+m.total+' pozycji…');return;}active=false;
 if(m.type==='cancelled'){say('[data-info]','Anulowano przed rozpoczęciem.');render();return;}
 if(m.type!=='done'||!valid(m.report))throw Error(m.message||'Nieprawidłowy raport.');result=reportData(m.report);say('[data-info]',({complete:'Test ukończony.',partial:'Raport częściowy.',cancelled:'Test przerwany – zachowano wyłącznie ukończone próby.'})[result.status]);say('[data-errors]',result.errors.join('\n'));$('[data-errors]').hidden=!result.errors.length;root.spReports132?.remember('CPU – procesory logiczne',result,true,result.timestamp);
 }catch(err){active=false;say('[data-info]','Błąd: '+err.message);}render();});
$('[data-export]').onclick=()=>{if(result)root.spReports132?.offer('CPU – procesory logiczne',result,false,result.timestamp);};
render();
})(typeof window==='undefined'?null:window);
