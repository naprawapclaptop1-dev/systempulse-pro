(function(root){'use strict';
const catalog=Object.freeze([
['auto','Serwis','Automatyczna diagnostyka','Uruchamia istniejącą automatyczną diagnostykę.'],
['service115','Serwis','Panel serwisowy','Wyniki i narzędzia serwisowe.'],
['hardware140','Sprzęt','Inwentaryzacja sprzętu','Identyfikacja podzespołów i danych urządzeń.'],
['security139','System','Zabezpieczenia','Stan zabezpieczeń i szyfrowania Windows.'],
['gpu138','GPU','Informacje o kartach','Identyfikacja układów graficznych i sterowników.'],
['crash','System','Awarie','Przegląd informacji o awariach.'],
['storage144','Dyski','Magazyn danych','Informacje o urządzeniach pamięci masowej.'],
['advisor115','Serwis','Doradca','Lokalne wskazówki diagnostyczne.'],
['ai121','Serwis','Asystent AI','Istniejący moduł AI z własnymi ustawieniami i zgodą.'],
['native-gpu115','GPU','Test natywny GPU','Natywne testy dostępne w danej instalacji.'],
['process115','System','Procesy','Informacje o uruchomionych procesach.'],
['fps120','GPU','Pomiar FPS','Pomiar obsługiwanych aplikacji.'],
['rescue115','System','Narzędzia ratunkowe','Dostęp do funkcji ratunkowych.'],
['sources','Monitoring','Źródła czujników','Informacje o dostępnych źródłach danych.'],
['history','Monitoring','Historia','Przegląd historii pomiarów.'],
['alarms','Monitoring','Alarmy','Ustawienia powiadomień o temperaturach.'],
['clock','Monitoring','Taktowania','Analiza parametrów pracy podzespołów.'],
['health','Monitoring','Kondycja','Ocena dostępnych danych diagnostycznych.'],
['smart','Dyski','SMART','Odczyt danych kondycji dysków.'],
['benchmark','Testy','Benchmark ogólny','Narzędzia pomiaru wydajności.'],
['cpu145','Testy','Procesor','Diagnostyka i testy CPU.'],
['benchmark-gpu','GPU','Benchmark GPU 3D','15 scen, testy HD–4K, obciążenie, piksele, tekstury i możliwości WebGL.'],
['benchmark-ram','Testy','Pamięć RAM','Testy pamięci operacyjnej.'],
['benchmark-disk','Dyski','Benchmark dysku','Pomiary wydajności wybranego dysku.'],
['benchmark-vram','GPU','Pamięć graficzna','Ograniczone testy VRAM.'],
['stability','Testy','Stabilność','Testy stabilności podzespołów.'],
['fans124','Monitoring','Wentylatory','Odczyt dostępnych czujników chłodzenia.'],
['power','Monitoring','Zasilanie','Dane o zasilaniu i energii.'],
['windows-repair','System','Naprawa Windows','Dostęp do istniejących procedur naprawczych.'],
['drivers','System','Sterowniki','Informacje diagnostyczne o sterownikach.'],
['windows-update','System','Windows Update','Diagnostyka aktualizacji Windows.'],
['usb','Urządzenia','USB','Lista urządzeń USB.'],
['network','Sieć','Karta sieciowa','Dane interfejsów sieciowych.'],
['router','Sieć','Router','Informacje o połączeniu z routerem.'],
['internet','Sieć','Internet','Diagnostyka połączenia internetowego.'],
['speed','Sieć','Prędkość internetu','Pomiar połączenia w obsługiwanym trybie.'],
['audio','Urządzenia','Dźwięk','Diagnostyka urządzeń audio.'],
['display','Urządzenia','Ekran','Test obrazu i wyświetlacza.'],
['monitor-edid','Urządzenia','Matryca / EDID','Identyfikacja dostępnych danych wyświetlacza.'],
['bluetooth','Urządzenia','Bluetooth','Diagnostyka dostępnych urządzeń Bluetooth.'],
['battery','Urządzenia','Bateria','Informacje o akumulatorze.'],
['microphone','Urządzenia','Mikrofon','Test dostępnych wejść audio.'],
['camera','Urządzenia','Kamera','Test kamery.'],
['refresh','Urządzenia','Odświeżanie','Kontrola odświeżania wyświetlacza.'],
['keyboard','Urządzenia','Klawiatura','Test klawiszy.'],
['pointer','Urządzenia','Wskaźnik / touchpad','Test działania urządzenia wskazującego.'],
['report','Serwis','Raporty','Eksport wyników diagnostycznych.']
].map(([id,group,name,description])=>Object.freeze({id,group,name,description})));
function norm(s){return String(s??'').toLocaleLowerCase('pl').normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/ł/g,'l');}
function moduleState(id,buttons){const found=buttons.filter(b=>b.dataset.spToolId===id);return found.length!==1?'missing':found[0].disabled?'disabled':'present';}
function filterCatalog(query,group='all',state='all',buttons=[]){const words=norm(query).trim().split(/\s+/).filter(Boolean);return catalog.filter(x=>(group==='all'||group===x.group)&&(state==='all'||state===moduleState(x.id,buttons))&&words.every(word=>norm([x.id,x.group,x.name,x.description].join(' ')).includes(word)));}
const prefKey170='sp-addons-preferences170';
const catalogIds=new Set(catalog.map(x=>x.id));
function preferences170(raw){
 const valid=x=>Array.isArray(x)?[...new Set(x.filter(id=>catalogIds.has(id)))]:[];
 try{const p=typeof raw==='string'?JSON.parse(raw):raw;return {favorites:valid(p?.favorites),recent:valid(p?.recent).slice(0,12)};}catch{return {favorites:[],recent:[]};}
}
function toggleFavorite170(p,id){const x=preferences170(p);if(!catalogIds.has(id))return x;return {...x,favorites:x.favorites.includes(id)?x.favorites.filter(v=>v!==id):[...x.favorites,id]};}
function rememberRecent170(p,id){const x=preferences170(p);return catalogIds.has(id)?{...x,recent:[id,...x.recent.filter(v=>v!==id)].slice(0,12)}:x;}
function visibleCatalog170(rows,mode,p){const x=preferences170(p);if(mode==='favorite')return rows.filter(r=>x.favorites.includes(r.id));if(mode==='recent')return x.recent.map(id=>rows.find(r=>r.id===id)).filter(Boolean);return rows;}
function exportCatalog170(rows,buttons,p){return rows.map(r=>({...r,status:({'present':'Przycisk dostępny','disabled':'Niedostępny','missing':'Brak lub duplikat'})[moduleState(r.id,buttons)],favorite:p.favorites.includes(r.id),recent:p.recent.includes(r.id)?p.recent.indexOf(r.id)+1:null}));}
function filterExcel170(rows,query='',from='',to=''){const q=norm(query).trim().split(/\s+/).filter(Boolean);return rows.filter(r=>q.every(t=>norm(r.name+' '+(r.schema||'')).includes(t))&&(!from||(r.time&&r.time.slice(0,10)>=from))&&(!to||(r.time&&r.time.slice(0,10)<=to)));}
if(typeof module!=='undefined')module.exports={catalog,moduleState,filterCatalog,preferences170,toggleFavorite170,rememberRecent170,visibleCatalog170,exportCatalog170,filterExcel170};
if(!root?.chrome?.webview)return;
const bar=document.querySelector('#sp-tools071 .sp-tool-list150');if(!bar)return;
const make=(tag,txt)=>{const e=document.createElement(tag);if(txt!==undefined)e.textContent=txt;return e;};
const open=make('button','Portal dodatków');open.type='button';bar.append(open);
const d=make('dialog');d.className='sp-bench076 sp-addons169';d.setAttribute('aria-label','Portal dodatków SystemPulse Pro');
const head=make('h2','Portal dodatków');const note=make('p','Moduły wchodzą w skład programu. Dostępny przycisk nie oznacza potwierdzonej obsługi sprzętu. Testy i naprawy mają własne wymagania oraz potwierdzenia.');
const filters=make('div');filters.className='sp-addons-filters169';
const search=make('input');search.type='search';search.placeholder='Szukaj dodatku';search.setAttribute('aria-label','Szukaj dodatku');
const category=make('select');category.setAttribute('aria-label','Kategoria');const state=make('select');state.setAttribute('aria-label','Dostępność');
function option(parent,value,label){const o=make('option',label);o.value=value;parent.append(o);}
option(category,'all','Wszystkie kategorie');for(const g of [...new Set(catalog.map(x=>x.group))].sort())option(category,g,g);
for(const [v,t] of [['all','Wszystkie stany'],['present','Przycisk dostępny'],['disabled','Niedostępny'],['missing','Brak lub duplikat']])option(state,v,t);
const mode=make('select');mode.setAttribute('aria-label','Lista dodatków');for(const [v,t] of [['all','Wszystkie dodatki'],['favorite','Ulubione'],['recent','Ostatnio otwierane']])option(mode,v,t);
const nativePrefs175=root.__SP_PORTAL_PREFS_175__,nativeBridge175=!!nativePrefs175&&typeof root.chrome.webview.postMessage==='function';
let prefs=preferences170(null),persistent=true,legacyAvailable=false,saveId175=0,saveState175='';
try{const raw=root.localStorage.getItem(prefKey170);prefs=preferences170(raw);legacyAvailable=!!raw;}catch{persistent=false;}
if(nativeBridge175&&nativePrefs175.state==='loaded'){prefs=preferences170(nativePrefs175.value);saveState175='native';}
else if(nativeBridge175&&nativePrefs175.state==='error'){saveState175='read-error';}
function savePrefs(){
 try{root.localStorage.setItem(prefKey170,JSON.stringify(prefs));persistent=true;}catch{persistent=false;}
 if(nativeBridge175){
  const id=++saveId175;saveState175='pending';
  try{root.chrome.webview.postMessage('portal-prefs175:save:'+id+':'+JSON.stringify(prefs));}
  catch{saveState175='error';}
 }
}
function preferenceStatus175(){
 if(saveState175==='native')return ' · Ustawienia zapisane na komputerze';
 if(saveState175==='pending')return ' · Zapisywanie ustawień…';
 if(saveState175==='error'||saveState175==='read-error')return persistent?' · Zapis/odczyt Windows niepotwierdzony; zapis lokalny przeglądarki':' · Ustawienia tylko w sesji';
 return persistent?'':' · Zapis ustawień niedostępny; dane tylko w sesji.';
}
const refresh=make('button','Odśwież');refresh.type='button';const close=make('button','Zamknij');close.type='button';
const catalogExcel=make('button','Eksport katalogu XLSX');catalogExcel.type='button';const fullReport=make('button','Raport dostępności');fullReport.type='button';
const goExcel=make('button','Portal Excel');goExcel.type='button';
const reset=make('button','Wyczyść filtry');reset.type='button';
const favQuick=make('button','Moje ulubione'),recentQuick=make('button','Ostatnio używane');
favQuick.type=recentQuick.type='button';
filters.append(search,category,state,mode,refresh,reset,goExcel,catalogExcel,fullReport,close,favQuick,recentQuick);
const status=make('p');status.setAttribute('role','status');const list=make('div');list.className='sp-addons-grid169';
function buttons(){return [...bar.querySelectorAll('button[data-sp-tool-id]')];}
function visibleCatalog(){return visibleCatalog170(filterCatalog(search.value,category.value,state.value,buttons()),mode.value,prefs);}
function render(){
 const actual=buttons(),rows=visibleCatalog();list.replaceChildren();
 const count={present:0,disabled:0,missing:0};for(const item of catalog)count[moduleState(item.id,actual)]++;
 status.textContent=rows.length+' / '+catalog.length+' dodatków · Dostępne: '+count.present+' · Niedostępne: '+count.disabled+' · Brak/duplikat: '+count.missing+' · Ulubione: '+prefs.favorites.length+preferenceStatus175();
 favQuick.setAttribute('aria-pressed',String(mode.value==='favorite'));recentQuick.setAttribute('aria-pressed',String(mode.value==='recent'));
 catalogExcel.disabled=!rows.length||!root.spReports132?.excelExportCatalog;fullReport.disabled=!rows.length||!root.spReports132?.offer;
 for(const item of rows){
  const card=make('article');const title=make('h3',item.name),group=make('small',item.group),description=make('p',item.description),s=moduleState(item.id,actual);
  const indicator=make('p',({present:'Przycisk dostępny',disabled:'Niedostępny w tej chwili',missing:'Brak lub duplikat przycisku'})[s]);indicator.className='sp-addons-state169';indicator.dataset.state=s;
  const launch=make('button','Otwórz moduł');launch.type='button';launch.disabled=s!=='present';
  launch.onclick=()=>{const current=buttons();if(moduleState(item.id,current)!=='present'){render();return;}const target=current.find(b=>b.dataset.spToolId===item.id);prefs=rememberRecent170(prefs,item.id);savePrefs();d.close();target.click();};
  const favorite=make('button',prefs.favorites.includes(item.id)?'Usuń z ulubionych':'Dodaj do ulubionych');favorite.type='button';favorite.setAttribute('aria-pressed',String(prefs.favorites.includes(item.id)));favorite.onclick=()=>{prefs=toggleFavorite170(prefs,item.id);savePrefs();render();};
  card.append(group,title,description,indicator,favorite,launch);list.append(card);
 }
 if(!rows.length)list.append(make('p','Brak dodatków spełniających filtry. Użyj przycisku Wyczyść filtry, aby wrócić do pełnej listy.'));
}
catalogExcel.onclick=()=>{const rows=exportCatalog170(visibleCatalog(),buttons(),prefs);try{root.spReports132.excelExportCatalog(rows);status.textContent='Przekazano katalog '+rows.length+' dodatków do zapisania jako XLSX.';}catch(e){status.textContent='Błąd eksportu: '+e.message;}};
fullReport.onclick=()=>{const rows=exportCatalog170(visibleCatalog(),buttons(),prefs);if(!rows.length)return;d.close();root.spReports132.offer('Portal-dodatkow',{schema:'systempulse-addon-catalog-v1',timestamp:new Date().toISOString(),scope:'Dostępność przycisku, nie sprawność sprzętu',results:rows},false);};
search.addEventListener('input',render);category.onchange=state.onchange=mode.onchange=refresh.onclick=render;close.onclick=()=>d.close();
reset.onclick=()=>{search.value='';category.value=state.value=mode.value='all';render();};
function quick175(value){search.value='';category.value=state.value='all';mode.value=value;render();}
favQuick.onclick=()=>quick175('favorite');recentQuick.onclick=()=>quick175('recent');
open.onclick=()=>{render();if(!d.open)d.showModal();};d.append(head,note,filters,status,list);document.body.append(d);
root.chrome.webview.addEventListener?.('message',e=>{
 if(typeof e.data!=='string')return;
 const ack=/^portal-prefs175:ack:(\d+):(ok|error)$/.exec(e.data);
 if(!ack||Number(ack[1])!==saveId175)return;
 saveState175=ack[2]==='ok'?'native':'error';
 if(d.open)render();
});
// Migrate existing browser preferences only when there is no native file.
if(nativeBridge175&&nativePrefs175.state==='missing'&&legacyAvailable)savePrefs();
// Separate Excel portal reads saved result metadata only; no new tests or history writes.
const excelOpen=make('button','Portal Excel');excelOpen.type='button';bar.append(excelOpen);
const ex=make('dialog');ex.className='sp-bench076 sp-addons169 sp-excel170';ex.setAttribute('aria-label','Portal Excel');
const exHead=make('h2','Portal Excel — zapisane wyniki');
const exNote=make('p','Wybierz zapisane przebiegi. Skoroszyt XLSX ma indeks i osobny arkusz każdego testu. Maksymalnie 100 przebiegów na plik; większą historię podziel na partie. Portal nie wykonuje testów.');
const exFilters=make('div');exFilters.className='sp-addons-filters169';
const exSearch=make('input');exSearch.type='search';exSearch.placeholder='Szukaj testu lub formatu';exSearch.setAttribute('aria-label','Szukaj testu');
const from=make('input');from.type='date';from.setAttribute('aria-label','Data od UTC');const to=make('input');to.type='date';to.setAttribute('aria-label','Data do UTC');
const fromLabel=make('label','Od (UTC) ');fromLabel.append(from);const toLabel=make('label','Do (UTC) ');toLabel.append(to);
const exRefresh=make('button','Odśwież'),all=make('button','Zaznacz wyniki filtra'),none=make('button','Wyczyść wybór'),exDownload=make('button','Pobierz XLSX'),exClose=make('button','Zamknij');
const compareButton=make('button','Porównaj 2 wyniki');compareButton.type='button';
const trendButton=make('button','Trendy i wykresy');trendButton.type='button';
for(const b of [exRefresh,all,none,exDownload,exClose])b.type='button';
const backCatalog=make('button','Wróć do portalu dodatków');backCatalog.type='button';
exFilters.append(exSearch,fromLabel,toLabel,exRefresh,all,none,exDownload,compareButton,trendButton,backCatalog,exClose);
const exStatus=make('p');exStatus.setAttribute('role','status');
const tableBox=make('div');tableBox.className='sp-excel-table170';
const pages=make('div');pages.className='sp-addons-filters169';const previous=make('button','Poprzednia'),next=make('button','Następna'),pageLabel=make('span');previous.type=next.type='button';pages.append(previous,pageLabel,next);
let selected=new Set(),page=0;const pageSize=50,limit=100;
function inventory(){return root.spReports132?.excelIndex?.()||{ready:false,status:'Moduł raportów niedostępny.',runs:[]};}
function activeRows(data){return filterExcel170(data.runs,exSearch.value,from.value,to.value).slice().reverse();}
function renderExcel(message=''){
 const data=inventory(),known=new Set(data.runs.map(r=>r.id));selected=new Set([...selected].filter(id=>known.has(id)));
 const rows=activeRows(data);page=Math.min(page,Math.max(0,Math.ceil(rows.length/pageSize)-1));
 const portion=rows.slice(page*pageSize,(page+1)*pageSize);tableBox.replaceChildren();
 const table=make('table'),thead=make('thead'),tbody=make('tbody'),header=make('tr');
 for(const name of ['Wybór','Test','Data UTC','Format','Pobierz'])header.append(make('th',name));thead.append(header);
 for(const r of portion){
  const tr=make('tr'),cell=make('td'),check=make('input');check.type='checkbox';check.checked=selected.has(r.id);check.disabled=!data.ready;check.setAttribute('aria-label','Wybierz '+r.name+' '+(r.time||'bez daty'));
  check.onchange=()=>{if(check.checked&&selected.size>=limit){renderExcel('Limit 100 wyników.');return;}if(check.checked)selected.add(r.id);else selected.delete(r.id);renderExcel();};cell.append(check);tr.append(cell,make('td',r.name),make('td',r.time||'Data nieznana'),make('td',r.schema||'Brak oznaczenia'));
  const exportCell=make('td'),one=make('button','XLSX');one.type='button';one.disabled=!data.ready;one.setAttribute('aria-label','Pobierz XLSX: '+r.name);one.onclick=()=>downloadExcel([r.id]);const detail=make('button','Podgląd');detail.type='button';detail.disabled=!data.ready||!root.spReports132?.excelPreview;detail.setAttribute('aria-label','Podgląd: '+r.name);detail.onclick=()=>openDetail171(r.id);exportCell.append(detail,one);tr.append(exportCell);tbody.append(tr);
 }
 table.append(thead,tbody);tableBox.append(table);if(!rows.length)tableBox.append(make('p','Brak zapisanych wyników pasujących do filtra.'));
 pageLabel.textContent='Strona '+(page+1)+' / '+Math.max(1,Math.ceil(rows.length/pageSize));previous.disabled=page===0;next.disabled=(page+1)*pageSize>=rows.length;
 exDownload.disabled=!data.ready||!selected.size;const pair=data.runs.filter(r=>selected.has(r.id));compareButton.disabled=!data.ready||pair.length!==2||pair[0].name!==pair[1].name||!root.spReports132?.excelComparePreview;all.disabled=!data.ready||!rows.length;none.disabled=!selected.size;trendButton.disabled=!data.ready||!(selected.size||rows.length)||!root.spReports132?.excelTrends;
 exStatus.textContent=rows.length+' / '+data.runs.length+' wyników · Wybrano '+selected.size+' / '+limit+' (również poza filtrem). '+data.status+(message?' '+message:'');
}
function downloadExcel(ids){try{root.spReports132.excelExportRuns(ids);renderExcel('Przekazano XLSX do zapisania.');}catch(e){renderExcel('Błąd: '+e.message);}}
all.onclick=()=>{const data=inventory();if(!data.ready)return;const ids=new Set([...selected,...activeRows(data).map(r=>r.id)]);if(ids.size>limit){renderExcel('Za dużo wyników — zawęź filtr lub wybierz część ręcznie.');return;}selected=ids;renderExcel();};
none.onclick=()=>{selected.clear();renderExcel();};exDownload.onclick=()=>downloadExcel([...selected]);exClose.onclick=()=>ex.close();exRefresh.onclick=()=>renderExcel();previous.onclick=()=>{page=Math.max(0,page-1);renderExcel();};next.onclick=()=>{page++;renderExcel();};
const refilter=()=>{page=0;renderExcel();};exSearch.addEventListener('input',refilter);from.onchange=to.onchange=refilter;
excelOpen.onclick=()=>{renderExcel();if(!ex.open)ex.showModal();};goExcel.onclick=()=>{d.close();excelOpen.click();};backCatalog.onclick=()=>{ex.close();open.click();};ex.append(exHead,exNote,exFilters,exStatus,tableBox,pages);document.body.append(ex);
// The reports module subscribes first. Refresh after a native history response,
// only while Excel is open; keep selection, filters and detail dialogs intact.
root.chrome.webview.addEventListener?.('message',e=>{
 if(ex.open&&typeof e.data==='string'&&/^history135:(loaded|saved|error):/.test(e.data))renderExcel();
});

// Independent preview dialog: keep the current selection on return.
const detailDialog=make('dialog');detailDialog.className='sp-bench076 sp-addons169 sp-excel170';detailDialog.setAttribute('aria-label','Podgląd i porównanie Excel');
const detailTitle=make('h2','Podgląd wyniku'),detailInfo=make('p'),detailStatus=make('p');detailStatus.setAttribute('role','status');
const detailFilters=make('div');detailFilters.className='sp-addons-filters169';
const part=make('select');part.setAttribute('aria-label','Sekcja podzespołu');
const savePart=make('button','Pobierz sekcję XLSX'),saveFull=make('button','Pobierz pełny XLSX'),detailPrev=make('button','Poprzednia'),detailNext=make('button','Następna'),detailClose=make('button','Wróć do portalu Excel');
for(const b of [savePart,saveFull,detailPrev,detailNext,detailClose])b.type='button';
detailFilters.append(part,savePart,saveFull,detailPrev,detailNext,detailClose);
const detailTable=make('div');detailTable.className='sp-excel-table170';
detailDialog.append(detailTitle,detailInfo,detailFilters,detailStatus,detailTable);document.body.append(detailDialog);
let detailState=null;
function refreshDetail171(message=''){
 if(!detailState)return;
 try{
  const cmp=detailState.kind==='compare',api=root.spReports132;
  const r=cmp?api.excelComparePreview(detailState.ids,detailState.offset):api.excelPreview(detailState.id,detailState.index,detailState.offset);
  detailState.offset=r.offset;
  detailTitle.textContent=(cmp?'Porównanie — ':'Podgląd — ')+r.name;
  detailInfo.textContent=cmp?'A: '+(r.a||'Data nieznana')+' · B: '+(r.b||'Data nieznana')+' · '+r.note+' · Porównywalne liczbowo: '+r.summary.comparable+' / '+r.summary.total+' · Zmienione: '+r.summary.changed+'. Różnica nie jest automatyczną oceną sprawności.':'Data pomiaru UTC: '+(r.time||'Data nieznana')+'. Podgląd nie skraca eksportowanych danych.';
  part.hidden=savePart.hidden=cmp;
  if(!cmp){part.replaceChildren();r.sections.forEach((s,i)=>option(part,String(i),s.title+' ('+s.rows+')'));part.value=String(r.index);}
  savePart.disabled=cmp||!api.excelExportSection;saveFull.disabled=cmp?!api.excelExportComparison:!api.excelExportRuns;saveFull.textContent=cmp?'Pobierz porównanie XLSX':'Pobierz pełny XLSX';
  const table=make('table'),thead=make('thead'),tbody=make('tbody'),header=make('tr');r.header.forEach(v=>header.append(make('th',v)));thead.append(header);
  for(const row of r.rows){const tr=make('tr');row.forEach(v=>tr.append(make('td',v)));tbody.append(tr);}
  table.append(thead,tbody);detailTable.replaceChildren(table);
  detailPrev.disabled=r.offset===0;detailNext.disabled=r.offset+r.rows.length>=r.total;
  detailStatus.textContent=(r.total?'Pozycje '+(r.offset+1)+'–'+(r.offset+r.rows.length)+' / '+r.total:'Brak pozycji')+(message?' · '+message:'');
 }catch(e){detailTable.replaceChildren();detailInfo.textContent='';detailStatus.textContent='Błąd: '+e.message;part.disabled=savePart.disabled=saveFull.disabled=detailPrev.disabled=detailNext.disabled=true;}
}
function openDetail171(id){detailState={kind:'single',id,index:0,offset:0};part.disabled=false;refreshDetail171();if(!detailDialog.open)detailDialog.showModal();}
compareButton.onclick=()=>{if(compareButton.disabled)return;detailState={kind:'compare',ids:[...selected],offset:0};part.disabled=false;refreshDetail171();if(!detailDialog.open)detailDialog.showModal();};
part.onchange=()=>{if(detailState?.kind==='single'){detailState.index=Number(part.value);detailState.offset=0;refreshDetail171();}};
detailPrev.onclick=()=>{if(detailState){detailState.offset=Math.max(0,detailState.offset-100);refreshDetail171();}};
detailNext.onclick=()=>{if(detailState){detailState.offset+=100;refreshDetail171();}};
savePart.onclick=()=>{if(detailState?.kind==='single'&&!savePart.disabled)try{root.spReports132.excelExportSection(detailState.id,detailState.index);refreshDetail171('Przekazano sekcję do zapisania.');}catch(e){detailStatus.textContent='Błąd eksportu: '+e.message;}};
saveFull.onclick=()=>{if(detailState&&!saveFull.disabled)try{if(detailState.kind==='compare')root.spReports132.excelExportComparison(detailState.ids);else root.spReports132.excelExportRuns([detailState.id]);refreshDetail171('Przekazano XLSX do zapisania.');}catch(e){detailStatus.textContent='Błąd eksportu: '+e.message;}};
detailClose.onclick=()=>{detailDialog.close();renderExcel();};


// Restored trend view from FIX172: selected results, or the current filter.
const trendDialog=make('dialog');trendDialog.className='sp-bench076 sp-addons169 sp-excel170';trendDialog.setAttribute('aria-label','Trendy Excel');
const trendTitle=make('h2','Trendy i wykresy — Portal Excel'),trendScope=make('p'),trendInfo=make('p'),trendStatus=make('p');trendStatus.setAttribute('role','status');
const trendFilters=make('div');trendFilters.className='sp-addons-filters169';
const trendSelect=make('select');trendSelect.setAttribute('aria-label','Seria pomiarów');
const trendSave=make('button','Pobierz XLSX z wykresem'),trendClose=make('button','Wróć do portalu Excel');trendSave.type=trendClose.type='button';trendFilters.append(trendSelect,trendSave,trendClose);
const graph=make('canvas');graph.width=950;graph.height=320;graph.className='sp-trend172';graph.setAttribute('aria-label','Wykres zapisanych pomiarów w czasie UTC');
const trendTable=make('div');trendTable.className='sp-excel-table170';
trendDialog.append(trendTitle,trendScope,trendFilters,trendInfo,graph,trendStatus,trendTable);document.body.append(trendDialog);
let trendState=null;
function chart172(series){
 const ctx=graph.getContext?.('2d');if(!ctx)return;
 const W=graph.width,H=graph.height;ctx.clearRect(0,0,W,H);ctx.fillStyle='#102236';ctx.fillRect(0,0,W,H);
 const pts=series?.points?.slice(-120)||[];if(!pts.length)return;
 const minT=Date.parse(pts[0].date),maxT=Date.parse(pts.at(-1).date),values=pts.map(p=>p.value);
 const factor=Math.max(1,...values.map(v=>Math.abs(v))),scaled=values.map(v=>v/factor);
 const low=Math.min(...scaled),high=Math.max(...scaled),pad=low===high?Math.max(.05*Math.abs(low),.01):(high-low)*.08;
 const ymin=low-pad,ymax=high+pad,left=105,right=W-28,top=22,bottom=H-62;
 const x=p=>minT===maxT?(left+right)/2:left+(Date.parse(p.date)-minT)/(maxT-minT)*(right-left);
 const y=v=>bottom-(v/factor-ymin)/(ymax-ymin)*(bottom-top);
 ctx.font='14px Segoe UI, sans-serif';ctx.fillStyle='#d5e6f4';ctx.strokeStyle='#39546b';ctx.lineWidth=1;
 for(let i=0;i<5;i++){const value=ymin+(ymax-ymin)*i/4,py=bottom-(bottom-top)*i/4;ctx.beginPath();ctx.moveTo(left,py);ctx.lineTo(right,py);ctx.stroke();const raw=value*factor;if(Number.isFinite(raw))ctx.fillText(String(Number(raw.toPrecision(5))),8,py+5);}
 ctx.strokeStyle='#55d8ed';ctx.lineWidth=2.5;ctx.beginPath();pts.forEach((p,i)=>{if(!i)ctx.moveTo(x(p),y(p.value));else ctx.lineTo(x(p),y(p.value));});ctx.stroke();
 ctx.fillStyle='#73e6f7';for(const p of pts){ctx.beginPath();ctx.arc(x(p),y(p.value),3.7,0,Math.PI*2);ctx.fill();}
 ctx.fillStyle='#d5e6f4';ctx.fillText(pts[0].date.slice(0,16).replace('T',' '),left,H-20);const last=pts.at(-1).date.slice(0,16).replace('T',' ');if(pts.length>1)ctx.fillText(last,right-ctx.measureText(last).width,H-20);
}
function series172(){return trendState?.report.rows[Number(trendSelect.value)];}
function renderTrend172(message=''){
 const r=series172();trendSave.disabled=!r||!root.spReports132?.excelExportTrend;trendTable.replaceChildren();chart172(r);
 if(!r){trendInfo.textContent='Brak porównywalnych zapisanych pomiarów w tym zakresie.';trendStatus.textContent=message;return;}
 const values=r.points.map(p=>p.value),min=values.reduce((a,b)=>Math.min(a,b),Infinity),max=values.reduce((a,b)=>Math.max(a,b),-Infinity);
 trendInfo.textContent=r.name+' · '+r.points.length+' punktów · min '+min+' / max '+max+' / ostatni '+r.last+' '+r.unit+' · zmiana: '+(r.delta===null?'N/D':r.delta+' '+r.unit)+'. '+r.note+(r.warning?' '+r.warning:'')+(r.conflicts?' Pominięte sprzeczne daty: '+r.conflicts+'.':'');
 trendStatus.textContent='Wykres: do 120 ostatnich punktów; tabela: do 50. XLSX zawiera wszystkie punkty i edytowalny wykres. '+message;
 const tbl=make('table'),thead=make('thead'),tbody=make('tbody'),h=make('tr');h.append(make('th','Data UTC'),make('th','Wartość ('+r.unit+')'));thead.append(h);
 for(const p of r.points.slice(-50)){const tr=make('tr');tr.append(make('td',p.date),make('td',String(p.value)));tbody.append(tr);}tbl.append(thead,tbody);trendTable.append(tbl);
}
trendButton.onclick=()=>{
 const data=inventory(),ids=selected.size?[...selected]:activeRows(data).map(r=>r.id);
 if(!data.ready||!ids.length||ids.length>limit){renderExcel('Wybierz od 1 do 100 przebiegów do analizy trendu.');return;}
 try{const report=root.spReports132.excelTrends(ids);trendState={ids,report};trendSelect.replaceChildren();report.rows.forEach((r,i)=>option(trendSelect,String(i),r.name+' ('+r.unit+')'));trendSelect.value='0';trendSelect.disabled=!report.rows.length;trendScope.textContent=(selected.size?'Zaznaczone przebiegi (również poza filtrem): ':'Wyniki aktualnego filtra: ')+ids.length+'. '+report.scope;renderTrend172();if(!trendDialog.open)trendDialog.showModal();}
 catch(e){renderExcel('Błąd trendów: '+e.message);}
};
trendSelect.onchange=()=>renderTrend172();trendClose.onclick=()=>trendDialog.close();
trendSave.onclick=()=>{const r=series172();if(!r)return;try{root.spReports132.excelExportTrend(trendState.ids,r.id);renderTrend172('Przekazano XLSX do zapisania.');}catch(e){trendStatus.textContent='Błąd eksportu: '+e.message;}};
// Native companion calls only this entry point. Do not cover an open test,
 // report, permission dialog or another modal.
 root.spPortal175={open:()=>{
  if(d.open)return true;
  if(document.querySelector('dialog[open]'))return false;
  open.click();
  return d.open;
 },openExcel:()=>{
  if(ex.open)return true;
  // Wait for any test, detail, consent or update window to close.
  if(document.querySelector('dialog[open]'))return false;
  excelOpen.click();
  return ex.open;
 }};
})(typeof window==='undefined'?null:window);
