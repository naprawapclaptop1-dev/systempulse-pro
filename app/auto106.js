(function(root){'use strict';
const labels={temps:'Temperatury',space:'Wolne miejsce',smart:'SMART',drivers:'Urządzenia i sterowniki',usb:'USB',network:'Sieć lokalna',battery:'Bateria',monitor:'Ekrany EDID',audio:'Dźwięk',bluetooth:'Bluetooth'};
const schemas={drivers:'systempulse-driver-inventory-v1',usb:'systempulse-usb-v1',network:'systempulse-network-v1',battery:'systempulse-battery-v1',monitor:'systempulse-monitor-v1',audio:'systempulse-audio-v1',bluetooth:'systempulse-bluetooth-v1'};
const row=(id,status,detail,advice='')=>({id,name:labels[id],status,detail,advice});
const fresh=(r,now,age)=>{const a=now-Date.parse(r?.timestamp);return Number.isFinite(a)&&a>=-5000&&a<=age};
function assess(id,r,now=Date.now(),limits={},smartSummarize){
 const unknown=(detail='Brak potwierdzonych danych',advice='Powtórz odczyt lub sprawdź źródło danych.')=>row(id,'unknown',detail,advice);
 if(id==='temps'){
  if(!fresh(r,now,30000)||!Array.isArray(r.sensors))return unknown('Brak aktualnych odczytów temperatur');
  const defaults={cpu:90,gpu:90,ram:80,disk:70,other:85};const values=r.sensors.filter(s=>s&&Number.isFinite(s.tempC));const hot=values.filter(s=>s.tempC>=(Number.isFinite(limits[s.group])&&limits[s.group]>=30&&limits[s.group]<=120?limits[s.group]:defaults[s.group]??85));
  const missing=['cpu','gpu','ram','disk'].filter(k=>!values.some(s=>s.group===k));const detail=`${values.length} pomiarów; ${hot.length} ponad progiem; brak grup: ${missing.join(', ')||'—'}.`;
  return hot.length?row(id,'warn',detail+' '+hot.slice(0,8).map(s=>`${s.label}: ${s.tempC}°C`).join('; '),'Sprawdź chłodzenie i warunki pomiaru.'):missing.length?unknown(detail):row(id,'ok',detail);
 }
 if(id==='space'){
  if(!Array.isArray(r?.drives))return unknown();const fixed=r.drives.filter(d=>d?.driveType==='Fixed');const good=fixed.filter(d=>d.isReady===true&&Number.isFinite(d.totalGB)&&d.totalGB>0&&Number.isFinite(d.freeGB)&&d.freeGB>=0&&d.freeGB<=d.totalGB);const low=good.filter(d=>d.freeGB/d.totalGB<0.1);const detail=`${good.length}/${fixed.length} dysków lokalnych z odczytem; ${low.length} poniżej 10% wolnego miejsca.`;
  return low.length?row(id,'warn',detail+' '+low.map(d=>d.letter).join(', '),'Zwolnij miejsce po wykonaniu kopii potrzebnych danych.'):!good.length||good.length!==fixed.length?unknown(detail):row(id,'ok',detail);
 }
 if(id==='smart'){
  if(!fresh(r,now,600000)||typeof smartSummarize!=='function')return unknown('Brak aktualnego raportu SMART');const s=smartSummarize(r,now);return row(id,['ok','warn'].includes(s.status)?s.status:'unknown',s.detail,s.status==='warn'?'Zabezpiecz dane i sprawdź szczegółowy raport SMART.':s.status==='unknown'?'Sprawdź smartmontools oraz uprawnienia.':'');
 }
 if(!schemas[id]||r?.schema!==schemas[id]||!fresh(r,now,600000)||!Array.isArray(r.rows)||!Array.isArray(r.errors))return unknown();
 const incomplete=r.errors.length>0||['complete','devicesComplete','driversComplete','controllersComplete'].some(k=>r[k]===false);
 if(id==='battery'){
  if(r.present===false&&!r.rows.length&&!incomplete)return row(id,'na','Windows nie zgłasza baterii.');
  const known=r.rows.filter(x=>x&&Number.isFinite(x.design)&&x.design>0&&Number.isFinite(x.full)&&x.full>0);const worn=known.filter(x=>x.full/x.design<0.7);const detail=`${known.length}/${r.rows.length} baterii z danymi pojemności; ${worn.length} poniżej 70% projektowej.`;
  return worn.length?row(id,'warn',detail,'Sprawdź czas pracy i rozważ wymianę po potwierdzeniu zużycia.'):incomplete||!known.length||known.length!==r.rows.length?unknown(detail):row(id,'ok',detail);
 }
 if(id==='network'){
  const active=r.rows.filter(x=>x?.status==='Up'&&x.kind!=='Loopback'&&Array.isArray(x.addresses)&&x.addresses.length);return active.length&&!incomplete?row(id,'ok',`${active.length} aktywnych interfejsów z adresem IP. Internet nie był testowany.`):unknown('Nie potwierdzono aktywnego interfejsu z adresem IP.');
 }
 if(id==='monitor')return r.rows.length&&!incomplete?row(id,'ok',`${r.rows.length} wpisów EDID; brak testu pikseli.`):unknown('Brak pełnego odczytu EDID.');
 const present=r.rows.filter(x=>x&&(id==='audio'||x.present===true));const bad=present.filter(x=>Number.isInteger(x.code)&&x.code!==0);const missing=present.filter(x=>!Number.isInteger(x.code));const uncertain=id==='audio'?0:r.rows.filter(x=>x?.present!==true&&x?.present!==false).length;const detail=`${present.length} urządzeń; ${bad.length} z kodem błędu; ${missing.length} bez kodu; ${uncertain} o nieustalonej obecności.`;
 return bad.length?row(id,'warn',detail+' '+bad.slice(0,8).map(x=>`${x.name} (kod ${x.code})`).join('; '),'Sprawdź urządzenia w Menedżerze urządzeń; nie instaluj sterowników w ciemno.'):incomplete||!present.length||missing.length||uncertain?unknown(detail):row(id,'ok',detail);
}
function summary(rows){const count={ok:0,warn:0,unknown:0,na:0};for(const r of rows)if(Object.hasOwn(count,r.status))count[r.status]++;return count;}
if(typeof module!=='undefined')module.exports={assess,summary,labels};
if(!root?.chrome?.webview)return;
const bar=document.getElementById('sp-tools071');if(!bar)return;const bridge=root.chrome.webview;const b=document.createElement('button');b.type='button';b.dataset.spTool='true';b.dataset.spToolId='auto';b.textContent='Diagnoza AUTO';bar.append(b);
const d=document.createElement('dialog');d.className='sp-bench076 sp-auto106';d.innerHTML='<h2>Kompleksowa diagnostyka AUTO</h2><p>10 kontroli informacyjnych, wykonywanych kolejno. Bez obciążania sprzętu, napraw, skanowania internetu i zmian konfiguracji. Wynik OK dotyczy tylko dostępnych danych, nie potwierdza pełnej sprawności.</p><div class="sp-smart-actions"><button data-start>Rozpocznij diagnostykę</button><button data-stop disabled>Przerwij po bieżącej kontroli</button><button data-export disabled>Eksport wyników</button><button data-pdf disabled>Raport PDF / Word / Excel</button><button data-close>Zamknij</button></div><progress max="10" value="0"></progress><p data-info role="status">Gotowy.</p><div data-rows></div>';document.body.append(d);
const $=q=>d.querySelector(q);let running=false,stopped=false,native=false,rows=[],rawResults={},started='',end='';const ids=Object.keys(labels);const statusNames={ok:'OK w zakresie odczytu',warn:'UWAGA',unknown:'N/D',na:'Nie dotyczy'};
function render(){const c=summary(rows);$('progress').value=rows.length;$('[data-rows]').replaceChildren();for(const r of rows){const p=document.createElement('section');p.dataset.status=r.status;const h=document.createElement('strong');h.textContent=r.name+' — '+statusNames[r.status];const detail=document.createElement('p');detail.textContent=r.detail+(r.advice?' Zalecenie: '+r.advice:'');p.append(h,detail);$('[data-rows]').append(p);}$('[data-start]').disabled=running;$('[data-stop]').disabled=!running||stopped;$('[data-close]').disabled=running;$('[data-export]').disabled=running||!rows.length;$('[data-pdf]').disabled=running||!rows.length;return c;}
function finish(reason){running=false;native=false;end=new Date().toISOString();root.spAutoLatest115=report();if(rows.length)root.spReports132?.remember('Diagnoza-AUTO',root.spAutoLatest115,true);const c=render();$('[data-info]').textContent=`${reason} · ${rows.length}/10 · OK: ${c.ok}, uwagi: ${c.warn}, N/D: ${c.unknown}, nie dotyczy: ${c.na}.`;}
function add(id,result){if(!ids.includes(id)||rows.some(r=>r.id===id))return;rawResults[id]=result??null;let limits={};try{limits=JSON.parse(localStorage.getItem('sp.thermal.alerts066')||'{}').cfg||{};}catch{}try{rows.push(assess(id,result,Date.now(),limits,root.spSmart074?.summarize));}catch{rows.push(row(id,'unknown','Niepoprawna odpowiedź modułu.','Sprawdź moduł osobno.'));}render();}
async function get(path){const r=await fetch(path,{cache:'no-store',signal:AbortSignal.timeout(8000)});if(!r.ok)throw Error();return r.json();}
$('[data-start]').onclick=async()=>{if(running)return;running=true;stopped=false;native=false;rows=[];rawResults={};started=new Date().toISOString();end='';render();for(const [id,path] of [['temps','/api/sensors'],['space','/api/disks/list'],['smart','/api/disks/smart']]){if(stopped)break;$('[data-info]').textContent='Odczyt: '+labels[id];try{add(id,await get(path));}catch{add(id,null);}}if(stopped){finish('Przerwano');return;}native=true;$('[data-info]').textContent='Odczyty Windows w toku…';try{bridge.postMessage('auto106:start');}catch{finish('Nie udało się uruchomić odczytów Windows');}};
$('[data-stop]').onclick=()=>{stopped=true;render();$('[data-info]').textContent='Zatrzymywanie po bieżącej kontroli…';if(native)bridge.postMessage('auto106:cancel');};
bridge.addEventListener('message',e=>{if(!running||!native||typeof e.data!=='string'||!e.data.startsWith('auto106:'))return;let m;try{m=JSON.parse(e.data.slice(8));}catch{return;}if(m.type==='step'&&ids.includes(m.id))$('[data-info]').textContent='Odczyt: '+labels[m.id];else if(m.type==='result'&&Object.hasOwn(schemas,m.id))add(m.id,m.report);else if(m.type==='done')finish(m.cancelled?'Przerwano':'Zakończono');else if(m.type==='busy')finish('Inny odczyt Windows jest w toku');});
function report(){return {schema:'systempulse-auto-v1',version:'5.0.157',started,ended:end,complete:rows.length===ids.length&&!stopped,summary:summary(rows),rows:rows.map(r=>({...r,measurements:rawResults[r.id]??null}))};}
$('[data-export]').onclick=()=>{if(window.spReports132){window.spReports132.offer('SystemPulse-Diagnoza-AUTO',report());return;}const u=URL.createObjectURL(new Blob([JSON.stringify(report(),null,2)],{type:'application/json'}));const a=document.createElement('a');a.href=u;a.download='SystemPulse-Diagnoza-AUTO.json';a.click();setTimeout(()=>URL.revokeObjectURL(u),1000);};
$('[data-pdf]').onclick=()=>{if(rows.length)root.spReports132?.offer('Diagnoza-AUTO',report());};
b.onclick=()=>{if(!d.open)d.showModal();};$('[data-close]').onclick=()=>{if(!running)d.close();};d.addEventListener('cancel',e=>{if(running)e.preventDefault();});render();
})(typeof window==='undefined'?null:window);
