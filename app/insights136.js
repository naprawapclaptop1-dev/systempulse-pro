(function(root){'use strict';
const finite=v=>typeof v==='number'&&Number.isFinite(v),counter=v=>Number.isSafeInteger(v)&&v>=0;
const arr=v=>Array.isArray(v)?v:[],obj=v=>v&&typeof v==='object'&&!Array.isArray(v);
const time=v=>typeof v==='string'&&Number.isFinite(Date.parse(v))?new Date(v).toISOString():null;
const format=v=>finite(v)?String(Math.round(v*100)/100):String(v??'N/D');
const statusNames={warn:'UWAGA',ok:'Brak wykrytej niezgodności w tym odczycie',measurement:'Pomiar / informacja',unknown:'N/D / brak podstaw do oceny',na:'Nie dotyczy'};
const gates={cpu:90,gpu:90,ram:80,disk:70,other:85};
const titleOf=(v,fallback)=>String(v?.name||v?.model||v?.label||v?.id||fallback);
function assess(run,smartAssess){
 const rows=[];
 const add=(name,status,detail,advice)=>rows.push({name,status,result:statusNames[status],detail,advice});
 function inspect(d,title){
  if(!obj(d)){add(title,'unknown','Brak danych.','Wykonaj odczyt ponownie.');return;}
  if(d.schema==='systempulse-cpu-logical-v1'){
   for(const x of arr(d.rows)){const verified=x.state==='measured'&&x.integerChecksum==='8995411A'&&x.floatingChecksum===128117832&&finite(x.integer?.medianMiterPerSec)&&x.integer.medianMiterPerSec>0&&finite(x.floating?.medianMiterPerSec)&&x.floating.medianMiterPerSec>0;add(titleOf(x,'CPU logiczny'),x.state==='checksumMismatch'?'warn':verified?'measurement':'unknown',verified?'INT '+format(x.integer.medianMiterPerSec)+' / FP '+format(x.floating.medianMiterPerSec)+' mln iteracji/s; klasa '+format(x.efficiency)+'.':String(x.reason||'Brak potwierdzonego pomiaru.'),x.state==='checksumMismatch'?'Powtórz test na ustawieniach fabrycznych i sprawdź stabilność CPU oraz RAM. Sama niezgodność nie wskazuje pewnej przyczyny.':'Nie traktuj różnicy prędkości jako dowodu awarii; porównuj w podobnych warunkach.');}
   if(d.status!=='complete'||!arr(d.rows).length)add('Zakres CPU','unknown','Nie wykonano wszystkich pomiarów lub odczyt częściowy.','Sprawdź ograniczenia Windows, procesy i warunki testu.');return;
  }
  if(d.schema==='systempulse-gpu-inventory-v1'){
   for(const x of arr(d.rows)){const code=x?.code,status=x?.present!==true?'unknown':Number.isInteger(code)&&code!==0?'warn':'measurement';add(titleOf(x,'GPU PnP'),status,'Obecność: '+(x?.present===true?'potwierdzona':'N/D')+'; kod PnP: '+format(code)+'; sterownik: '+String(x?.driver||'N/D')+'.','Sprawdź identyfikator i sterownik; sam odczyt nie potwierdza pełnej sprawności GPU.');}
   for(const x of arr(d.dxgi)){add(titleOf(x,'GPU DXGI'),'measurement','Adapter '+String(x?.adapterLuid||'N/D')+'; '+(x?.software?'programowy':x?.remote?'zdalny':'udostępniony DirectX')+'.','Adapter DXGI może odpowiadać temu samemu urządzeniu PnP; nie sumuj obu list. Test wybierz osobno.');}
   if(!arr(d.rows).length&&!arr(d.dxgi).length)add(title,'unknown','Nie wykryto kart w dostępnych źródłach.','Sprawdź BIOS/UEFI, sprzęt i sterowniki; brak wpisu nie dowodzi braku karty.');
   return;
  }
  if(d.schema==='systempulse-auto-v1'){
   for(const r of arr(d.rows)){const name=titleOf(r,'Kontrola AUTO');const status=['ok','warn','unknown','na'].includes(r.status)?r.status:'unknown';add(name,status,String(r.detail||'Brak opisu.'),String(r.advice||'Sprawdź zakres pomiaru; wynik nie jest certyfikatem sprawności.'));if(r.measurements)inspect(r.measurements,name);}
   if(!arr(d.rows).length)add(title,'unknown','Brak ukończonych kontroli AUTO.','Powtórz diagnostykę.');
   return;
  }
  if(Array.isArray(d.disks)&&('toolAvailable'in d||d.disks.some(x=>x?.data?.smart_status||x?.data?.nvme_smart_health_information_log||x?.state))){
   for(const x of d.disks){const r=typeof smartAssess==='function'?smartAssess(x):{status:'unknown',warnings:[]};add(titleOf(x,'Dysk '+x?.index),['ok','warn'].includes(r.status)?r.status:'unknown',r.warnings.length?r.warnings.join('; '):r.status==='ok'?'SMART nie zgłasza ostrzeżeń w dostępnych polach.':'Niepełny SMART lub brak narzędzia.',r.status==='warn'?'Zabezpiecz potrzebne dane. Zweryfikuj SMART narzędziem producenta; nie obciążaj nośnika z podejrzeniem awarii.':r.status==='ok'?'Zachowuj kopie danych; SMART nie wyklucza nagłej awarii.':'Sprawdź smartmontools, uprawnienia i obsługę kontrolera.');}
   if(!d.disks.length)add(title,'unknown','Brak odczytanych dysków SMART.','Sprawdź dostępność SMART.');
   return;
  }
  if(Array.isArray(d.sensors)){
   for(const x of d.sensors){const limit=gates[x?.group]??gates.other,t=x?.tempC,valid=finite(t)&&t>=-40&&t<=150;add(titleOf(x,'Czujnik'),!valid?'unknown':t>=limit?'warn':'measurement',valid?format(t)+' °C; orientacyjny próg '+limit+' °C.':'Brak wiarygodnej temperatury.',!valid?'Sprawdź źródło czujnika.':t>=limit?'Sprawdź chłodzenie i limit producenta; zweryfikuj temperaturę pod kontrolowanym obciążeniem.':'Porównaj z limitem producenta i uwzględnij obciążenie.');}
   if(!d.sensors.length)add(title,'unknown','Brak czujników.','Sprawdź uprawnienia i obsługę sprzętu.');return;
  }
  if(d.schema==='systempulse-battery-v1'){
   for(const x of arr(d.rows)){const valid=finite(x.design)&&x.design>0&&finite(x.full)&&x.full>0,pct=valid?100*x.full/x.design:null;
    add(titleOf(x,'Bateria'),!valid?'unknown':pct<70?'warn':'measurement',valid?'Szacowana pojemność pełnego ładowania: '+format(pct)+'% projektowej.':'Brak obu wartości pojemności.',!valid?'Sprawdź raport baterii i sterownik.':pct<70?'Potwierdź rzeczywisty czas pracy; rozważ serwis baterii.':'Uwzględnij kalibrację i rzeczywisty czas pracy.');}
   if(!arr(d.rows).length)add(title,d.present===false&&d.complete===true?'na':'unknown','Brak odczytanych baterii.','Sprawdź typ urządzenia i dostępność odczytu.');return;
  }
  if(d.schema==='systempulse-fans-v1'){
   for(const x of arr(d.rows)){const valid=finite(x.rpm)&&x.rpm>=0,warning=valid&&finite(x.minRpm)&&x.minRpm>0&&x.rpm<x.minRpm;add(titleOf(x,'Wentylator'),!valid?'unknown':warning?'warn':'measurement',valid?format(x.rpm)+' RPM; '+String(x.status||''):'Brak odczytu RPM.',warning?'Zweryfikuj oczekiwane obroty i pracę fizyczną; próg jest ustawieniem użytkownika.':'0 RPM może być trybem pasywnym. Nie oceniaj elementu bez znajomości trybu pracy.');}if(!arr(d.rows).length)add(title,'unknown','Brak czujników RPM.','Sprawdź źródło pomiaru.');return;
  }
  if(Array.isArray(d.drives)){
   for(const x of d.drives){const valid=x.isReady===true&&finite(x.totalGB)&&x.totalGB>0&&finite(x.freeGB)&&x.freeGB>=0&&x.freeGB<=x.totalGB,pct=valid?100*x.freeGB/x.totalGB:null;add(x.letter||'Wolumin',!valid?'unknown':pct<10?'warn':'measurement',valid?'Wolne miejsce: '+format(pct)+'%.':'Brak danych o wolnym miejscu.',valid&&pct<10?'Zabezpiecz dane i zwolnij miejsce.':'To kontrola pojemności, nie stanu fizycznego nośnika.');}if(!d.drives.length)add(title,'unknown','Brak woluminów.','Sprawdź dostępność dysków.');return;
  }
  if(['typed-array-copy-verify-v1','webgl2-rgba8ui-xor-readback-striped-v2'].includes(d.workload)||['systempulse-native-gpu-v1','systempulse-d3d12-copy-v1'].includes(d.schema)){
   const supported=d.workload||d.complete===true,valid=supported&&counter(d.errors),software=d.softwareRendering===true;
   add(title,!valid?'unknown':d.errors>0?'warn':software?'measurement':'ok',valid?'Niezgodności danych: '+d.errors+(software?' (renderer programowy)':''):'Brak pełnego wyniku kontroli danych.',valid&&d.errors>0?'Powtórz w stabilnych ustawieniach; potwierdź niezależnym testem pamięci lub GPU.':software?'Nie oceniaj fizycznej karty na podstawie renderera programowego.':'Test obejmuje wyłącznie badany zakres, nie całą pamięć.');return;
  }
  if(d.workload==='sequential-file-write-through-read-verify-v1'){add(title,d.verified===true?'ok':'unknown','Kontrola pliku: '+(d.verified===true?'zgodny':'niepotwierdzony')+'; zapis '+format(d.writeMiBs)+' MiB/s, odczyt '+format(d.readMiBs)+' MiB/s.','Odczyt może korzystać z bufora Windows; wydajność nie jest diagnozą SMART.');return;}
  if(['integer-js-v1','webgl2-procedural-v1'].includes(d.workload)){add(title,'measurement','Zakończony pomiar wydajności, bez oceny normy producenta.','Porównuj identyczny tryb, obciążenie i sprzęt.');return;}
  if('state'in d&&'temperatureChecks'in d){add(title,d.state==='completed'?'measurement':'unknown','Stan: '+String(d.state)+'; '+String(d.reason||''),'Sprawdź powód zatrzymania i temperatury. Ukończenie nie gwarantuje stabilności poza testowanym zakresem.');return;}
  if(/^systempulse-(driver-inventory|usb|audio|bluetooth)-v1$/.test(d.schema||'')){
   for(const x of arr(d.rows)){const known=Number.isInteger(x.code)&&x.code>=0;add(titleOf(x,'Urządzenie'),x.present===false?'na':!known?'unknown':x.code!==0?'warn':'ok',known?'Kod urządzenia Windows: '+x.code:'Brak kodu Windows.',known&&x.code!==0?'Sprawdź ten kod w Menedżerze urządzeń i zgodność sterownika.':'Kod Windows nie jest pełnym testem funkcjonalnym.');}if(!arr(d.rows).length)add(title,'unknown','Brak urządzeń.','Sprawdź odczyt.');return;
  }
  if(d.schema==='systempulse-display-v1'){
   for(const x of arr(d.patterns)){const tested=x?.shown===true&&['ok','defect'].includes(x.result);add(titleOf(x,'Wzorzec'),!tested?'unknown':x.result==='defect'?'warn':'measurement',!tested?'Nie oceniono wzorca.':x.result==='defect'?'Użytkownik zgłosił defekt wzorca.':'Użytkownik nie zauważył defektu wzorca.','Ocena wzrokowa; sprawdź matrycę, przewód i obraz na drugim ekranie, jeśli potrzeba.');}
   if(!arr(d.patterns).length)add(title,'unknown','Brak wzorców.','Wykonaj test matrycy.');return;
  }
  if(d.schema==='systempulse-keyboard-v1'){
   const tested=arr(d.tested).filter(x=>typeof x==='string'),missing=arr(d.notObserved);
   add(title,tested.length?'measurement':'unknown','Zaobserwowane kody klawiszy: '+tested.length+'; niezaobserwowane: '+missing.length+'.','Sprawdź fizycznie wymagane klawisze; brak zdarzenia nie oznacza awarii i nie każdy układ ma wszystkie kody.');return;
  }
  if(d.schema==='systempulse-pointer-v1'){
   const events=counter(d.moves)&&d.moves>0||counter(d.wheelEvents)&&d.wheelEvents>0||obj(d.buttons)&&Object.values(d.buttons).some(v=>counter(v)&&v>0);
   add(title,events?'measurement':'unknown','Ruchy: '+format(d.moves)+'; przewijanie: '+format(d.wheelEvents)+'.','Sprawdź ruch, przyciski i przewijanie. Zdarzenia logiczne nie rozróżniają zawsze myszy i touchpada.');return;
  }
  if(d.schema==='systempulse-camera-v1'){
   const valid=finite(d.width)&&finite(d.height)&&d.width>0&&d.height>0;add(titleOf(d,'Kamera'),valid?'measurement':'unknown',valid?format(d.width)+' × '+format(d.height)+' px; '+format(d.frameRate)+' kl./s według ustawień.':'Brak potwierdzonego obrazu.','Sprawdź jakość obrazu, ostrość i uprawnienia. Metadane nie oceniają obrazu.');return;
  }
  if(d.schema==='systempulse-microphone-v1'){
   const valid=counter(d.observations)&&d.observations>0;const clipped=valid&&counter(d.clippedSamples)&&d.clippedSamples>0;
   add(title,!valid?'unknown':clipped?'warn':'measurement',valid?'Szczyt '+format(d.peakDbfs)+' dBFS; próbki z przesterem: '+format(d.clippedSamples)+'.':'Brak obserwacji sygnału.',clipped?'Zmniejsz poziom wejściowy i powtórz odsłuch; przester nie jest dowodem usterki.':'Oceń odsłuch, poziom sygnału i ustawienia wejścia.');return;
  }
  if(d.schema==='systempulse-monitor-v1'){
   for(const x of arr(d.rows)){const ident=x?.edid?.id||x?.productCode||x?.model,known=typeof ident==='string'&&ident.trim();add(x?.edid?.name||titleOf(x,'Ekran'),known?'measurement':'unknown',known?'Identyfikacja EDID/WMI: '+ident+'; producent: '+String(x?.edid?.vendor||x?.manufacturer||'N/D')+'.':'Brak jednoznacznego wpisu EDID.','EDID identyfikuje parametry, nie sprawność obrazu. Wykonaj test wzrokowy matrycy.');}
   if(!arr(d.rows).length)add(title,'unknown','Brak ekranów EDID.','Sprawdź połączenie i odczyt.');return;
  }
  if(['systempulse-refresh-v1','systempulse-refresh-export-v1'].includes(d.schema)){
   const modes=d.schema==='systempulse-refresh-v1'?d:d.mode;
   for(const x of arr(modes?.rows).filter(x=>x?.current===true))add(x.device||'Tryb ekranu',finite(x.hz)&&x.hz>0?'measurement':'unknown','Bieżący tryb Windows: '+format(x.width)+' × '+format(x.height)+'; '+format(x.hz)+' Hz.','Porównaj z ustawieniami ekranu i specyfikacją. Nie jest to pomiar panelu.');
   const m=d.measurement;if(m)add('Animacja WebView',finite(m.averageFps)&&m.averageFps>0?'measurement':'unknown','Średnia animacji '+format(m.averageFps)+' kl./s; długie przerwy '+format(m.longGaps)+'.','FPS animacji nie jest częstotliwością fizycznej matrycy.');
   if(!arr(modes?.rows).some(x=>x?.current===true)&&!m)add(title,'unknown','Brak bieżącego trybu lub pomiaru.','Sprawdź odczyt ekranu.');return;
  }
  if(d.schema==='systempulse-network-v1'){
   for(const x of arr(d.rows))add(titleOf(x,'Interfejs'),x?.status==='Up'&&arr(x.addresses).length?'measurement':'unknown','Stan: '+String(x?.status||'N/D')+'; adresy: '+arr(x?.addresses).length+'.','Brak aktywnego łącza nie dowodzi awarii sprzętu; sprawdź konfigurację i połączenie.');
   for(const x of arr(d.probes)){const success=x?.status==='Success'&&finite(x.rttMs);add('Próba '+String(x?.address||''),success?'measurement':x?.status?'warn':'unknown',success?format(x.rttMs)+' ms':String(x?.status||'N/D'),'Brak odpowiedzi ICMP może wynikać z filtrowania; zweryfikuj połączenie inną metodą.');}
   if(!arr(d.rows).length&&!arr(d.probes).length)add(title,'unknown','Brak odczytu sieci.','Sprawdź połączenie.');return;
  }
  if(d.schema==='systempulse-internet-v1'){
   for(const x of arr(d.rows)){const valid=typeof x?.dnsStatus==='string'&&typeof x?.httpsStatus==='string',success=x?.dnsStatus==='Success'&&x?.httpsStatus==='Response';add(String(x?.host||'Host'),!valid?'unknown':success?'measurement':'warn','DNS: '+String(x?.dnsStatus||'N/D')+'; HTTPS: '+String(x?.httpsStatus||'N/D')+'; HTTP: '+format(x?.httpStatus)+'.','Odpowiedź HTTP potwierdza jedynie połączenie z hostem; nie ocenia całego internetu. Przy błędzie sprawdź też DNS, zaporę i usługę.');}
   if(!arr(d.rows).length)add(title,'unknown','Brak prób.','Wykonaj test połączenia.');return;
  }
  if(d.schema==='systempulse-router-v1'){
   for(const x of arr(d.rows)){const samples=arr(x?.samples),count=samples.filter(p=>p?.status==='Success'&&finite(p.rttMs)).length;add(String(x?.address||'Brama'),!samples.length?'unknown':count<samples.length?'warn':'measurement','Odpowiedzi ICMP: '+count+'/'+samples.length+'.','Brama może filtrować ICMP. Sprawdź kabel lub Wi-Fi i stan połączenia, zanim ocenisz router.');}
   if(!arr(d.rows).length)add(title,'unknown','Brak pomiaru bramy.','Sprawdź konfigurację bramy.');return;
  }
  if(d.schema==='systempulse-speed-v1'){
   for(const x of arr(d.rows)){const valid=x?.status==='Success'&&counter(x.bytes)&&x.bytes>0&&x.bytes===x.requestedBytes&&finite(x.elapsedMs)&&x.elapsedMs>0;add(x?.direction==='upload'?'Wysyłanie':x?.direction==='download'?'Pobieranie':'Transfer',valid?'measurement':x?.status?'warn':'unknown',valid?format(x.bytes*8/x.elapsedMs/1000)+' Mb/s; host '+String(d.host||'N/D')+'.':'Pomiar niepotwierdzony: '+String(x?.status||'N/D')+'.','Wynik zależy od wybranego hosta i warunków, nie jest pomiarem maksymalnej prędkości urządzenia.');}
   if(!arr(d.rows).length)add(title,'unknown','Brak transferów.','Wykonaj test przy stabilnym połączeniu.');return;
  }
  if(d.schema==='systempulse-storage-events-v1'){
   const names={media:'Błąd bloku',controller:'Kontroler',io:'Operacje I/O',retry:'Ponowna próba I/O',removed:'Odłączenie',filesystem:'NTFS',timeout:'Limit czasu / reset'};
   for(const [k,n] of Object.entries(names)){const c=arr(d.rows).filter(x=>x?.category===k).length;if(c)add(n,'warn','Liczba wpisów: '+c+'; okres '+format(d.days)+' dni.','Zweryfikuj źródło, zabezpiecz dane i sprawdź właściwy nośnik osobno. Numer historyczny może się zmienić.');}
   const partial=d.complete!==true||d.truncated!==false||arr(d.errors).length!==0;
   if(!arr(d.rows).length)add(title,partial?'unknown':'measurement','Brak zwróconych wpisów wybranych typów.','Brak zdarzeń nie potwierdza sprawności dysku.');
   if(partial)add('Zakres odczytu','unknown','Odczyt częściowy lub niedostępny.','Sprawdź zakres i uprawnienia.');return;
  }
  if(d.schema==='systempulse-crash-v1'){
   const kinds={bsod:'BSOD',whea:'WHEA',power:'Kernel-Power',shutdown:'Nieoczekiwane zamknięcie'};
   for(const [k,n] of Object.entries(kinds)){const count=arr(d.rows).filter(x=>x?.kind===k).length;if(count)add(n,'warn','Wpisy dziennika: '+count+'; okres '+format(d.days)+' dni.','Wpis może dotyczyć tego samego incydentu co inny wpis. Sprawdź dziennik i zrzut; nie przypisuj przyczyny na podstawie pojedynczego kodu.');}
   if(!arr(d.rows).length)add(title,d.eventComplete===true&&d.truncated===false&&!arr(d.errors).length?'ok':'unknown','Brak zwróconych wpisów awarii.','Odczyt nie wyklucza innych awarii.');
   if(d.eventComplete!==true||d.dumpComplete!==true||d.truncated||d.dumpsTruncated||arr(d.errors).length)add('Zakres dzienników','unknown','Odczyt niepełny lub ograniczony.','Sprawdź uprawnienia, okres i pełne dzienniki.');return;
  }
  if(d.schema==='systempulse-windows-update-v1'){
   const failures=arr(d.history).filter(x=>[3,4,5].includes(x?.result));if(failures.length)for(const x of failures)add(String(x.title||'Aktualizacja'),'warn','Historyczny kod wyniku '+format(x.result)+'; '+String(x.date||'')+'.','Sprawdź historię aktualizacji i kod HRESULT. Nie oznacza bieżącej awarii systemu.');
   else add(title,d.historyComplete===true&&!arr(d.errors).length?'measurement':'unknown','Brak zwróconych wyników aktualizacji z błędami lub przerwaniem.','Sprawdź stan aktualizacji w ustawieniach Windows.');
   if(d.historyComplete!==true&&failures.length)add('Zakres historii','unknown','Historia niepełna.','Powtórz odczyt.');return;
  }
  if(d.schema==='systempulse-windows-repair-v1'||d.schema==='systempulse-repair-services-v1'){
   for(const x of arr(d.results)){const code=x?.exitCode,valid=Number.isInteger(code);add(String(x?.mode||'Narzędzie Windows'),!valid?'unknown':code===0?'measurement':'warn','Kod zakończenia: '+format(code)+'.',code===3010?'Zapisz pracę i uruchom ponownie Windows samodzielnie.':'Sprawdź komunikat i dziennik narzędzia; kod 0 nie dowodzi usunięcia usterki.');}
   const services=arr(d.services?.services||d.services);
   for(const x of services)add(String(x?.name||'Usługa'),x?.state?'measurement':'unknown','Stan: '+String(x?.state||'N/D')+'; start: '+String(x?.startMode||'N/D')+'.','Usługa ręczna nie musi pracować stale; nie zmieniaj trybu bez diagnozy.');
   if(!arr(d.results).length&&!services.length)add(title,'unknown','Brak danych naprawy.','Sprawdź raport.');return;
  }
  if(d.schema==='systempulse-processes-v1'){add(title,arr(d.rows).length?'measurement':'unknown','Obserwowane procesy w raporcie: '+arr(d.rows).length+'.','Obciążenie procesu nie dowodzi uszkodzenia sprzętu.');return;}
  if(d.scope==='provider telemetry only; no PSU diagnosis'){add(title,arr(d.series).length?'measurement':'unknown','Serie telemetryczne: '+arr(d.series).length+'.','Odczyty czujników nie pozwalają ocenić sprawności fizycznej zasilacza.');return;}
  add(title,'unknown','Nie ma reguły automatycznej dla tego rodzaju raportu.','Sprawdź szczegółowy wynik i wykonaj odpowiedni test ręczny.');
 }
 try{inspect(run?.data,run?.name||'Test');}catch{add(run?.name||'Test','unknown','Niepoprawna lub niepełna struktura odczytu.','Sprawdź zapisany raport i wykonaj odczyt ponownie.');}
 return {schema:'systempulse-insights-v1',measurementTime:time(run?.time),test:run?.name||'Test',scope:'Ocena zakresu zapisanych danych, nie orzeczenie o sprawności sprzętu.',rows};
}
function trends(runs){
 const map=new Map();
 function add(key,label,unit,value,stamp,kind='measurement',note=''){
  if(!finite(value)||!stamp)return;
  const id=JSON.stringify(key);if(!map.has(id))map.set(id,{id,name:label,unit,kind,note,points:new Map()});
  const m=map.get(id).points;if(!m.has(stamp))m.set(stamp,value);else if(m.get(stamp)!==value)m.set(stamp,null);
 }
 function inspect(d,runTime){
  if(!obj(d))return;const stamp=time(d.timestamp)||runTime;
  if(d.schema==='systempulse-auto-v1'){for(const r of arr(d.rows))if(r.measurements)inspect(r.measurements,null);return;}
  if(Array.isArray(d.disks)){
   const counts=new Map();for(const x of d.disks)if(/^[a-f0-9]{64}$/.test(x?.deviceKey||''))counts.set(x.deviceKey,(counts.get(x.deviceKey)||0)+1);
   for(const x of d.disks){if(counts.get(x?.deviceKey)!==1||x.state!=='available'||!Number.isInteger(x.exitCode)||(x.exitCode&7)!==0||!obj(x.data))continue;
    const label=titleOf(x,'Dysk')+' ['+x.deviceKey.slice(0,8)+']',base=['smart',x.deviceKey,x.protocol||''],nv=x.data.nvme_smart_health_information_log||{};
    const metric=(k,n,u,v,kind='measurement')=>add([...base,k],label+' — '+n,u,v,stamp,kind,'Ten sam identyfikator seryjny SMART; sprawdź warunki odczytu.');
    const temp=x.data.temperature?.current??nv.temperature;if(finite(temp)&&temp>=-40&&temp<=150)metric('temp','temperatura','°C',temp);
    for(const [k,n,u,kind] of [['media_errors','błędy integralności','liczba','counter'],['percentage_used','wykorzystana trwałość','%','wear'],['available_spare','dostępna rezerwa','%','spare'],['critical_warning','kod ostrzeżenia','kod','warning']])if(counter(nv[k]))metric(k,n,u,nv[k],kind);
    const attrs=arr(x.data.ata_smart_attributes?.table);
    for(const a of attrs)if([5,197,198].includes(a?.id)&&counter(a.raw?.value)&&attrs.filter(b=>b?.id===a.id).length===1)metric('ata:'+a.id+':'+String(a.name||''),'ATA '+a.id+' RAW (znaczenie zależne od modelu)','RAW',a.raw.value,'counter');
   }return;
  }
  if(Array.isArray(d.sensors)){const counts=new Map();for(const x of d.sensors){const k=JSON.stringify([x?.provider,x?.group,x?.label]);counts.set(k,(counts.get(k)||0)+1);}for(const x of d.sensors){const k=JSON.stringify([x?.provider,x?.group,x?.label]);if(x?.provider&&x?.label&&counts.get(k)===1&&finite(x.tempC)&&x.tempC>=-40&&x.tempC<=150)add(['sensor',k],x.label+' — '+x.provider,'°C',x.tempC,time(x.measuredAt)||stamp,'measurement','Ta sama nazwa i źródło czujnika; fizyczna tożsamość sprzętu niepotwierdzona.');}return;}
  const bench=(key,label,value,unit)=>add(key,label,unit,value,stamp,'measurement','Ta sama konfiguracja testu; identyczny sprzęt i warunki nie są potwierdzone.');
  if(d.workload==='integer-js-v1'&&counter(d.iterationsPerWorker))for(const g of arr(d.groups))if(counter(g.threads)&&g.threads>0&&finite(g.median)&&g.median>0)bench([d.workload,d.iterationsPerWorker,g.threads],'CPU — '+g.threads+' wątków',g.median,'mln iter/s');
  if(d.workload==='typed-array-copy-verify-v1'&&counter(d.totalBufferMiB)&&d.errors===0)for(const [k,n] of [['writeMiBs','zapis'],['copyMiBs','kopiowanie'],['verifyMiBs','kontrola']])if(finite(d[k])&&d[k]>0)bench([d.workload,d.totalBufferMiB,k],'RAM '+d.totalBufferMiB+' MiB — '+n,d[k],'MiB/s');
  // Completed individual scenes only. Do not mix different workload revisions or resolutions.
  if(['systempulse-gpu-suite-v1','systempulse-gpu-scale-v1'].includes(d.schema)&&d.complete===true){
   for(const r of arr(d.results))if(obj(r))inspect(r,null);return;
  }
  const gpuWorkloads=['webgl2-procedural-v1',...['city','desert','space','neon'].map(x=>'webgl2-raymarch-v1-'+x),...['highway','forest','canyon','factory','ocean','station'].map(x=>'webgl2-raymarch-v2-'+x),...['snow','oldtown','reactor','asteroids'].map(x=>'webgl2-raymarch-v3-'+x)];
  if(gpuWorkloads.includes(d.workload)&&d.softwareRendering===false&&typeof d.renderer==='string'&&d.renderer.trim()&&counter(d.width)&&d.width>0&&counter(d.height)&&d.height>0&&finite(d.throughputFps)&&d.throughputFps>0){
   const key=[d.workload,d.renderer,d.width,d.height],label='GPU '+(d.scene||'classic')+' '+d.width+'×'+d.height+' — '+d.renderer;
   bench(key,label,d.throughputFps,'kl./s');
   if(finite(d.p95Ms)&&d.p95Ms>0)bench([...key,'p95'],label+' — P95',d.p95Ms,'ms');
  }
  if(d.workload==='sequential-file-write-through-read-verify-v1'&&d.verified===true&&d.drive&&counter(d.mib))for(const [k,n] of [['writeMiBs','zapis'],['readMiBs','odczyt (możliwy bufor)']])if(finite(d[k])&&d[k]>0)bench([d.workload,d.drive,d.mib,k],'Wolumin '+d.drive+' '+d.mib+' MiB — '+n,d[k],'MiB/s');
 }
 for(const r of runs)inspect(r.data,time(r.time));
 const rows=[];
 for(const m of map.values()){
  const points=[...m.points].filter(([,v])=>v!==null).sort((a,b)=>a[0].localeCompare(b[0])).map(([date,value])=>({date,value}));
  if(!points.length)continue;
  const {id,name,unit,kind,note}=m;const last=points.at(-1),prev=points.at(-2),delta=prev?last.value-prev.value:null;
  let warning='';
  if(delta!==null&&((['counter','wear'].includes(kind)&&delta>0)||(kind==='spare'&&delta<0)))warning='Zmiana SMART: '+(delta>0?'+':'')+format(delta)+' '+unit+'. Zweryfikuj odczyt i zabezpiecz dane; to nie prognoza awarii.';
  if(delta!==null&&['counter','wear'].includes(kind)&&delta<0)warning='Licznik spadł — możliwy reset lub zmiana sposobu odczytu; nie oznacza poprawy.';
  if(kind==='warning'&&last.value>0)warning='NVMe zgłasza niezerowy kod ostrzeżenia. Sprawdź pełny SMART i zabezpiecz dane.';
  rows.push({id,name,unit,kind,note,points,last:last.value,delta,warning,conflicts:m.points.size-points.length});
 }
 return {schema:'systempulse-trends-v1',scope:'Zapisane pomiary z wybranego zakresu; różnice nie są diagnozą. SMART bez stabilnego identyfikatora i czujniki bez źródła pomijane.',rows};
}
if(typeof module!=='undefined')module.exports={assess,trends};
if(!root?.document)return;
root.spInsights136={assess:r=>assess(r,root.spSmart074?.assess),trends};
})(typeof window==='undefined'?null:window);
