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
  add(title,'unknown','Nie ma reguły automatycznej dla tego rodzaju raportu.','Sprawdź szczegółowy wynik i wykonaj odpowiedni test ręczny.');
 }
 inspect(run?.data,run?.name||'Test');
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
  if(d.workload==='webgl2-procedural-v1'&&d.softwareRendering===false&&d.renderer&&counter(d.width)&&counter(d.height)&&finite(d.throughputFps)&&d.throughputFps>0)bench([d.workload,d.renderer,d.width,d.height],'GPU '+d.width+'×'+d.height+' — '+d.renderer,d.throughputFps,'kl./s');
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
