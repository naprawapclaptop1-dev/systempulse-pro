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
function filterCatalog(query,group='all',state='all',buttons=[]){return catalog.filter(x=>(group==='all'||group===x.group)&&(state==='all'||state===moduleState(x.id,buttons))&&norm([x.id,x.group,x.name,x.description].join(' ')).includes(norm(query).trim()));}
if(typeof module!=='undefined')module.exports={catalog,moduleState,filterCatalog};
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
const refresh=make('button','Odśwież');refresh.type='button';const close=make('button','Zamknij');close.type='button';filters.append(search,category,state,refresh,close);
const status=make('p');status.setAttribute('role','status');const list=make('div');list.className='sp-addons-grid169';
function buttons(){return [...bar.querySelectorAll('button[data-sp-tool-id]')];}
function render(){
 const actual=buttons(),rows=filterCatalog(search.value,category.value,state.value,actual);list.replaceChildren();
 status.textContent=rows.length+' / '+catalog.length+' dodatków · '+catalog.filter(x=>moduleState(x.id,actual)==='present').length+' z dostępnym przyciskiem';
 for(const item of rows){
  const card=make('article');const title=make('h3',item.name),group=make('small',item.group),description=make('p',item.description),s=moduleState(item.id,actual);
  const indicator=make('p',({present:'Przycisk dostępny',disabled:'Niedostępny w tej chwili',missing:'Brak lub duplikat przycisku'})[s]);indicator.className='sp-addons-state169';indicator.dataset.state=s;
  const launch=make('button','Otwórz moduł');launch.type='button';launch.disabled=s!=='present';
  launch.onclick=()=>{const current=buttons();if(moduleState(item.id,current)!=='present'){render();return;}const target=current.find(b=>b.dataset.spToolId===item.id);d.close();target.click();};
  card.append(group,title,description,indicator,launch);list.append(card);
 }
 if(!rows.length)list.append(make('p','Brak dodatków spełniających filtry.'));
}
search.addEventListener('input',render);category.onchange=state.onchange=refresh.onclick=render;close.onclick=()=>d.close();
open.onclick=()=>{render();if(!d.open)d.showModal();};d.append(head,note,filters,status,list);document.body.append(d);
})(typeof window==='undefined'?null:window);
