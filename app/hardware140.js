(function(root){'use strict';
const text=v=>v===null||v===undefined||v===''?'N/D':Array.isArray(v)?v.map(text).join(', '):typeof v==='boolean'?(v?'Tak':'Nie'):String(v);
const object=v=>v!==null&&typeof v==='object'&&!Array.isArray(v);
const code=(v,labels)=>Number.isInteger(v)?labels[v]??'N/D (kod '+v+')':'N/D';
const bus=v=>code(v,{1:'SCSI',2:'ATAPI',3:'ATA',4:'IEEE 1394',5:'SSA',6:'Fibre Channel',7:'USB',8:'RAID',9:'iSCSI',10:'SAS',11:'SATA',12:'SD',13:'MMC',15:'Plik wirtualny',16:'Storage Spaces',17:'NVMe'});
const media=v=>code(v,{3:'HDD',4:'SSD',5:'SCM'});
const health=v=>code(v,{0:'Stan normalny wg dostawcy',1:'Ostrzeżenie',2:'Niesprawny wg dostawcy'});
const ramType=v=>code(v,{18:'DDR',19:'DDR2',20:'DDR2 FB-DIMM',24:'DDR3',26:'DDR4',27:'LPDDR',28:'LPDDR2',29:'LPDDR3',30:'LPDDR4',34:'DDR5',35:'LPDDR5'});
const ramForm=v=>code(v,{8:'DIMM',12:'SO-DIMM'});
const chassis=v=>code(v,{3:'Desktop',4:'Low Profile Desktop',5:'Pizza Box',6:'Mini Tower',7:'Tower',8:'Portable',9:'Laptop',10:'Notebook',11:'Handheld',12:'Docking Station',13:'All-in-One',14:'Sub Notebook',15:'Space-saving',16:'Lunch Box',17:'System chassis',23:'Rack',30:'Tablet',31:'Convertible',32:'Detachable',34:'Embedded PC',35:'Mini PC',36:'Stick PC'});
const pciClass=v=>typeof v==='string'&&/^[0-9A-Fa-f]{4}(?:[0-9A-Fa-f]{2})?$/.test(v)?({'00':'Niesklasyfikowane','01':'Kontroler pamięci masowej','02':'Kontroler sieci','03':'Grafika','04':'Multimedia','05':'Kontroler pamięci','06':'Mostek','07':'Komunikacja','08':'Urządzenia systemowe','09':'Urządzenia wejścia','0A':'Stacja dokująca','0B':'Procesor','0C':'Magistrala szeregowa / USB','0D':'Łączność bezprzewodowa','0E':'Inteligentny kontroler I/O','0F':'Satelitarny','10':'Szyfrowanie','11':'Przetwarzanie sygnału','12':'Akcelerator','13':'Instrumentacja'}[v.slice(0,2).toUpperCase()]||'Inna klasa'):'N/D';
const pnp=v=>v===0?'Bez zgłoszonego kodu problemu':v===22?'Wyłączone (22)':v===28?'Brak zainstalowanego sterownika (28)':v===10?'Nie można uruchomić (10)':v===43?'Błąd zgłoszony przez urządzenie (43)':Number.isInteger(v)&&v>0?'Kod PnP '+v:'N/D';
const gib=v=>Number.isSafeInteger(v)&&v>0?(v/1073741824).toLocaleString('pl-PL',{maximumFractionDigits:2})+' GiB':'N/D';
const groups={
 Win32_ComputerSystem:['Manufacturer','Model','SystemType','TotalPhysicalMemory'],
 Win32_SystemEnclosure:['Manufacturer','ChassisTypes'],
 Win32_BaseBoard:['Manufacturer','Product','Version','Tag'],
 Win32_Processor:['DeviceID','Name','Manufacturer','SocketDesignation','NumberOfCores','NumberOfLogicalProcessors','MaxClockSpeed','L2CacheSize','L3CacheSize','Architecture','AddressWidth','VirtualizationFirmwareEnabled'],
 Win32_PhysicalMemory:['Tag','DeviceLocator','BankLabel','Manufacturer','PartNumber','Capacity','Speed','ConfiguredClockSpeed','SMBIOSMemoryType','FormFactor','DataWidth','TotalWidth','ConfiguredVoltage'],
 Win32_PhysicalMemoryArray:['Tag','Use','MemoryDevices','MaxCapacityEx','MemoryErrorCorrection'],
 Win32_SystemSlot:['Tag','SlotDesignation','CurrentUsage','ConnectorType','BusNumber','DeviceNumber','FunctionNumber','SegmentGroupNumber','Version'],
 MSFT_Disk:['Number','FriendlyName','BusType','Size','PartitionStyle','HealthStatus','OperationalStatus','IsOffline','IsReadOnly'],
 MSFT_PhysicalDisk:['DeviceId','FriendlyName','MediaType','BusType','Size','HealthStatus','OperationalStatus','FirmwareVersion'],
 Win32_DiskDrive:['Index','Model','InterfaceType','Size','Status','FirmwareRevision','PNPDeviceID']
};
const labels={Manufacturer:'Producent',Model:'Model',Name:'Nazwa',Product:'Model płyty',Version:'Wersja',Tag:'Identyfikator lokalny',SystemType:'Typ systemu',TotalPhysicalMemory:'RAM zgłoszony przez system (B)',ChassisTypes:'Typ obudowy (kod)',DeviceID:'Identyfikator CPU',SocketDesignation:'Gniazdo CPU (SMBIOS)',NumberOfCores:'Rdzenie',NumberOfLogicalProcessors:'Procesory logiczne',MaxClockSpeed:'Maksymalny zegar zgłoszony (MHz)',L2CacheSize:'Cache L2 (KiB)',L3CacheSize:'Cache L3 (KiB)',Architecture:'Architektura (kod)',AddressWidth:'Szerokość adresu (bity)',VirtualizationFirmwareEnabled:'Wirtualizacja w firmware',DeviceLocator:'Pozycja RAM',BankLabel:'Bank RAM',PartNumber:'Numer części',Capacity:'Pojemność (B)',Speed:'Szybkość zgłoszona przez WMI',ConfiguredClockSpeed:'Skonfigurowana szybkość (WMI)',SMBIOSMemoryType:'Typ pamięci (kod SMBIOS)',FormFactor:'Format (kod)',DataWidth:'Szerokość danych (bity)',TotalWidth:'Szerokość całkowita (bity)',ConfiguredVoltage:'Skonfigurowane napięcie (mV)',Use:'Zastosowanie tablicy (kod)',MemoryDevices:'Liczba urządzeń pamięci wg firmware',MaxCapacityEx:'Maksymalna pojemność wg firmware (KiB)',MemoryErrorCorrection:'Korekcja błędów (kod)',SlotDesignation:'Oznaczenie złącza',CurrentUsage:'Stan złącza wg firmware (kod)',ConnectorType:'Typ złącza (kod)',BusNumber:'Numer magistrali',DeviceNumber:'Numer urządzenia',FunctionNumber:'Numer funkcji',SegmentGroupNumber:'Numer segmentu',Number:'Numer dysku Windows',DeviceId:'Identyfikator dostawcy',FriendlyName:'Nazwa dysku',MediaType:'Rodzaj nośnika (kod)',BusType:'Magistrala (kod)',Size:'Rozmiar (B)',PartitionStyle:'Styl partycji (kod)',HealthStatus:'Stan dostawcy (kod)',OperationalStatus:'Stan pracy (kod)',IsOffline:'Offline',IsReadOnly:'Tylko do odczytu',FirmwareVersion:'Wersja firmware',Index:'Indeks WMI',InterfaceType:'Interfejs WMI',Status:'Stan WMI',FirmwareRevision:'Rewizja firmware',PNPDeviceID:'Identyfikator PnP'};
const scalar=v=>typeof v==='string'?v.slice(0,512):typeof v==='boolean'||Number.isSafeInteger(v)?v:null;
const safe=v=>Array.isArray(v)?v.slice(0,64).map(scalar):scalar(v);
const pciKeys=['id','name','vendorId','deviceId','subsystemId','revision','classCode','deviceClass','manufacturer','location','service','code','started','present'];
function validate(r){
 if(!object(r)||r.schema!=='systempulse-hardware-inventory-v1'||typeof r.timestamp!=='string'||!Number.isFinite(Date.parse(r.timestamp))||!Array.isArray(r.groups)||r.groups.length!==Object.keys(groups).length||!object(r.pci)||!Array.isArray(r.pci.rows)||r.pci.rows.length>4096||typeof r.pci.complete!=='boolean'||!Array.isArray(r.errors)||!r.errors.every(x=>typeof x==='string'))return null;
 const names=new Set();
 const gs=[];
 for(const g of r.groups){if(!object(g)||typeof g.name!=='string'||!Object.hasOwn(groups,g.source)||names.has(g.source)||typeof g.complete!=='boolean'||!Array.isArray(g.rows)||g.rows.length>256||!g.rows.every(object))return null;names.add(g.source);
  gs.push({name:g.name.slice(0,128),source:g.source,complete:g.complete,rows:g.rows.map(v=>Object.fromEntries(groups[g.source].map(k=>[k,safe(v[k])])))});
 }
 const ids=new Set(),rows=[];
 for(const v of r.pci.rows){if(!object(v)||typeof v.id!=='string'||!/^PCI\\/i.test(v.id)||v.id.length>4096||ids.has(v.id.toUpperCase())||v.present!==true||typeof v.name!=='string')return null;ids.add(v.id.toUpperCase());
  rows.push({...Object.fromEntries(pciKeys.map(k=>[k,safe(v[k])])),id:v.id,code:Number.isInteger(v.code)&&v.code>=0?v.code:null,started:typeof v.started==='boolean'?v.started:null,present:true});
 }
 return {schema:r.schema,timestamp:r.timestamp,groups:gs,pci:{source:'SetupAPI / Configuration Manager',complete:r.pci.complete,rows},errors:r.errors.slice(0,4096).map(x=>x.slice(0,512))};
}
function rowName(r,i){return [r.DeviceLocator,r.SocketDesignation,r.FriendlyName,r.SlotDesignation,r.Name,r.Product,r.Model,r.Tag].find(x=>typeof x==='string'&&x.trim())||'Pozycja '+(i+1);}
function decorate(r,i){const out={name:rowName(r,i),...r};if(Object.hasOwn(r,'BusType'))out.busLabel=bus(r.BusType);if(Object.hasOwn(r,'MediaType'))out.mediaLabel=media(r.MediaType);if(Object.hasOwn(r,'HealthStatus'))out.healthLabel=health(r.HealthStatus);if(Object.hasOwn(r,'SMBIOSMemoryType'))out.memoryTypeLabel=ramType(r.SMBIOSMemoryType);if(Object.hasOwn(r,'FormFactor'))out.formLabel=ramForm(r.FormFactor);if(Array.isArray(r.ChassisTypes))out.chassisLabels=r.ChassisTypes.map(chassis);if(Object.hasOwn(r,'Capacity'))out.capacityLabel=gib(r.Capacity);if(Object.hasOwn(r,'Size'))out.sizeLabel=gib(r.Size);return out;}
function reportData(r){return {...r,groups:r.groups.map(g=>({...g,rows:g.rows.map(decorate)})),pci:{...r.pci,rows:r.pci.rows.map(v=>({...v,classLabel:pciClass(v.classCode),problemLabel:pnp(v.code)}))},note:'N/D oznacza brak wiarygodnego odczytu. Trzech list dysków nie sumować. Złącza, sockety i tablice pamięci są danymi firmware, nie gwarancją możliwości rozbudowy; stan dostawcy nie jest testem SMART.'};}
function filterPci(rows,query='',mode='all'){const q=query.trim().toLowerCase();return rows.filter(v=>(mode!=='issues'||Number.isInteger(v.code)&&v.code>0)&&(mode!=='unknown'||v.code===null)&&(!q||[v.id,v.name,v.vendorId,v.deviceId,v.classCode,v.manufacturer,pciClass(v.classCode)].some(x=>String(x??'').toLowerCase().includes(q))));}
if(typeof module!=='undefined')module.exports={validate,reportData,filterPci,bus,media,health,ramType,ramForm,chassis,pciClass,pnp,gib,rowName};
if(!root?.chrome?.webview)return;
const bridge=root.chrome.webview,bar=document.getElementById('sp-tools071');if(!bar)return;
const button=document.createElement('button');button.type='button';button.dataset.spTool='true';button.dataset.spToolId='hardware140';button.textContent='Podzespoły i PCI';bar.append(button);
const d=document.createElement('dialog');d.className='sp-bench076 sp-report132';
d.innerHTML='<h2>Inwentaryzacja PC / laptopa — podzespoły i PCI</h2><p>Odczyt sprzętu zgłaszanego przez Windows. Brak danych nie oznacza braku urządzenia. Osobne źródła dysków mogą pokazywać ten sam sprzęt — nie sumuj ich. Informacje o gniazdach i RAM pochodzą z firmware, nie są gwarancją rozbudowy.</p><div class="sp-smart-actions"><button data-scan140>Wykryj / odśwież</button><button data-export140 disabled>Raport PDF / Word / Excel / JSON</button><button data-history140 disabled>Zapisz stan w historii</button><button data-close140>Zamknij</button></div><p data-info140 role="status">Odczyt na żądanie.</p><div data-groups140></div><h3>Urządzenia PCI / PCIe (również bez sterownika)</h3><div class="sp-smart-actions"><input data-filter140 type="search" placeholder="Nazwa, VEN, DEV, klasa" aria-label="Filtr PCI"><select data-mode140 aria-label="Stan PCI"><option value="all">Wszystkie stany</option><option value="issues">Zgłoszone problemy</option><option value="unknown">Stan nieznany</option></select><button data-prev140 disabled>Poprzednie</button><button data-next140 disabled>Następne</button><button data-pci-export140 disabled>Raport filtrowanych PCI</button></div><p data-pci-status140 role="status"></p><div class="sp-smart-table" data-pci140></div><details><summary>Błędy i ograniczenia źródeł</summary><ul data-errors140></ul></details>';
document.body.append(d);
const q=s=>d.querySelector(s),say=(s,v)=>q(s).textContent=text(v);
let report=null,pending=false,page=0;
function table(el,rows){el.replaceChildren();if(rows.length<2){el.textContent='Brak pozycji / odczyt niedostępny.';return;}const t=document.createElement('table'),h=document.createElement('thead'),b=document.createElement('tbody');rows.forEach((r,i)=>{const tr=document.createElement('tr');r.forEach(v=>{const td=document.createElement(i===0?'th':'td');td.textContent=text(v);tr.append(td);});(i===0?h:b).append(tr);});t.append(h,b);el.append(t);}
function controls(){q('[data-scan140]').disabled=pending;q('[data-export140]').disabled=pending||!report;q('[data-history140]').disabled=pending||!report;}
function pciRows(){return report?filterPci(report.pci.rows,q('[data-filter140]').value,q('[data-mode140]').value):[];}
function showPci(){const rows=pciRows(),max=Math.max(0,Math.ceil(rows.length/50)-1);page=Math.max(0,Math.min(page,max));const view=rows.slice(page*50,page*50+50);
 table(q('[data-pci140]'),[['Urządzenie / klasa PCI','Identyfikator / lokalizacja','Stan PnP / usługa'],...view.map(v=>[v.name+' | '+pciClass(v.classCode)+' '+text(v.classCode),v.id+' | '+text(v.location),pnp(v.code)+' | '+text(v.service)])]);
 say('[data-pci-status140]',report?'Pozycje '+(rows.length?page*50+1:0)+'–'+Math.min((page+1)*50,rows.length)+' z '+rows.length+' | źródło: '+(report.pci.complete?'zakończone':'częściowe'):'Brak odczytu.');
 q('[data-prev140]').disabled=page===0||!report;q('[data-next140]').disabled=page>=max||!report;q('[data-pci-export140]').disabled=!report||pending||!rows.length;
}
const translated={capacityLabel:'Pojemność',sizeLabel:'Rozmiar',busLabel:'Magistrala',mediaLabel:'Rodzaj nośnika',healthLabel:'Stan dostawcy',memoryTypeLabel:'Rodzaj pamięci',formLabel:'Format pamięci',chassisLabels:'Typ obudowy'};
function render(r){report=r;page=0;const box=q('[data-groups140]');box.replaceChildren();
 for(const g of r.groups){const det=document.createElement('details'),sum=document.createElement('summary');sum.textContent=g.name+' — '+g.rows.length+' pozycji ('+g.source+', '+(g.complete?'odczyt zakończony':'częściowy / niedostępny')+')';det.append(sum);
 if(!g.rows.length){const p=document.createElement('p');p.textContent='Brak pozycji / N/D; nie oznacza braku komponentu.';det.append(p);}
 for(const [i,row] of g.rows.entries()){const h=document.createElement('h4');h.textContent=(i+1)+'. '+rowName(row,i);const wrap=document.createElement('div');wrap.className='sp-smart-table';const v=decorate(row,i);table(wrap,[['Parametr','Wartość'],...Object.entries(v).filter(([k])=>k!=='name').map(([k,x])=>[labels[k]||translated[k]||k,x])]);det.append(h,wrap);}box.append(det);
 }
 const list=q('[data-errors140]');list.replaceChildren();for(const line of r.errors){const li=document.createElement('li');li.textContent=line;list.append(li);}if(!r.errors.length)list.textContent='Brak zgłoszonych błędów źródeł; nie oznacza pełnej dostępności wszystkich parametrów.';
 say('[data-info140]',r.groups.filter(g=>g.complete).length+'/'+r.groups.length+' źródeł WMI zakończonych • '+r.pci.rows.length+' urządzeń PCI (nie liczba fizycznych kart)'+(r.errors.length||!r.pci.complete?' • odczyt częściowy':''));
 showPci();
}
function scan(){if(pending)return;pending=true;report=null;page=0;controls();q('[data-groups140]').replaceChildren();q('[data-errors140]').replaceChildren();showPci();say('[data-info140]','Odczyt źródeł sprzętu…');try{bridge.postMessage('hardware140:scan');}catch{pending=false;controls();say('[data-info140]','Brak połączenia z hostem Windows.');}}
button.onclick=()=>{if(!d.open)d.showModal();};q('[data-close140]').onclick=()=>d.close();q('[data-scan140]').onclick=scan;
for(const el of [q('[data-filter140]'),q('[data-mode140]')])el.oninput=()=>{page=0;showPci();};
q('[data-prev140]').onclick=()=>{page--;showPci();};q('[data-next140]').onclick=()=>{page++;showPci();};
q('[data-export140]').onclick=()=>{if(report)root.spReports132?.offer('Podzespoly-PC-PCI',reportData(report),false,report.timestamp);};
q('[data-history140]').onclick=()=>{if(report&&root.confirm('Zapisać lokalnie pełny stan podzespołów?')){root.spReports132?.remember('Podzespoly-PC-PCI',reportData(report),true,report.timestamp);say('[data-info140]','Przekazano stan do historii lokalnej.');}};
q('[data-pci-export140]').onclick=()=>{if(report)root.spReports132?.offer('PCI-filtrowane',{schema:'systempulse-pci-filter-v1',timestamp:report.timestamp,source:report.pci.source,complete:report.pci.complete,filter:q('[data-filter140]').value,mode:q('[data-mode140]').value,devices:pciRows().map(v=>({...v,classLabel:pciClass(v.classCode),problemLabel:pnp(v.code)}))},false,report.timestamp);};
bridge.addEventListener('message',e=>{if(!pending||typeof e.data!=='string'||!e.data.startsWith('hardware140:'))return;pending=false;try{const m=JSON.parse(e.data.slice(12));if(m.type==='error')throw Error(m.message||'Odczyt nieudany.');if(m.type!=='inventory')throw Error('Nieznana odpowiedź.');const r=validate(m.report);if(!r)throw Error('Nieprawidłowy raport.');render(r);}catch(err){say('[data-info140]','Błąd: '+err.message);}finally{controls();}});
controls();showPci();
})(typeof window==='undefined'?null:window);
