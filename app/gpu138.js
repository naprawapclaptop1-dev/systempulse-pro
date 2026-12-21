(function(root){'use strict';
const arr=v=>Array.isArray(v)?v:[],text=v=>v===null||v===undefined||v===''?'N/D':String(v);
const validLuid=v=>typeof v==='string'&&/^[0-9A-Fa-f]{8}:[0-9A-Fa-f]{8}$/.test(v);
const bytes=v=>Number.isSafeInteger(v)&&v>=0;
function inventory(r){
 if(r?.schema!=='systempulse-gpu-inventory-v1'||!Array.isArray(r.rows)||!Array.isArray(r.dxgi)||!Array.isArray(r.errors)||r.rows.some(x=>!x||typeof x.id!=='string'||!x.id||typeof x.name!=='string')||r.dxgi.some(x=>!x||!validLuid(x.adapterLuid)||typeof x.name!=='string'||typeof x.software!=='boolean'||typeof x.remote!=='boolean'))return null;
 const eligible=r.dxgi.filter(x=>!x.software&&!x.remote&&r.dxgi.filter(y=>y.adapterLuid.toUpperCase()===x.adapterLuid.toUpperCase()).length===1);
 return {pnp:r.rows,dxgi:r.dxgi,eligible,present:r.rows.filter(x=>x.present===true).length,unknown:r.rows.filter(x=>x.present!==true).length,partial:![r.setupComplete,r.wmiComplete,r.pnpWmiComplete,r.dxgiComplete].every(v=>v===true)||r.errors.length>0};
}
function memory(v){return bytes(v)?(v/1048576).toLocaleString('pl-PL',{maximumFractionDigits:1})+' MiB':'N/D';}
// FIX160: interpret inventory without guessing physical VRAM or sensor availability.
function gpuHealth(r){
 const inv=inventory(r);if(!inv)return null;
 const vendors=[...new Set(inv.eligible.map(x=>String(x.vendorId||'').toUpperCase()).filter(x=>/^[0-9A-F]{4}$/.test(x)))];
 return {multipleAdapters:inv.eligible.length>1,vendors,partial:inv.partial,devices:inv.pnp.map(x=>({name:x.name,id:x.id,status:x.present!==true?'unknown':!Number.isInteger(x.code)?'unknown':x.code===0?'ok':x.code===22?'disabled':x.code===28?'driver-missing':'pnp-error',code:Number.isInteger(x.code)?x.code:null})),adapters:inv.eligible.map(x=>({name:x.name,luid:x.adapterLuid,dedicatedBytes:bytes(x.dedicatedBytes)?x.dedicatedBytes:null,sharedBytes:bytes(x.sharedBytes)?x.sharedBytes:null}))};
}
function resultFor(r,luid,kind){
 if(!r||!validLuid(luid)||!validLuid(r.adapterLuid)||r.adapterLuid.toUpperCase()!==luid.toUpperCase())return null;
 if(kind==='d3d12'){
  if(r.schema!=='systempulse-d3d12-copy-v1'||r.complete!==true||r.bytes!==8388608||!Array.isArray(r.copyMs)||r.copyMs.length!==3||!r.copyMs.every(x=>Number.isFinite(x)&&x>0)||!Number.isSafeInteger(r.errors)||r.errors<0||!Array.isArray(r.roundErrors)||r.roundErrors.length!==4||!r.roundErrors.every(x=>Number.isInteger(x)&&x>=0&&x<=8388608)||r.roundErrors.reduce((x,y)=>x+y,0)!==r.errors)return null;
  return {complete:true,errors:r.errors,median:[...r.copyMs].sort((a,b)=>a-b)[1]};
 }
 if(!['probe','copy'].includes(kind)||r.schema!=='systempulse-native-gpu-v1'||!Array.isArray(r.rows)||!Array.isArray(r.copyMs))return null;
 const completed=kind==='copy'&&r.complete===true&&r.copyMs.length===5&&r.copyMs.every(x=>Number.isFinite(x)&&x>0)&&Number.isSafeInteger(r.errors)&&r.errors>=0;
 return {complete:completed,errors:completed?r.errors:null,median:completed?[...r.copyMs].sort((a,b)=>a-b)[2]:null};
}
if(typeof module!=='undefined')module.exports={inventory,memory,validLuid,resultFor,gpuHealth};
if(!root?.chrome?.webview)return;
const bridge=root.chrome.webview,bar=document.getElementById('sp-tools071');if(!bar)return;
const btn=document.createElement('button');btn.type='button';btn.dataset.spTool='true';btn.dataset.spToolId='gpu-inventory138';btn.textContent='Wszystkie karty GPU';bar.append(btn);
const d=document.createElement('dialog');d.className='sp-bench076 sp-report132';
d.innerHTML='<h2>Wszystkie karty graficzne — sprzęt i DirectX</h2><p>SetupAPI wykrywa obecne kontrolery grafiki, również wyłączone lub bez pełnego sterownika. WMI uzupełnia dane. DXGI wymienia adaptery udostępnione DirectX. List nie należy sumować: mogą przedstawiać ten sam sprzęt. Brak czujnika lub sterownika oznacza N/D, nie brak karty.</p><div class="sp-smart-actions"><button data-scan138>Wykryj / odśwież wszystkie GPU</button><button data-export138 disabled>Raport kart GPU</button><button data-close138>Zamknij</button></div><p data-info138 role="status">Gotowy.</p><h3>Ocena dostępności GPU</h3><div class="sp-smart-table" data-health155></div><p>Pamięć DXGI to deklarowana pojemność, nie wynik pełnego testu VRAM. Wiele adapterów nie potwierdza automatycznie trybu hybrydowego.</p><h3>Urządzenia Windows (PnP)</h3><div class="sp-smart-table" data-pnp138></div><h3>Adaptery DirectX (DXGI)</h3><div class="sp-smart-table" data-dxgi138></div><label>Wybierz konkretną kartę do testu <select data-adapter138></select></label><div class="sp-smart-actions"><button data-probe138 disabled>Sprawdź API wybranej karty</button><button data-copy138 disabled>Test kopii D3D11</button><button data-d3d12138 disabled>Test kopii D3D12</button><button data-export-test138 disabled>Raport ostatniego testu</button></div><p data-testinfo138 role="status"></p><div class="sp-smart-table" data-result138></div><details><summary>Źródła i błędy odczytu</summary><div data-errors138></div></details>';
document.body.append(d);
const q=s=>d.querySelector(s),say=(s,v)=>q(s).textContent=text(v);
let report=null,last=null,pending=null;
function table(el,rows){el.replaceChildren();if(rows.length<=1){const p=document.createElement('p');p.textContent='Brak pozycji / odczyt niedostępny.';el.append(p);return;}const t=document.createElement('table'),h=document.createElement('thead'),b=document.createElement('tbody');rows.forEach((r,i)=>{const tr=document.createElement('tr');r.forEach(v=>{const td=document.createElement(i===0?'th':'td');td.textContent=text(v);tr.append(td);});(i===0?h:b).append(tr);});t.append(h,b);el.append(t);}
function controls(){const selected=validLuid(q('[data-adapter138]').value);q('[data-scan138]').disabled=!!pending;q('[data-adapter138]').disabled=!!pending||!selected;for(const k of ['probe','copy','d3d12'])q('[data-'+k+'138]').disabled=!!pending||!selected;q('[data-export138]').disabled=!!pending||!report;q('[data-export-test138]').disabled=!!pending||!last;}
function show(r){
 const s=inventory(r);if(!s)throw Error('Nieprawidłowy raport GPU.');
 const health=gpuHealth(r);
 table(q('[data-health155]'),[['Urządzenie','Ocena PnP','Kod'],...health.devices.map(x=>[x.name,({unknown:'N/D',ok:'Brak kodu błędu PnP',disabled:'Wyłączone', 'driver-missing':'Brak sterownika','pnp-error':'Błąd PnP'})[x.status],x.code])]);
 const old=q('[data-adapter138]').value;report=r;
 say('[data-info138]','PnP: '+s.pnp.length+' (potwierdzona obecność: '+s.present+', pozostałe: '+s.unknown+') • DXGI: '+s.dxgi.length+' • dostępne do wyboru: '+s.eligible.length+(s.partial?' • odczyt częściowy; sprawdź źródła.':' • źródła odpowiedziały.'));
 table(q('[data-pnp138]'),[['Nazwa / producent','Identyfikator i status','Sterownik / źródła','VRAM dedykowany'],...s.pnp.map(x=>[x.name+' / '+text(x.vendor),x.id+' | '+(x.present===true?'obecna':'obecność N/D')+' | '+text(x.status)+(Number.isInteger(x.code)?' | kod '+x.code:''),text(x.driver)+' | '+arr(x.sources).join(', '),memory(x.dedicatedBytes)])]);
 table(q('[data-dxgi138]'),[['Adapter','LUID / PCI','Pamięć dedykowana','Pamięć współdzielona','Powiązanie'],...s.dxgi.map(x=>[x.name+(x.software?' / programowy':x.remote?' / zdalny':''),x.adapterLuid+' | '+text(x.vendorId)+':'+text(x.deviceId),memory(x.dedicatedBytes),memory(x.sharedBytes),x.match==='unique-pci-tuple'?'Unikalny zestaw identyfikatorów PCI':x.match==='ambiguous'?'Niejednoznaczny — osobny wpis':x.match==='logical'?'Logiczny':'Brak powiązania PnP'])]);
 const sel=q('[data-adapter138]');sel.replaceChildren();for(const x of s.eligible)sel.append(new Option(x.name+' ['+x.adapterLuid+']',x.adapterLuid));if(s.eligible.some(x=>x.adapterLuid===old))sel.value=old;
 const errors=q('[data-errors138]');errors.replaceChildren();for(const x of r.errors){const p=document.createElement('p');p.textContent=text(x);errors.append(p);}if(!r.errors.length)errors.textContent='Brak zgłoszonych błędów źródeł.';
 controls();
}
function request(kind){if(pending)return;const luid=q('[data-adapter138]').value;if(kind!=='scan'&&!validLuid(luid))return;
 pending={kind,luid,name:q('[data-adapter138]').selectedOptions[0]?.textContent||'GPU'};if(kind==='scan'){report=null;q('[data-adapter138]').replaceChildren();q('[data-pnp138]').replaceChildren();q('[data-dxgi138]').replaceChildren();say('[data-info138]','Odczyt wszystkich źródeł…');}else{last=null;q('[data-result138]').replaceChildren();say('[data-testinfo138]','Test wybranej karty '+pending.name+' …');}controls();
 try{bridge.postMessage('gpu138:'+kind+(kind==='scan'?'':':'+luid));}catch(e){pending=null;controls();say('[data-info138]','Brak połączenia z hostem Windows.');}
}
btn.onclick=()=>{if(!d.open)d.showModal();if(!report&&!pending)request('scan');};q('[data-close138]').onclick=()=>d.close();
q('[data-scan138]').onclick=()=>request('scan');q('[data-adapter138]').onchange=controls;
q('[data-probe138]').onclick=()=>request('probe');
q('[data-copy138]').onclick=()=>{if(root.confirm('Uruchomić krótki test kopii D3D11 na wybranej karcie? Zamknij inne benchmarki.'))request('copy');};
q('[data-d3d12138]').onclick=()=>{if(root.confirm('Uruchomić krótki test kopii D3D12 na wybranej karcie? Zamknij inne benchmarki.'))request('d3d12');};
q('[data-export138]').onclick=()=>{if(report)root.spReports132?.offer('Inwentaryzacja-GPU',report,false,report.timestamp);};
q('[data-export-test138]').onclick=()=>{if(last)root.spReports132?.offer(last.name,last.data,false,last.time);};
bridge.addEventListener('message',e=>{
 if(!pending||typeof e.data!=='string'||!e.data.startsWith('gpu138:'))return;
 const req=pending;pending=null;
 try{
  const m=JSON.parse(e.data.slice(7));if(m.type==='error')throw Error(m.message||'Błąd odczytu');
  if(req.kind==='scan'&&m.type==='inventory'){show(m.report);root.spReports132?.remember('Inwentaryzacja-GPU',m.report,true);return;}
  if(req.kind!==m.type)throw Error('Nieoczekiwany typ odpowiedzi.');
  const result=resultFor(m.report,req.luid,req.kind);if(!result)throw Error('Niekompletny raport lub wynik z innej karty.');
  const name=(req.kind==='probe'?'API':req.kind==='copy'?'D3D11':'D3D12')+' — '+req.name;
  last={name,data:m.report,time:m.report.timestamp||new Date().toISOString()};
  root.spReports132?.remember(name,m.report,true,last.time);
  if(req.kind==='d3d12')table(q('[data-result138]'),[['Przebieg','Czas (ms)','Niezgodne bajty'],['Rozgrzewka','N/D',m.report.roundErrors[0]],...m.report.copyMs.map((v,i)=>[i+1,v,m.report.roundErrors[i+1]])]);
  else table(q('[data-result138]'),[['API','Stan','Szczegóły'],...arr(m.report.rows).map(x=>[x.api,x.status,x.detail])]);
  say('[data-testinfo138]',req.name+' • '+(req.kind==='probe'?'Sprawdzone API (Vulkan tylko loader).':result.complete?'Mediana: '+result.median.toFixed(3)+' ms, niezgodne bajty: '+result.errors+'.':'Brak pełnego wyniku kopii.')+' Wynik dotyczy tej wybranej karty i zakresu testu.');
 }catch(err){say(req.kind==='scan'?'[data-info138]':'[data-testinfo138]','Błąd: '+err.message);}finally{controls();}
});
controls();
})(typeof window==='undefined'?null:window);
