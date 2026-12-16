(function(root){'use strict';
const text=v=>v===null||v===undefined||v===''?'N/D':String(v);
const flag=v=>v===true?'Tak':v===false?'Nie':'N/D';
const code=(v,entries)=>Number.isInteger(v)?(entries[v]??'N/D (kod '+v+')'):'N/D';
const protectedStatus=v=>code(v,['Ochrona wyłączona','Ochrona włączona','Nieznany stan']);
const locked=v=>code(v,['Dostępny','Zablokowany']);
const conversion=v=>code(v,['Niezaszyfrowany*','Zaszyfrowany*','Szyfrowanie','Odszyfrowywanie','Szyfrowanie wstrzymane','Odszyfrowywanie wstrzymane']);
const encryption=v=>code(v,['Brak','AES-128 + diffuser','AES-256 + diffuser','AES-128','AES-256','Sprzętowe','XTS-AES-128','XTS-AES-256']);
const percent=v=>Number.isInteger(v)&&v>=0&&v<=100?v+'%':'N/D';
const brands={dell:'Dell',hp:'HP',lenovo:'Lenovo',asus:'ASUS',acer:'Acer',msi:'MSI',gigabyte:'Gigabyte',asrock:'ASRock',surface:'Microsoft Surface',samsung:'Samsung',dynabook:'Dynabook / Toshiba',fujitsu:'Fujitsu'};
function brandFor(s){s=String(s||'').toLowerCase();if(s.includes('hewlett')||/\bhp\b/.test(s))return 'hp';if(s.includes('toshiba'))return 'dynabook';if(s.includes('microsoft'))return 'surface';return Object.keys(brands).find(k=>s.includes(k))||'';}
const object=v=>v&&typeof v==='object'&&!Array.isArray(v);
const str=v=>typeof v==='string'?v.slice(0,256):null;
const boolean=v=>typeof v==='boolean'?v:null;
const integer=v=>Number.isInteger(v)&&v>=0&&v<=4294967295?v:null;
function fields(v,keys,fn){return Object.fromEntries(keys.map(k=>[k,fn(v[k])]));}
function validate(r){
 if(!object(r)||r.schema!=='systempulse-security-inventory-v1'||!object(r.computer)||!object(r.firmware)||!object(r.tpm)||!Array.isArray(r.passwordStates)||!Array.isArray(r.volumes)||!Array.isArray(r.errors)||!r.passwordStates.every(object)||!r.volumes.every(object)||r.volumes.length>64||r.passwordStates.length>64||r.errors.length>128||!r.errors.every(x=>typeof x==='string')||typeof r.volumeQuery!=='boolean'||typeof r.timestamp!=='string'||!Number.isFinite(Date.parse(r.timestamp)))return null;
 const volumes=r.volumes.map(v=>({
  name:str(v.name),protection:integer(v.protection),lockState:integer(v.lockState),conversion:integer(v.conversion),encryptionPercent:integer(v.encryptionPercent)<=100?integer(v.encryptionPercent):null,method:integer(v.method),
  errors:Object.fromEntries(['GetProtectionStatus','GetLockStatus','GetConversionStatus','GetEncryptionMethod'].filter(k=>object(v.errors)&&typeof v.errors[k]==='string').map(k=>[k,str(v.errors[k])]))
 }));
 return {schema:r.schema,timestamp:r.timestamp,computer:fields(r.computer,['manufacturer','model','boardManufacturer','boardModel'],str),
  firmware:{...fields(r.firmware,['manufacturer','version','releaseDate','smbios','bootMode'],str),secureBoot:boolean(r.firmware.secureBoot)},
  tpm:{...fields(r.tpm,['present','enabled','activated','owned','sourceAvailable'],boolean),...fields(r.tpm,['specVersion','firmwareVersion'],str)},
  passwordStates:r.passwordStates.map(v=>({...fields(v,['name','source'],str),configured:boolean(v.configured),stateCode:integer(v.stateCode)})),
  volumes,volumeQuery:r.volumeQuery,errors:r.errors.map(str)
 };
}
function readable(r){
 return {schema:r.schema,timestamp:r.timestamp,computer:r.computer,firmware:{...r.firmware,secureBoot:flag(r.firmware.secureBoot)},tpm:{...r.tpm,present:flag(r.tpm.present),enabled:flag(r.tpm.enabled),activated:flag(r.tpm.activated),owned:flag(r.tpm.owned)},passwordStates:r.passwordStates.map(v=>({...v,configured:flag(v.configured)})),volumes:r.volumes.map(v=>({...v,protectionLabel:protectedStatus(v.protection),lockLabel:locked(v.lockState),conversionLabel:conversion(v.conversion),encryptionLabel:encryption(v.method)})),volumeQuery:r.volumeQuery,errors:r.errors,note:'Odczyt lokalnych metadanych. N/D nie oznacza braku zabezpieczeń; ochrona, szyfrowanie i dostępność to odrębne stany. *Dla sprzętowo szyfrowanych dysków dostawca może raportować stan konwersji inaczej. Bez haseł i kluczy.'};
}
if(typeof module!=='undefined')module.exports={validate,readable,flag,protectedStatus,locked,conversion,encryption,percent,brandFor};
if(!root?.chrome?.webview)return;
const bridge=root.chrome.webview,bar=document.getElementById('sp-tools071');if(!bar)return;
const button=document.createElement('button');button.type='button';button.dataset.spTool='true';button.dataset.spToolId='security139';button.textContent='BIOS / TPM / BitLocker';bar.append(button);
const d=document.createElement('dialog');d.className='sp-bench076 sp-report132';
d.innerHTML='<h2>Zabezpieczenia komputera — BIOS i BitLocker</h2><p>Odczyt lokalny, bez zmian ustawień. Program nie pobiera haseł ani kluczy. Brak danych nie oznacza braku zabezpieczenia.</p><div class="sp-smart-actions"><button data-scan139>Odczytaj zabezpieczenia</button><button data-export139 disabled>Raport PDF / Word / Excel / JSON</button><button data-history139 disabled>Zapisz stan w historii</button><button data-close139>Zamknij</button></div><p data-info139 role="status">Odczyt rozpoczyna się na żądanie.</p><h3>Komputer, BIOS / UEFI, Secure Boot</h3><div class="sp-smart-table" data-firmware139></div><h3>TPM</h3><div class="sp-smart-table" data-tpm139></div><h3>Status haseł BIOS (SMBIOS i OEM)</h3><p>Źródła mogą zgłaszać różne stany lub nie obsługiwać tej funkcji. Potwierdź stan w dokumentacji producenta.</p><div class="sp-smart-table" data-password139></div><h3>BitLocker — każdy wolumin osobno</h3><p>Ochrona, blokada i stopień szyfrowania to odrębne informacje. N/D oznacza brak wiarygodnego odczytu. *Dyski z szyfrowaniem sprzętowym mogą zgłaszać konwersję inaczej.</p><div class="sp-smart-table" data-volumes139></div><details><summary>Błędy i ograniczenia odczytu</summary><ul data-errors139></ul></details><h3>Odzyskiwanie dostępu dla właściciela</h3><p>Jeśli Windows nie uruchamia się, otwórz tę pomoc na innym komputerze. Upewnij się, że właściciel wyraził zgodę. Nie resetuj TPM, nie zmieniaj Secure Boot ani ustawień BIOS bez sprawdzonej kopii klucza BitLocker i danych.</p><h4>Zapomniane hasło BIOS / UEFI</h4><p>Wybierz producenta, znajdź instrukcję dla dokładnego modelu i skontaktuj się z autoryzowanym wsparciem. Może być wymagane potwierdzenie własności. Nie ma uniwersalnego hasła ani pewnego odczytu zapomnianego hasła. W niektórych modelach odzyskanie dostępu nie jest możliwe bez naprawy producenta.</p><label>Producent <select data-oem139><option value="">Wybierz producenta</option></select></label> <button data-oem-open139 disabled>Oficjalne wsparcie producenta</button><h4>Klucz odzyskiwania BitLocker</h4><ol><li>Na ekranie odzyskiwania porównaj identyfikator klucza z kopią właściciela.</li><li>Sprawdź konto Microsoft właściciela lub konto służbowe; w firmie poproś administratora IT.</li><li>Sprawdź wydruk, kopię zapisaną na innym nośniku lub USB.</li><li>Jeśli klucz zostanie odnaleziony, właściciel wprowadza go bezpośrednio w oficjalnym oknie Windows, nie w SystemPulse.</li></ol><div class="sp-smart-actions"><button data-help139="personal">Konto Microsoft — moje klucze</button><button data-help139="work">Konto służbowe — moje klucze</button><button data-help139="bitlocker-help">Instrukcja Microsoft</button></div><p>Brak klucza i innych autoryzowanych metod odblokowania może oznaczać brak dostępu do danych. Nie formatuj dysku, jeśli dane są potrzebne.</p>';
document.body.append(d);
const q=s=>d.querySelector(s),say=(s,v)=>q(s).textContent=text(v);
const keys=[['Producent','manufacturer'],['Model','model'],['Producent płyty','boardManufacturer'],['Model płyty','boardModel']];
let report=null,pending=false;
function table(el,rows){el.replaceChildren();if(rows.length<2){el.textContent='Brak pozycji / odczyt niedostępny.';return;}const t=document.createElement('table'),h=document.createElement('thead'),b=document.createElement('tbody');rows.forEach((r,i)=>{const tr=document.createElement('tr');r.forEach(v=>{const td=document.createElement(i===0?'th':'td');td.textContent=text(v);tr.append(td);});(i===0?h:b).append(tr);});t.append(h,b);el.append(t);}
function controls(){q('[data-scan139]').disabled=pending;q('[data-export139]').disabled=pending||!report;q('[data-history139]').disabled=pending||!report;}
function render(r){
 report=r;
 const partial=r.errors.length>0||!r.volumeQuery||!r.volumes.length||r.volumes.some(v=>Object.keys(v.errors).length>0||[v.protection,v.lockState,v.conversion,v.method].some(x=>x===null));
 say('[data-info139]',(partial?'Odczyt częściowy — sprawdź błędy.':'Odczyt zakończony.')+' Woluminy dostawcy BitLocker: '+r.volumes.length+'. Jeśli brak uprawnień, właściciel może uruchomić program ręcznie jako administrator.');
 table(q('[data-firmware139]'),[['Parametr','Wartość'],...keys.map(([label,k])=>[label,r.computer[k]]),['Producent BIOS',r.firmware.manufacturer],['Wersja BIOS',r.firmware.version],['Data BIOS',r.firmware.releaseDate],['SMBIOS',r.firmware.smbios],['Tryb uruchomienia',r.firmware.bootMode],['Secure Boot',flag(r.firmware.secureBoot)]]);
 table(q('[data-tpm139]'),[['Parametr','Wartość'],['TPM zgłoszony',flag(r.tpm.present)],['Włączony',flag(r.tpm.enabled)],['Aktywny',flag(r.tpm.activated)],['Zainicjowany (owned)',flag(r.tpm.owned)],['Specyfikacja',r.tpm.specVersion],['Wersja firmware TPM',r.tpm.firmwareVersion]]);
 table(q('[data-password139]'),[['Nazwa','Ustawione','Kod OEM','Źródło'],...r.passwordStates.map(v=>[v.name,flag(v.configured),v.stateCode,v.source])]);
 table(q('[data-volumes139]'),[['Wolumin','Ochrona','Dostęp','Konwersja','Procent','Algorytm'],...r.volumes.map(v=>[v.name,protectedStatus(v.protection),locked(v.lockState),conversion(v.conversion),percent(v.encryptionPercent),encryption(v.method)])]);
 const list=q('[data-errors139]');list.replaceChildren();for(const line of [...r.errors,...r.volumes.flatMap(v=>Object.entries(v.errors).map(([k,x])=>v.name+' — '+k+': '+x))]){const li=document.createElement('li');li.textContent=line;list.append(li);}
 if(!list.children.length)list.textContent='Brak zgłoszonych błędów; nie wszystkie urządzenia udostępniają wszystkie stany.';
 const oem=brandFor(r.computer.manufacturer)||brandFor(r.computer.boardManufacturer);if(oem){q('[data-oem139]').value=oem;q('[data-oem-open139]').disabled=false;}
}
function scan(){if(pending)return;pending=true;report=null;controls();for(const key of ['firmware','tpm','password','volumes','errors'])q('[data-'+key+'139]').replaceChildren();say('[data-info139]','Odczyt metadanych zabezpieczeń…');try{bridge.postMessage('security139:scan');}catch{pending=false;controls();say('[data-info139]','Brak połączenia z hostem Windows.');}}
button.onclick=()=>{if(!d.open)d.showModal();};q('[data-close139]').onclick=()=>d.close();q('[data-scan139]').onclick=scan;
for(const [id,name] of Object.entries(brands))q('[data-oem139]').append(new Option(name,id));
q('[data-oem139]').onchange=()=>{q('[data-oem-open139]').disabled=!Object.hasOwn(brands,q('[data-oem139]').value);};
q('[data-oem-open139]').onclick=()=>{const id=q('[data-oem139]').value;if(Object.hasOwn(brands,id))bridge.postMessage('security139:help:'+id);};
for(const el of d.querySelectorAll('[data-help139]'))el.onclick=()=>bridge.postMessage('security139:help:'+el.dataset.help139);
q('[data-export139]').onclick=()=>{if(report)root.spReports132?.offer('BIOS-TPM-BitLocker',readable(report),false,report.timestamp);};
q('[data-history139]').onclick=()=>{if(report&&root.confirm('Zapisać stan zabezpieczeń lokalnie w historii? Raport nie zawiera haseł ani kluczy.')){root.spReports132?.remember('BIOS-TPM-BitLocker',readable(report),true,report.timestamp);say('[data-info139]','Przekazano stan do historii lokalnej.');}};
bridge.addEventListener('message',e=>{
 if(!pending||typeof e.data!=='string'||!e.data.startsWith('security139:'))return;
 pending=false;try{const m=JSON.parse(e.data.slice(12));if(m.type==='error')throw Error(m.message||'Odczyt nieudany.');if(m.type!=='inventory')throw Error('Nieznana odpowiedź.');const r=validate(m.report);if(!r)throw Error('Nieprawidłowy raport.');render(r);}catch(err){say('[data-info139]','Błąd: '+err.message);}finally{controls();}
});
controls();
})(typeof window==='undefined'?null:window);
