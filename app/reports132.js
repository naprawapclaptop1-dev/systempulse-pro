(function(root){'use strict';
const enc=new TextEncoder(), clean=s=>String(s).replace(/[\x00-\x08\x0b\x0c\x0e-\x1f\ufffe\uffff]/g,'�'), xml=s=>clean(s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;').replace(/'/g,'&apos;');
const copy=v=>JSON.parse(JSON.stringify(v));
function flatten(v,path='$',out=[]){if(v!==null&&typeof v==='object'){const entries=Object.entries(v);if(!entries.length)out.push([path,Array.isArray(v)?'[]':'{}']);else for(const [k,x] of entries)flatten(x,Array.isArray(v)?`${path}[${k}]`:`${path}.${k}`,out);}else out.push([path,v]);return out;}
const show=v=>v===null?'N/D (null)':v===undefined?'N/D (brak pola)':typeof v==='boolean'?(v?'true':'false'):String(v);
function rowsFor(data){if(data?.schema==='systempulse-comparison-v1'){return [['Parametr','Wynik A','Wynik B','Zmiana B − A','Uwagi'],...data.rows.map(x=>[x.path,x.aPresent?x.a:undefined,x.bPresent?x.b:undefined,x.delta,x.note||''])];}if(data?.schema==='systempulse-results-v1'){return [['Test / przebieg','Parametr','Wartość'],...data.results.flatMap(r=>flatten(r.data).map(([k,v])=>[r.name+' | '+(r.time||'Data pomiaru nieznana'),k,v]))];}return [['Parametr','Wartość'],...flatten(data)];}
const labels={classes:'Klasy efektywności',cpu:'Procesor (CPU)',gpu:'Karta graficzna (GPU)',gpus:'Karty graficzne (GPU)',ram:'Pamięć RAM',memory:'Pamięć',disks:'Dyski',storage:'Nośniki danych',motherboard:'Płyta główna',fans:'Wentylatory',sensors:'Czujniki',battery:'Bateria',batteries:'Baterie',monitors:'Monitory / matryce',network:'Sieć',rows:'Pozycje wyników',groups:'Grupy pomiarów',samples:'Próbki',results:'Wyniki',system:'System operacyjny',devices:'Urządzenia',services:'Usługi Windows',modules:'Moduły',adapters:'Adaptery',drives:'Dyski / woluminy',processors:'Procesory',memorymodules:'Moduły RAM',sticks:'Kości RAM',components:'Podzespoły',controllers:'Kontrolery',interfaces:'Interfejsy',attributes:'Atrybuty SMART',measurements:'Pomiary',summary:'Podsumowanie',errors:'Błędy',mode:'Tryb',inventory:'Inwentaryzacja',computer:'Komputer',firmware:'BIOS / UEFI',tpm:'TPM',passwordstates:'Stan hasła BIOS',volumes:'Woluminy BitLocker'};
const componentKeys=new Set(['classes','disks','gpus','devices','monitors','fans','rows','sensors','groups','results','modules','adapters','drives','processors','memorymodules','sticks','components','controllers','interfaces','batteries','attributes','physicaldisks','logicaldisks','volumes','displays','endpoints','ports','networkadapters','graphicsadapters','cards','cpus','packages','cores','memorydevices','dimms','checks','assessments','patterns','probes','dumps','history','dxgi','passwordstates']);
const object=v=>v!==null&&typeof v==='object'&&!Array.isArray(v);
const itemName=v=>[v.name,v.model,v.label,v.title,v.device,v.letter,v.friendlyName,v.description,v.id,v.api,v.group].find(x=>typeof x==='string'&&x.trim())||'';
function partTitle(k){return labels[k.toLowerCase()]||k;}
function splitArray(k,v){return componentKeys.has(k.toLowerCase())&&Array.isArray(v)&&v.length>0&&v.every(object);}
function hasParts(v){return object(v)&&Object.entries(v).some(([k,x])=>splitArray(k,x)||hasParts(x));}
function individual(data,prefix=''){
 const out=[];
 const add=(title,rows)=>out.push({title:prefix+title,rows:[['Parametr','Wartość'],...rows]});
 const walk=(value,path,title)=>{
  if(!object(value)){add(title,flatten(value,path));return;}
  const own=[],children=[];
  for(const [k,v] of Object.entries(value)){
   const next=path+'.'+k;
   if(splitArray(k,v)){
    v.forEach((item,i)=>{const label=itemName(item);children.push(()=>walk(item,next+'['+i+']',title+' / '+partTitle(k)+' '+(i+1)+(label?' — '+label:'')));});
   }else if(hasParts(v)){children.push(()=>walk(v,next,title+' / '+partTitle(k)));}
   else for(const row of flatten(v,next))own.push(row);
  }
  if(own.length||!children.length)add(title,own.length?own:flatten(value,path));
  for(const child of children)child();
 };
 if(!object(data)){add('Dane',flatten(data));return out;}
 const general=[],children=[];
 for(const [k,v] of Object.entries(data)){
  const path='$.'+k;
  if(splitArray(k,v)){v.forEach((item,i)=>{const label=itemName(item);children.push(()=>walk(item,path+'['+i+']',partTitle(k)+' '+(i+1)+(label?' — '+label:'')));});}
  else if(v!==null&&typeof v==='object')children.push(()=>walk(v,path,partTitle(k)));
  else for(const row of flatten(v,path))general.push(row);
 }
 if(general.length)add('Informacje ogólne',general);
 for(const child of children)child();
 if(!out.length)add('Dane',flatten(data));
 return out;
}
function sections(data){if(data?.schema==='systempulse-section-v1')return [{title:data.title,rows:[['Parametr','Wartość'],...data.rows.map(x=>[x.path,x.value])]}];if(data?.schema==='systempulse-comparison-v1')return [{title:'Porównanie — '+data.test+' | '+data.first+' / '+data.second,rows:rowsFor(data)}];if(data?.schema==='systempulse-results-v1')return data.results.flatMap((r,i)=>individual(r.data,(i+1)+'. '+r.name+' | '+(r.time||'Data pomiaru nieznana')+' — '));return individual(data);}
const identityKeys=['deviceKey','provider','protocol','adapterLuid','serialNumber','serial','serialNo','instanceId','deviceId','pnpDeviceId','id','uuid','luid','busId','letter','model','name','label','title','friendlyName','path','pid','api'];
function identity(v){if(!object(v))return null;const pairs=identityKeys.filter(k=>(typeof v[k]==='string'&&v[k].trim())||typeof v[k]==='number').map(k=>[k,v[k]]);return pairs.length?JSON.stringify(pairs):null;}
// Preserve raw paths, but do not claim a numeric change for differently identified hardware
// or anonymous/reordered list elements. Values remain visible in both columns.
function comparisonIndex(data){
 const map=new Map();
 function walk(v,path,ancestors,uncertain){
  const token=identity(v), chain=token?[...ancestors,token]:ancestors;
  if(object(v)&&Object.hasOwn(v,'index')&&Object.hasOwn(v,'model')&&Object.hasOwn(v,'state')&&Object.hasOwn(v,'data')&&(!/^[a-f0-9]{64}$/.test(v.deviceKey||'')||v.state!=='available'||!Number.isInteger(v.exitCode)||(v.exitCode&7)!==0))uncertain=true;
  if(v!==null&&typeof v==='object'){
   const entries=Object.entries(v);
   if(!entries.length){map.set(path,{value:Array.isArray(v)?'[]':'{}',chain,uncertain});return;}
   if(Array.isArray(v)){
    const tokens=v.map(identity),counts=new Map();
    for(const t of tokens)if(t!==null)counts.set(t,(counts.get(t)||0)+1);
    entries.forEach(([k,x])=>{const t=tokens[Number(k)];walk(x,path+'['+k+']',chain,uncertain||!t||counts.get(t)!==1);});
   }else for(const [k,x] of entries)walk(x,path+'.'+k,chain,uncertain);
  }else map.set(path,{value:v,chain,uncertain});
 }
 walk(data,'$',[],false);return map;
}
function compare(a,b){
 if(a.name!==b.name)throw Error("Różne testy");
 if(validDate(a.time)&&validDate(b.time)&&Date.parse(a.time)>Date.parse(b.time))[a,b]=[b,a];
 const x=comparisonIndex(a.data),y=comparisonIndex(b.data);
 const schemaMismatch=(typeof a.data?.schema==='string'||typeof b.data?.schema==='string')&&a.data?.schema!==b.data?.schema;
 const configKeys=['workload','iterationsPerWorker','totalBufferMiB','nominalTextureMiB','side','width','height','renderer','softwareRendering','mib','drive','seconds','threads','cpuLimit','ramLimit','bytes','mode','copyRequested'];
 const configMismatch=configKeys.some(k=>(Object.hasOwn(a.data||{},k)||Object.hasOwn(b.data||{},k))&&a.data?.[k]!==b.data?.[k]&&['string','number','boolean','undefined'].includes(typeof a.data?.[k])&&['string','number','boolean','undefined'].includes(typeof b.data?.[k]));
 return {schema:'systempulse-comparison-v1',test:a.name,first:a.time,second:b.time,rows:[...new Set([...x.keys(),...y.keys()])].map(path=>{
  const av=x.get(path),bv=y.get(path);let note='',delta=null;
  if(!av||!bv)note='Brak w jednym przebiegu';
  else if(schemaMismatch)note='Różne formaty testu';
  else if(configMismatch)note='Różna konfiguracja testu';
  else if(JSON.stringify(av.chain)!==JSON.stringify(bv.chain))note='Inna lub zmieniona identyfikacja podzespołu';
  else if(av.uncertain||bv.uncertain)note='Brak jednoznacznej identyfikacji pozycji listy';
  else if(typeof av.value==='number'&&typeof bv.value==='number'&&Number.isFinite(bv.value-av.value))delta=bv.value-av.value;
  return {path,aPresent:!!av,bPresent:!!bv,a:av?.value??null,b:bv?.value??null,delta,note};
 })};
}
const crcTable=Array.from({length:256},(_,i)=>{let c=i;for(let j=0;j<8;j++)c=c&1?0xedb88320^(c>>>1):c>>>1;return c>>>0;});
function crc32(b){let c=0xffffffff;for(const x of b)c=crcTable[(c^x)&255]^(c>>>8);return (c^0xffffffff)>>>0;}
function validateOffice151(b,ext){
 if(!(b instanceof Uint8Array)||b.length<22)throw Error('Niepoprawny dokument');
 const v=new DataView(b.buffer,b.byteOffset,b.byteLength), end=b.length-22;
 if(v.getUint32(end,true)!==0x06054b50)throw Error('Brak końca ZIP');
 const start=v.getUint32(end+16,true), count=v.getUint16(end+10,true), names=new Set();
 if(start+v.getUint32(end+12,true)!==end)throw Error('Uszkodzony katalog ZIP');
 let pos=0;while(pos<start){if(pos+30>start||v.getUint32(pos,true)!==0x04034b50||v.getUint16(pos+8,true)!==0)throw Error('Niepoprawny wpis ZIP');const len=v.getUint16(pos+26,true),extra=v.getUint16(pos+28,true),size=v.getUint32(pos+18,true),data=pos+30+len+extra;const name=new TextDecoder().decode(b.subarray(pos+30,pos+30+len));if(data+size>start||names.has(name)||crc32(b.subarray(data,data+size))!==v.getUint32(pos+14,true))throw Error('Uszkodzony wpis ZIP');names.add(name);pos=data+size;}
 if(pos!==start||names.size!==count||!names.has('[Content_Types].xml')||!names.has('_rels/.rels')||!names.has(ext==='docx'?'word/document.xml':'xl/workbook.xml'))throw Error('Niekompletny dokument');return true;
}
function zip(files){let offset=0,local=[],central=[];for(const [name,content] of Object.entries(files)){const n=enc.encode(name),b=enc.encode(content),crc=crc32(b);const h=new Uint8Array(30),v=new DataView(h.buffer);v.setUint32(0,0x04034b50,true);v.setUint16(4,20,true);v.setUint16(6,0x800,true);v.setUint32(14,crc,true);v.setUint32(18,b.length,true);v.setUint32(22,b.length,true);v.setUint16(26,n.length,true);local.push(h,n,b);const ch=new Uint8Array(46),cv=new DataView(ch.buffer);cv.setUint32(0,0x02014b50,true);cv.setUint16(4,20,true);cv.setUint16(6,20,true);cv.setUint16(8,0x800,true);cv.setUint32(16,crc,true);cv.setUint32(20,b.length,true);cv.setUint32(24,b.length,true);cv.setUint16(28,n.length,true);cv.setUint32(42,offset,true);central.push(ch,n);offset+=h.length+n.length+b.length;}
const end=new Uint8Array(22),ev=new DataView(end.buffer);ev.setUint32(0,0x06054b50,true);ev.setUint16(8,Object.keys(files).length,true);ev.setUint16(10,Object.keys(files).length,true);ev.setUint32(12,central.reduce((a,b)=>a+b.length,0),true);ev.setUint32(16,offset,true);const parts=[...local,...central,end],out=new Uint8Array(parts.reduce((a,b)=>a+b.length,0));let pos=0;for(const p of parts){out.set(p,pos);pos+=p.length;}return out;}
const declaration='<?xml version="1.0" encoding="UTF-8" standalone="yes"?>',ct='http://schemas.openxmlformats.org/package/2006/content-types',rels='http://schemas.openxmlformats.org/package/2006/relationships',office='http://schemas.openxmlformats.org/officeDocument/2006/relationships',word='http://schemas.openxmlformats.org/wordprocessingml/2006/main',sheet='http://schemas.openxmlformats.org/spreadsheetml/2006/main';
const types=items=>declaration+`<Types xmlns="${ct}"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/>${items.map(([p,t])=>`<Override PartName="/${p}" ContentType="${t}"/>`).join('')}</Types>`;
const relationships=items=>declaration+`<Relationships xmlns="${rels}">${items.map(([id,type,target])=>`<Relationship Id="${id}" Type="${office}/${type}" Target="${target}"/>`).join('')}</Relationships>`;
const para=(v,bold=false)=>`<w:p><w:r>${bold?'<w:rPr><w:b/></w:rPr>':''}<w:t xml:space="preserve">${xml(show(v))}</w:t></w:r></w:p>`;
function docx(title,data){const tables=sections(data).map(section=>{const rows=section.rows;const table=rows.map((r,i)=>`<w:tr>${i===0?'<w:trPr><w:tblHeader/></w:trPr>':''}${r.map(v=>`<w:tc><w:tcPr><w:tcW w:w="0" w:type="auto"/></w:tcPr>${para(v,i===0)}</w:tc>`).join('')}</w:tr>`).join('');return para(section.title,true)+`<w:tbl><w:tblPr><w:tblW w:w="0" w:type="auto"/><w:tblBorders>${['top','left','bottom','right','insideH','insideV'].map(k=>`<w:${k} w:val="single" w:sz="4" w:color="B9C9D5"/>`).join('')}</w:tblBorders></w:tblPr><w:tblGrid>${rows[0].map(()=>'<w:gridCol w:w="'+Math.floor(10400/rows[0].length)+'"/>').join('')}</w:tblGrid>${table}</w:tbl>${para('')}`;}).join('');return zip({'[Content_Types].xml':types([['word/document.xml','application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml']]),'_rels/.rels':relationships([['rId1','officeDocument','word/document.xml']]),'word/document.xml':declaration+`<w:document xmlns:w="${word}"><w:body>${para('SystemPulse Pro — '+title,true)}${para('Raport lokalny. Brak danych nie oznacza sprawności. '+new Date().toISOString())}${tables}<w:sectPr><w:pgSz w:w="11906" w:h="16838"/><w:pgMar w:top="720" w:right="720" w:bottom="720" w:left="720"/></w:sectPr></w:body></w:document>`});}
function xlsx(title,data){const batches=data?.schema==='systempulse-results-v1'?data.results.map((r,i)=>({name:(i+1)+' '+r.name,title:r.name+' | '+(r.time||'Data pomiaru nieznana'),data:r.data})):[{name:'Wyniki',title,data}];if(!batches.length)batches.push({name:'Wyniki',title,data:{}});const overrides=[['xl/workbook.xml','application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml']],links=[],names=[],files={};for(const [index,batch] of batches.entries()){const id=index+1,sheetName=batch.name.replace(/[\\/?:*\[\]]/g,'-').slice(0,31)||'Wyniki '+id;names.push(`<sheet name="${xml(sheetName)}" sheetId="${id}" r:id="rId${id}"/>`);const path=`xl/worksheets/sheet${id}.xml`;overrides.push([path,'application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml']);links.push(['rId'+id,'worksheet',`worksheets/sheet${id}.xml`]);const all=[['SystemPulse Pro',batch.title],['Wygenerowano UTC',new Date().toISOString()],...sections(batch.data).flatMap(sec=>[[sec.title],...sec.rows,[]])];const rows=[];for(const row of all){if(!row.length){rows.push([]);continue;}const parts=row.map(v=>{if(typeof v!=='string'||v.length<=15000)return [v];return v.match(/[\s\S]{1,15000}/gu)||[''];});const count=Math.max(...parts.map(p=>p.length));for(let i=0;i<count;i++)rows.push(parts.map((p,j)=>p[i]??(j===0&&i>0?'(ciąg dalszy)':'')));}if(rows.length>1048576)throw Error('Raport przekracza limit wierszy Excela. Eksportuj poszczególne testy.');const cells=rows.map((r,i)=>`<row r="${i+1}">${r.map((v,j)=>{const a=String.fromCharCode(65+j)+(i+1);return typeof v==='number'&&Number.isFinite(v)?`<c r="${a}"><v>${v}</v></c>`:`<c r="${a}" t="inlineStr"><is><t xml:space="preserve">${xml(show(v))}</t></is></c>`;}).join('')}</row>`).join('');files[path]=declaration+`<worksheet xmlns="${sheet}"><sheetViews><sheetView workbookViewId="0"/></sheetViews><cols><col min="1" max="1" width="65" customWidth="1"/><col min="2" max="5" width="48" customWidth="1"/></cols><sheetData>${cells}</sheetData></worksheet>`;}return zip({'[Content_Types].xml':types(overrides),'_rels/.rels':relationships([['rId1','officeDocument','xl/workbook.xml']]),'xl/workbook.xml':declaration+`<workbook xmlns="${sheet}" xmlns:r="${office}"><sheets>${names.join('')}</sheets></workbook>`,'xl/_rels/workbook.xml.rels':relationships(links),...files});}
// Dedicated Excel portal: genuine OOXML tables, index and separate full test sheets.
const excelPortalLimit170=100;
function resolveExcelRuns170(items,ids){
 if(!Array.isArray(ids)||!ids.length||ids.length>excelPortalLimit170||new Set(ids).size!==ids.length)throw Error('Wybierz od 1 do 100 różnych przebiegów.');
 const byId=new Map(items.map(r=>[r.id,r]));
 const selected=ids.map(id=>byId.get(id));
 if(selected.some(r=>!r||!validRun(r)))throw Error('Wynik zniknął z historii. Odśwież listę.');
 return selected;
}
// Optional embedded native XY Excel chart; numeric date serial preserves real time spacing.
const chartNs172='http://schemas.openxmlformats.org/drawingml/2006/chart',drawingNs172='http://schemas.openxmlformats.org/drawingml/2006/spreadsheetDrawing',mainDrawing172='http://schemas.openxmlformats.org/drawingml/2006/main';
function addTrendChart172(files,overrides,id,chart,rows){
 const draw=`xl/drawings/drawing${id}.xml`,chartPath=`xl/charts/chart${id}.xml`,shRel=`xl/worksheets/_rels/sheet${id}.xml.rels`;
 overrides.push([draw,'application/vnd.openxmlformats-officedocument.drawing+xml'],[chartPath,'application/vnd.openxmlformats-officedocument.drawingml.chart+xml']);
 files[shRel]=relationships([['rIdChartDrawing','drawing',`../drawings/drawing${id}.xml`]]);
 files[`xl/drawings/_rels/drawing${id}.xml.rels`]=relationships([['rIdChart','chart',`../charts/chart${id}.xml`]]);
 const anchor=(name,col,row)=>`<xdr:${name}><xdr:col>${col}</xdr:col><xdr:colOff>0</xdr:colOff><xdr:row>${row}</xdr:row><xdr:rowOff>0</xdr:rowOff></xdr:${name}>`;
 files[draw]=declaration+`<xdr:wsDr xmlns:xdr="${drawingNs172}" xmlns:a="${mainDrawing172}" xmlns:c="${chartNs172}" xmlns:r="${office}"><xdr:twoCellAnchor>${anchor('from',4,1)}${anchor('to',12,20)}<xdr:graphicFrame macro=""><xdr:nvGraphicFramePr><xdr:cNvPr id="1" name="Trend"/><xdr:cNvGraphicFramePr/></xdr:nvGraphicFramePr><xdr:xfrm><a:off x="0" y="0"/><a:ext cx="0" cy="0"/></xdr:xfrm><a:graphic><a:graphicData uri="${chartNs172}"><c:chart r:id="rIdChart"/></a:graphicData></a:graphic></xdr:graphicFrame><xdr:clientData/></xdr:twoCellAnchor></xdr:wsDr>`;
 const title=text=>`<c:title><c:tx><c:rich><a:bodyPr/><a:lstStyle/><a:p><a:r><a:t>${xml(text)}</a:t></a:r></a:p></c:rich></c:tx><c:overlay val="0"/></c:title>`;
 const dataRef=(col,fmt,values)=>`<c:numRef><c:f>'${xml(chart.sheet)}'!$${col}$2:$${col}$${rows.length}</c:f><c:numCache><c:formatCode>${xml(fmt)}</c:formatCode><c:ptCount val="${values.length}"/>${values.map((v,i)=>`<c:pt idx="${i}"><c:v>${v}</c:v></c:pt>`).join('')}</c:numCache></c:numRef>`;
 const axis=(axisId,cross,pos,label,fmt)=>`<c:valAx><c:axId val="${axisId}"/><c:scaling><c:orientation val="minMax"/></c:scaling><c:delete val="0"/><c:axPos val="${pos}"/>${title(label)}<c:numFmt formatCode="${xml(fmt)}" sourceLinked="0"/><c:majorTickMark val="none"/><c:minorTickMark val="none"/><c:tickLblPos val="nextTo"/><c:crossAx val="${cross}"/><c:crosses val="autoZero"/><c:crossBetween val="midCat"/></c:valAx>`;
 const points=rows.slice(1);
 files[chartPath]=declaration+`<c:chartSpace xmlns:c="${chartNs172}" xmlns:a="${mainDrawing172}"><c:chart>${title(chart.title)}<c:plotArea><c:layout/><c:scatterChart><c:scatterStyle val="lineMarker"/><c:varyColors val="0"/><c:ser><c:idx val="0"/><c:order val="0"/><c:tx><c:v>${xml(chart.unit)}</c:v></c:tx><c:spPr><a:ln w="28575"><a:solidFill><a:srgbClr val="176B58"/></a:solidFill></a:ln></c:spPr><c:marker><c:symbol val="circle"/><c:size val="5"/></c:marker><c:xVal>${dataRef('C','yyyy-mm-dd hh:mm',points.map(r=>r[2]))}</c:xVal><c:yVal>${dataRef('B','General',points.map(r=>r[1]))}</c:yVal><c:smooth val="0"/></c:ser><c:axId val="101"/><c:axId val="102"/></c:scatterChart>${axis(101,102,'b','Czas UTC','yyyy-mm-dd hh:mm')}${axis(102,101,'l',chart.unit,'General')}</c:plotArea><c:plotVisOnly val="1"/><c:dispBlanksAs val="gap"/></c:chart></c:chartSpace>`;
}
function excelWorkbook170(batches){
 if(!batches.length||batches.length>excelPortalLimit170+1)throw Error('Niepoprawna liczba arkuszy.');
 const overrides=[['xl/workbook.xml','application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml'],['xl/styles.xml','application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml']],links=[],names=[],files={};let characters=0;
 for(const [index,batch] of batches.entries()){
  const id=index+1,sheetName=batch.name.replace(/[\\/?:*\[\]]/g,'-').replace(/'/g,'-').slice(0,31)||'Arkusz '+id;
  names.push(`<sheet name="${xml(sheetName)}" sheetId="${id}" r:id="rId${id}"/>`);
  const path=`xl/worksheets/sheet${id}.xml`;overrides.push([path,'application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml']);links.push(['rId'+id,'worksheet',`worksheets/sheet${id}.xml`]);
  const rows=[];let width=1;
  for(const row of batch.rows){
   const parts=row.map(v=>typeof v==='string'&&v.length>15000?v.match(/[\s\S]{1,15000}/gu):[v]);
   const count=parts.length?Math.max(...parts.map(p=>p.length)):1;width=Math.max(width,row.length);
   for(let i=0;i<count;i++)rows.push(parts.map((part,j)=>part[i]??(j===0&&i>0?'(ciąg dalszy)':'')));
   if(rows.length>1048576||width>26)throw Error('Przekroczono limit arkusza. Zmniejsz zakres.');
  }
  const ref='A1:'+String.fromCharCode(64+width)+Math.max(1,rows.length);
  const cells=rows.map((r,i)=>{
   const line=`<row r="${i+1}">${r.map((v,j)=>{const a=String.fromCharCode(65+j)+(i+1),style=i===0?' s="1"':batch.chart&&j===2?' s="2"':'';return typeof v==='number'&&Number.isFinite(v)?`<c r="${a}"${style}><v>${v}</v></c>`:`<c r="${a}"${style} t="inlineStr"><is><t xml:space="preserve">${xml(show(v))}</t></is></c>`;}).join('')}</row>`;
   characters+=line.length;if(characters>32*1024*1024)throw Error('Skoroszyt przekracza limit rozmiaru. Eksportuj mniejsze partie.');return line;
  }).join('');
  if(batch.chart)addTrendChart172(files,overrides,id,batch.chart,rows);
  files[path]=declaration+`<worksheet xmlns="${sheet}" xmlns:r="${office}"><dimension ref="${ref}"/><sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/><selection pane="bottomLeft" activeCell="A2" sqref="A2"/></sheetView></sheetViews><sheetFormatPr defaultRowHeight="15"/><cols>${Array.from({length:width},(_,j)=>`<col min="${j+1}" max="${j+1}" width="${batch.widths?.[j]||40}" customWidth="1"/>`).join('')}</cols><sheetData>${cells}</sheetData>${batch.filter?`<autoFilter ref="${ref}"/>`:''}${batch.chart?'<drawing r:id="rIdChartDrawing"/>':''}</worksheet>`;
 }
 links.push(['rIdStyles','styles','styles.xml']);
 files['xl/styles.xml']=declaration+`<styleSheet xmlns="${sheet}"><fonts count="2"><font><sz val="11"/><name val="Calibri"/></font><font><b/><color rgb="FFFFFFFF"/><sz val="11"/><name val="Calibri"/></font></fonts><fills count="3"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FF176B58"/><bgColor indexed="64"/></patternFill></fill></fills><borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="3"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/><xf numFmtId="0" fontId="1" fillId="2" borderId="0" xfId="0" applyFont="1" applyFill="1"/><xf numFmtId="22" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/></cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>`;
 return zip({'[Content_Types].xml':types(overrides),'_rels/.rels':relationships([['rId1','officeDocument','xl/workbook.xml']]),'xl/workbook.xml':declaration+`<workbook xmlns="${sheet}" xmlns:r="${office}"><sheets>${names.join('')}</sheets></workbook>`,'xl/_rels/workbook.xml.rels':relationships(links),...files});
}
function excelRuns170(items,ids){
 const chosen=resolveExcelRuns170(items,ids);
 const sheetNames=chosen.map((r,i)=>(i+1)+' '+r.name.replace(/[\\/?:*\[\]']/g,'-').slice(0,26));
 const batches=[{name:'Indeks',filter:true,widths:[12,44,28,30,44],rows:[['Nr','Test','Data pomiaru UTC','Format raportu','Arkusz'],...chosen.map((r,i)=>[i+1,r.name,validDate(r.time)||'Data nieznana',r.data?.schema||'Brak oznaczenia',sheetNames[i]])]}];
 chosen.forEach((r,i)=>batches.push({name:sheetNames[i],widths:[48,65,48,48,48],rows:[['Sekcja / parametr','Wartość / szczegóły'],['Test',r.name],['Data pomiaru UTC',validDate(r.time)||'Data nieznana'],...sections(r.data).flatMap(sec=>[[sec.title],...sec.rows,[]])]}));
 return excelWorkbook170(batches);
}
function excelCatalog170(rows){
 if(!Array.isArray(rows)||!rows.length||rows.length>100)throw Error('Brak dodatków do eksportu.');
 return excelWorkbook170([{name:'Dodatki',filter:true,widths:[28,22,32,70,26,15,12],rows:[['Id','Kategoria','Nazwa','Opis','Dostępność przycisku','Ulubiony','Pozycja ostatnich'],...rows.map(r=>[r.id,r.group,r.name,r.description,r.status,r.favorite?'Tak':'Nie',r.recent??''])]}]);
}
// Preview is bounded for display only. Exports retain the original full data.
const excelPage171=100;
function previewText171(value){const text=show(value);return text.length>600?text.slice(0,600)+'… [pełna wartość w XLSX]':text;}
function pageRows171(rows,offset=0){
 if(!Number.isSafeInteger(offset)||offset<0)throw Error('Niepoprawna strona.');
 const total=Math.max(0,rows.length-1),start=Math.min(offset,Math.max(0,Math.floor((total-1)/excelPage171)*excelPage171));
 return {header:rows[0].map(previewText171),rows:rows.slice(start+1,start+1+excelPage171).map(r=>r.map(previewText171)),offset:start,total};
}
function excelPreview171(items,id,index=0,offset=0){
 const [run]=resolveExcelRuns170(items,[id]),parts=sections(run.data);
 if(!Number.isSafeInteger(index)||index<0||index>=parts.length)throw Error('Sekcja jest niedostępna.');
 return {name:run.name,time:validDate(run.time),sections:parts.map(x=>({title:previewText171(x.title),rows:x.rows.length-1})),index,...pageRows171(parts[index].rows,offset)};
}
function excelSection171(items,id,index){
 const [run]=resolveExcelRuns170(items,[id]),parts=sections(run.data);
 if(!Number.isSafeInteger(index)||index<0||index>=parts.length)throw Error('Sekcja jest niedostępna.');
 const sec=parts[index];
 return excelWorkbook170([{name:'Informacje',widths:[30,65],rows:[['Parametr','Wartość'],['Test',run.name],['Data UTC',validDate(run.time)||'Data nieznana'],['Sekcja',sec.title]]},{name:'Sekcja',filter:true,widths:[65,55,48,48,48],rows:sec.rows}]);
}
function excelComparison171(items,ids){
 if(!Array.isArray(ids)||ids.length!==2)throw Error('Wybierz dokładnie dwa różne przebiegi.');
 let [a,b]=resolveExcelRuns170(items,ids);
 if(a.name!==b.name)throw Error('Wybierz dwa przebiegi tego samego testu.');
 if(validDate(a.time)&&validDate(b.time)&&Date.parse(a.time)>Date.parse(b.time))[a,b]=[b,a];
 const data=compare(a,b),chronological=!!(validDate(a.time)&&validDate(b.time)&&Date.parse(a.time)!==Date.parse(b.time));
 const summary={total:data.rows.length,comparable:data.rows.filter(r=>typeof r.delta==='number').length,changed:data.rows.filter(r=>typeof r.delta==='number'&&r.delta!==0).length,unavailable:data.rows.filter(r=>typeof r.delta!=='number').length};
 const note=chronological?'A jest wcześniejszym pomiarem, B późniejszym. Nie oznacza automatycznie naprawy.':'Brak jednoznacznej kolejności czasowej; A i B zgodnie z kolejnością wyboru.';
 return {a,b,data,summary,note};
}
function excelComparePreview171(items,ids,offset=0){
 const {a,b,data,summary,note}=excelComparison171(items,ids);
 return {name:a.name,a:validDate(a.time),b:validDate(b.time),summary,note,...pageRows171(rowsFor(data),offset)};
}
function excelCompareWorkbook171(items,ids){
 const {a,b,data,summary,note}=excelComparison171(items,ids);
 const original=(r,name)=>({name,widths:[58,58,48,48,48],rows:[['Sekcja / parametr','Wartość / szczegóły'],['Test',r.name],['Data UTC',validDate(r.time)||'Data nieznana'],...sections(r.data).flatMap(sec=>[[sec.title],...sec.rows,[]])]});
 return excelWorkbook170([{name:'Podsumowanie',widths:[42,80],rows:[['Parametr','Wartość'],['Test',a.name],['Data A UTC',validDate(a.time)||'Data nieznana'],['Data B UTC',validDate(b.time)||'Data nieznana'],['Kolejność',note],['Wszystkie pozycje',summary.total],['Porównywalne liczbowe',summary.comparable],['Zmienione liczbowe',summary.changed],['Brak wyliczonej różnicy',summary.unavailable],['Interpretacja','B − A to różnica liczbowa, nie automatyczna poprawa lub pogorszenie. Sprawdź identyfikację i warunki testu.']]},{name:'Porównanie',filter:true,widths:[62,42,42,23,65],rows:rowsFor(data)},original(a,'Wynik A'),original(b,'Wynik B')]);
}
// Series are derived from selected saved reports using the existing diagnostic trend engine.
function excelTrends172(items,ids,calc){
 const runs=resolveExcelRuns170(items,ids);
 if(typeof calc!=='function')throw Error('Moduł trendów niedostępny.');
 const report=calc(runs);
 return {scope:report.scope,sourceRuns:runs.length,rows:report.rows.filter(r=>Array.isArray(r.points)&&r.points.length>0&&r.points.every(p=>validDate(p.date)&&Number.isFinite(p.value)))};
}
function excelTrendWorkbook172(items,ids,seriesId,calc){
 const report=excelTrends172(items,ids,calc),r=report.rows.find(x=>x.id===seriesId);
 if(!r)throw Error('Wybrana seria jest niedostępna.');
 const values=r.points.map(p=>p.value),min=values.reduce((a,b)=>Math.min(a,b),Infinity),max=values.reduce((a,b)=>Math.max(a,b),-Infinity);
 const dataRows=[['Data pomiaru UTC','Wartość ('+r.unit+')','Czas UTC (Excel)'],...r.points.map(p=>[p.date,p.value,Date.parse(p.date)/86400000+25569])];
 return excelWorkbook170([{name:'Podsumowanie',widths:[35,80],rows:[['Parametr','Wartość'],['Seria',r.name],['Jednostka',r.unit],['Przebiegi w zakresie',report.sourceRuns],['Punkty',values.length],['Minimum',min],['Maksimum',max],['Ostatni wynik',r.last],['Zmiana vs poprzedni',r.delta],['Pominięte sprzeczne daty',r.conflicts],['Uwagi',r.note],['Ostrzeżenie',r.warning||'Brak zgłoszonego ostrzeżenia'],['Zakres',report.scope]]},{name:'Pomiary',filter:true,widths:[30,24,27],rows:dataRows,chart:{sheet:'Pomiary',title:r.name.slice(0,200),unit:r.unit}}]);
}
// Preserve measurement dates rather than using the export/import time.
function validDate(v){if(typeof v!=='string'||!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/.test(v)||!/(Z|[+-]\d{2}:\d{2})$/i.test(v))return null;const t=Date.parse(v);return Number.isFinite(t)?new Date(t).toISOString():null;}
function measurementDate(data,original){return validDate(original)||['measurementTime','ended','endedUtc','finishedUtc','timestamp','capturedUtc','collectedAt','finishedAt','generatedAt','started','startedUtc'].map(k=>validDate(data?.[k])).find(Boolean)||null;}
function filterRuns(items,query='',kind='',from='',to=''){const needle=query.trim().toLocaleLowerCase('pl');return items.filter(r=>{const time=validDate(r.time);const day=time?.slice(0,10);return (!kind||r.name===kind)&&(!needle||r.name.toLocaleLowerCase('pl').includes(needle))&&(!from||(day&&day>=from))&&(!to||(day&&day<=to));});}
function selectSection(data,index){const sec=sections(data)[index];if(!sec||sec.rows[0].length!==2)throw Error('Wybierz sekcję podzespołu.');return {schema:'systempulse-section-v1',title:sec.title,rows:sec.rows.slice(1).map(([path,value])=>({path,value}))};}
const archiveSchema='systempulse-results-v1',legacyKey='sp-results132-v1',maxArchiveBytes=32*1024*1024;
function validRun(r){return r&&typeof r.id==='string'&&r.id.trim()&&r.id.length<=200&&typeof r.name==='string'&&r.name.trim()&&r.name.length<=2048&&(typeof r.time==='string'||r.time===null)&&r.data!=null;}
function archive(items){return {schema:archiveSchema,results:items};}
function readLocal(storage){try{const a=JSON.parse(storage.getItem(legacyKey)||'[]');if(!Array.isArray(a))return [];const seen=new Set();return a.filter(r=>validRun(r)&&!seen.has(r.id)&&seen.add(r.id));}catch{return [];}}
function normalizeRunName(name){return String(name).replace(/\.json$/i,'').replace(/^systempulse[-_ ]*/i,'').trim().slice(0,2048)||'Test';}
function runSignature(r){return JSON.stringify([r.name,validDate(r.time),r.data]);}
function buildImports(existing,payload,fileName,makeId,now){
 if(!payload||typeof payload!=='object')throw Error('Nieprawidłowy raport');
 let incoming;
 if(payload.schema===archiveSchema){
  if(!Array.isArray(payload.results)||payload.results.some(r=>!r||typeof r.name!=='string'||!r.name.trim()||r.data==null))throw Error('Nieprawidłowy przebieg');
  incoming=payload.results;
 }else incoming=[{name:fileName.replace(/-\d{4}-\d{2}-\d{2}T.*\.json$/i,''),data:payload}];
 const ids=new Map(existing.map(r=>[r.id,r])),signatures=new Set(existing.map(runSignature)),added=[];
 for(const raw of incoming){
  const r={id:typeof raw.id==='string'&&raw.id.trim()&&raw.id.length<=200?raw.id:null,name:normalizeRunName(raw.name),time:measurementDate(raw.data,raw.time),recordedAt:validDate(raw.recordedAt)||now(),data:copy(raw.data)};
  const sig=runSignature(r);
  if(r.id&&ids.has(r.id)&&runSignature(ids.get(r.id))===sig||signatures.has(sig)&&(!r.id||ids.has(r.id)))continue;
  if(!r.id||ids.has(r.id)){do{r.id=makeId();}while(ids.has(r.id));}
  ids.set(r.id,r);signatures.add(sig);added.push(r);
 }
 return added;
}
// Native storage is authoritative after successful loading. Legacy WebView data is
// migrated only when no native archive exists; new captures during loading are merged.
function createHistoryStore(items,{storage,send,onChange=()=>{},schedule=(f,ms)=>setTimeout(f,ms),cancel=t=>clearTimeout(t)}){
 let phase=send?'loading':'browser',pending=[],dirty=false,flight=0,sequence=0,timer=null,error='';
 const notify=()=>onChange();
 const stopTimer=()=>{if(timer!==null){cancel(timer);timer=null;}};
 const writeLocal=()=>{try{storage.setItem(legacyKey,JSON.stringify(items));return true;}catch{return false;}};
 const status=()=>{
  if(phase==='loading')return 'Wczytywanie trwałej historii Windows…';
  if(phase==='failed')return 'Historia Windows niedostępna. '+error+' Pobierz kopię JSON przed zamknięciem.';
  if(phase==='browser')return error||'Zapis w pamięci przeglądarki (ograniczona pojemność).';
  if(error)return 'Niezapisane zmiany. '+error+' Pobierz kopię lub ponów zapis.';
  if(flight||dirty)return 'Zapis historii na dysku…';
  return 'Historia Windows zapisana lokalnie (do 32 MiB).';
 };
 function failLoad(message){stopTimer();phase='failed';error=message;dirty=pending.length>0;writeLocal();notify();}
 function flush(){
  if(phase!=='ready'||flight||!dirty)return;
  try{
   const json=JSON.stringify(archive(items));
   if(enc.encode(json).length>maxArchiveBytes)throw Error('Limit historii 32 MiB.');
   dirty=false;flight=++sequence;error='';
   const id=flight;
   timer=schedule(()=>{if(flight!==id)return;flight=0;dirty=true;error='Brak potwierdzenia zapisu.';notify();},30000);
   send('history135:save:'+id+':'+json);
  }catch(e){stopTimer();flight=0;dirty=true;error=e.message;}
 }
 function start(){
  if(phase==='loading'){try{timer=schedule(()=>failLoad('Brak odpowiedzi programu.'),15000);send('history135:load');}catch(e){failLoad(e.message);}}
  notify();
 }
 function changed(newRuns=[]){
  if(phase==='loading'){for(const r of newRuns)pending.push(r);writeLocal();}
  else if(phase==='browser'||phase==='failed'){const ok=writeLocal();if(phase==='browser')error=ok?'':'Limit pamięci przeglądarki. Pobierz kopię przed zamknięciem.';else dirty=true;}
  else{dirty=true;flush();}
  notify();
 }
 function receive(message){
  if(typeof message!=='string'||!message.startsWith('history135:'))return false;
  if(message.startsWith('history135:loaded:')&&phase==='loading'){
   try{
    const body=JSON.parse(message.slice('history135:loaded:'.length));
    if(body!==null&&(!body||body.schema!==archiveSchema||!Array.isArray(body.results)||body.results.some(r=>!validRun(r))||new Set(body.results.map(r=>r.id)).size!==body.results.length))throw Error('Nieprawidłowa historia Windows.');
    stopTimer();phase='ready';error='';
    if(body!==null){
     const known=new Set(body.results.map(r=>r.id));items.length=0;for(const r of body.results)items.push(r);
     for(const r of pending)if(!known.has(r.id)){items.push(r);known.add(r.id);dirty=true;}
    }else dirty=true;
    pending=[];flush();notify();
   }catch(e){failLoad(e.message);}
  }else if(message.startsWith('history135:saved:')&&phase==='ready'){
   const id=Number(message.slice('history135:saved:'.length));
   if(id!==flight||!flight)return true;
   stopTimer();flight=0;error='';
   // Only clear the old storage after native storage confirms a complete write.
   if(!dirty)try{storage.removeItem(legacyKey);}catch{}
   flush();notify();
  }else if(message.startsWith('history135:error:')){
   const rest=message.slice('history135:error:'.length),sep=rest.indexOf(':'),id=rest.slice(0,sep),detail=rest.slice(sep+1);
   if(id==='load'&&phase==='loading')failLoad(detail);
   else if(phase==='ready'&&flight&&Number(id)===flight){stopTimer();flight=0;dirty=true;error=detail;notify();}
  }
  return true;
 }
 function retry(){if(phase==='ready'&&dirty&&!flight){flush();notify();}}
 return {start,changed,receive,retry,status,canEdit:()=>phase!=='loading',canRetry:()=>phase==='ready'&&dirty&&!flight,hasUnsaved:()=>!!flight||dirty||phase==='loading'&&items.length>0||phase==='browser'&&!!error};
}
if(typeof module!=='undefined')module.exports={validateOffice151,flatten,rowsFor,sections,compare,docx,xlsx,crc32,validDate,measurementDate,filterRuns,selectSection,validRun,readLocal,buildImports,createHistoryStore,archive,excelRuns170,excelCatalog170,resolveExcelRuns170,excelPortalLimit170,excelPreview171,excelSection171,excelComparison171,excelComparePreview171,excelCompareWorkbook171,excelTrends172,excelTrendWorkbook172};
if(!root?.document)return;
const doc=root.document,bar=doc.getElementById('sp-tools071'),bridge135=root.chrome?.webview;let captureOnly=false,current=null,busy=false;
let storage135;try{storage135=root.localStorage;}catch{storage135={getItem(){return null},setItem(){throw Error('Brak pamięci lokalnej')},removeItem(){}};}
const history=readLocal(storage135),makeId=()=>root.crypto?.randomUUID?.()||Date.now()+'-'+Math.random(),now=()=>new Date().toISOString();
const store135=createHistoryStore(history,{storage:storage135,send:bridge135?message=>bridge135.postMessage(message):null,onChange:()=>{if(center.open)refresh();}});
function remember(name,data,force=false,originalTime=null,imported=false){if(data==null)return null;const normalized=normalizeRunName(name),value=copy(data),signature=JSON.stringify(value),last=[...history].reverse().find(x=>x.name===normalized);if(!force&&last&&JSON.stringify(last.data)===signature)return last;const r={id:makeId(),name:normalized,time:measurementDate(value,originalTime)||(imported?null:now()),recordedAt:now(),data:value};history.push(r);store135.changed([r]);return r;}
function download(name,ext,bytes,mime){if(ext==='docx'||ext==='xlsx')validateOffice151(bytes,ext);if(ext==='json')JSON.parse(bytes);const u=URL.createObjectURL(new Blob([bytes],{type:mime}));const a=doc.createElement('a');a.href=u;a.download='SystemPulse-'+name.replace(/[^\p{L}\p{N}_.-]+/gu,'-').slice(0,95)+'-'+new Date().toISOString().replace(/[:.]/g,'-')+'.'+ext;doc.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(u),15000);}
const panel=doc.createElement('dialog');panel.className='sp-bench076 sp-report132';panel.innerHTML='<h2 data-title>Wyniki diagnostyki</h2><p data-info role="status"></p><div class="sp-smart-actions"><button data-format="pdf">PDF</button><button data-format="docx">Word (.docx)</button><button data-format="xlsx">Excel (.xlsx)</button><button data-format="json">JSON</button><button data-close>Zamknij</button></div><label>Zakres eksportu <select data-section><option value="">Cały raport</option></select></label><div class="sp-smart-table" data-preview></div>';doc.body.append(panel);const q=s=>panel.querySelector(s);
const print=doc.createElement('article');print.id='sp-print132';print.hidden=true;panel.append(print);
function makeTable(rows){const t=doc.createElement('table');const head=doc.createElement('thead'),body=doc.createElement('tbody');rows.forEach((r,i)=>{const tr=doc.createElement('tr');r.forEach(v=>{const td=doc.createElement(i===0?'th':'td');td.textContent=show(v);tr.append(td);});(i===0?head:body).append(tr);});t.append(head,body);return t;}
function dateLabel(t){return validDate(t)?new Date(t).toLocaleString():'Data pomiaru nieznana';}
function preview(){const selection=q('[data-section]').value;const data=selection===''?current.data:selectSection(current.data,Number(selection));q('[data-preview]').replaceChildren();let remaining=100,total=0;const parts=sections(data);for(const section of parts){total+=section.rows.length-1;if(remaining<=0)continue;const h=doc.createElement('h3');h.textContent=section.title;const part=section.rows.slice(1,remaining+1);q('[data-preview]').append(h,makeTable([section.rows[0],...part]));remaining-=part.length;}q('[data-info]').textContent='Data pomiaru: '+dateLabel(current.time)+'. Sekcje: '+parts.length+' · Parametry: '+total+'. '+(total>100?'Podgląd: 100 pozycji; eksport: wszystkie. ':'Eksport obejmuje wybrany zakres. ')+store135.status();}
function offer(name,data,store=true,originalTime=null){if(data==null)return;const saved=store?remember(name,data,captureOnly):null;if(captureOnly)return;current={name:String(name).replace(/\.json$/i,'').replace(/^systempulse[-_ ]*/i,''),data:copy(data),time:measurementDate(data,originalTime||saved?.time)};q('[data-title]').textContent='Wyniki — '+current.name;const sel=q('[data-section]');sel.replaceChildren(new Option('Cały raport',''));sections(current.data).forEach((sec,i)=>{if(sec.rows[0].length===2)sel.append(new Option(sec.title,String(i)));});sel.disabled=sel.options.length===1;preview();if(!panel.open)panel.showModal();}
q('[data-section]').onchange=preview;
function selected(){const sel=q('[data-section]').value;if(sel==='')return {name:current.name,data:current.data};const index=Number(sel),data=selectSection(current.data,index);let time=current.time;if(current.data?.schema==='systempulse-results-v1'){let n=index;for(const run of current.data.results){const count=individual(run.data).length;if(n<count){time=run.time;break;}n-=count;}}data.measurementTime=time;return {name:current.name+'-'+data.title,data};}
function finishPDF(message){busy=false;q('[data-section]').disabled=q('[data-section]').options.length===1;doc.body.classList.remove('sp-print-mode132');print.hidden=true;print.replaceChildren();q('[data-info]').textContent=message;for(const el of panel.querySelectorAll('button'))el.disabled=false;}
function pdf(){if(busy)return;const chosen=selected();busy=true;q('[data-section]').disabled=true;for(const el of panel.querySelectorAll('button'))el.disabled=true;const h=doc.createElement('h1');h.textContent='SystemPulse Pro — '+chosen.name;const p=doc.createElement('p');p.textContent='Data pomiaru: '+dateLabel(chosen.data.measurementTime||current.time)+' • Wygenerowano: '+new Date().toLocaleString()+' • Brak danych nie oznacza sprawności.';print.replaceChildren(h,p);for(const section of sections(chosen.data)){const heading=doc.createElement('h2');heading.textContent=section.title;print.append(heading,makeTable(section.rows));}print.hidden=false;doc.body.classList.add('sp-print-mode132');if(root.chrome?.webview){try{root.chrome.webview.postMessage('report104:pdf');}catch(e){finishPDF('Nie udało się uruchomić zapisu PDF: '+e.message);}}else{try{root.print();}finally{finishPDF('Zakończono okno drukowania.');}}}
for(const el of panel.querySelectorAll('[data-format]'))el.onclick=()=>{if(!current||busy)return;try{const {name,data}=selected();switch(el.dataset.format){case 'pdf':pdf();break;case 'docx':download(name,'docx',docx(name+' | pomiar: '+dateLabel(data.measurementTime||current.time),data),'application/vnd.openxmlformats-officedocument.wordprocessingml.document');break;case 'xlsx':download(name,'xlsx',xlsx(name+' | pomiar: '+dateLabel(data.measurementTime||current.time),data),'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');break;case 'json':download(name,'json',JSON.stringify(data,null,2),'application/json');break;}if(!busy)q('[data-info]').textContent='Przekazano plik do zapisania.';}catch(e){if(busy)finishPDF('Błąd PDF: '+e.message);else q('[data-info]').textContent='Błąd eksportu: '+e.message;}};
q('[data-close]').onclick=()=>{if(!busy)panel.close();};panel.addEventListener('cancel',e=>{if(busy)e.preventDefault();});root.chrome?.webview?.addEventListener('message',e=>{if(busy&&typeof e.data==='string'&&e.data.startsWith('report104:result:'))finishPDF(e.data.slice('report104:result:'.length));});
const center=doc.createElement('dialog');center.className='sp-bench076 sp-report132';center.innerHTML='<h2>Panel serwisowy — wyniki i porównania</h2><p>Historia lokalna, bez danych klientów, wycen i przyjmowania sprzętu. Wybierz przebiegi tego samego testu do porównania. Różnica liczbowa nie oznacza automatycznie poprawy ani pogorszenia. Dla zmienionej lub niejednoznacznej identyfikacji podzespołu różnica nie jest wyliczana.</p><p data-state role="status"></p><label>Szukaj testu <input data-search type="search" placeholder="np. CPU, SSD, RAM"></label><label>Rodzaj testu <select data-kind></select></label><label>Od (UTC) <input data-from type="date"></label><label>Do (UTC) <input data-to type="date"></label><button data-reset>Wyczyść filtry</button><label>Wynik A <select data-a></select></label><label>Wynik B <select data-b></select></label><div class="sp-smart-actions"><button data-one>Raport A</button><button data-two>Raport B</button><button data-compare>Porównaj A / B</button><button data-dashboard137>Pulpit diagnostyczny PRO</button><button data-assess136>Ocena i zalecenia dla wyniku A</button><button data-trends136>Trendy temperatur, wydajności i SMART</button><button data-temps136>Zapisz bieżące temperatury</button><button data-all>Pełny raport wszystkich zapisanych testów</button><button data-filtered>Raport wyników z filtra</button><button data-backup>Zapisz kopię całej historii (JSON)</button><button data-import>Import / przywróć kopię JSON</button><button data-delete>Usuń wybrany wynik A</button><button data-retry>Ponów zapis historii</button><input data-file type="file" accept=".json,application/json" hidden><button data-refresh>Odśwież</button><button data-clear>Wyczyść historię wyników</button><button data-close>Zamknij</button></div>';doc.body.append(center);const c=s=>center.querySelector(s),get=s=>history.find(x=>x.id===c(s).value);
function visible(){return filterRuns(history,c('[data-search]').value,c('[data-kind]').value,c('[data-from]').value,c('[data-to]').value);}
function refresh(){const kind=c('[data-kind]'),oldKind=kind.value;kind.replaceChildren(new Option('Wszystkie testy',''));for(const name of [...new Set(history.map(r=>r.name))].sort((a,b)=>a.localeCompare(b,'pl')))kind.append(new Option(name,name));if([...kind.options].some(o=>o.value===oldKind))kind.value=oldKind;const filtered=visible();for(const sel of [c('[data-a]'),c('[data-b]')]){const old=sel.value;sel.replaceChildren(new Option('— wybierz —',''));for(const r of [...filtered].reverse())sel.append(new Option(r.name+' | '+dateLabel(r.time),r.id));if(filtered.some(r=>r.id===old))sel.value=old;}c('[data-state]').textContent='Widoczne: '+filtered.length+' / '+history.length+' przebiegów. '+store135.status();c('[data-delete]').disabled=!store135.canEdit();c('[data-clear]').disabled=!store135.canEdit();c('[data-import]').disabled=!store135.canEdit();c('[data-retry]').disabled=!store135.canRetry();}
for(const attr of ['data-search','data-kind','data-from','data-to'])c('['+attr+']').addEventListener(attr==='data-search'?'input':'change',refresh);
// Local diagnostic dashboard. All reports use the same export panel (PDF/Word/Excel/JSON).
const dash137=doc.createElement('dialog');dash137.className='sp-bench076 sp-report132';
dash137.innerHTML='<h2>Pulpit diagnostyczny PRO</h2><p data-dash-scope137></p><div class="sp-dash-controls137"><label>Zakres wyników <select data-dash-mode137><option value="latest">Ostatni znany wg nazwy i formatu (oraz bez daty)</option><option value="all">Wszystkie przebiegi</option></select></label><label>Podzespół / kategoria <select data-dash-category137><option value="">Wszystkie kategorie</option></select></label><label>Stan obserwacji <select data-dash-status137><option value="">Wszystkie stany</option><option value="warn">UWAGA</option><option value="unknown">N/D</option><option value="ok">Brak wykrytej niezgodności</option><option value="measurement">Pomiar / informacja</option><option value="na">Nie dotyczy</option></select></label></div><div class="sp-dash-stats137" data-dash-stats137></div><div class="sp-smart-actions"><button data-dash-refresh137>Odśwież</button><button data-dash-report137>Raport bieżącego zakresu</button><button data-dash-full137>Pełny raport pulpitu</button><button data-dash-close137>Zamknij</button></div><h3>Kategorie diagnostyczne</h3><div class="sp-smart-table" data-dash-groups137></div><h3>Obserwacje i zalecenia</h3><p data-dash-detail137 role="status"></p><div class="sp-smart-table sp-dash-observations137" data-dash-rows137></div>';
doc.body.append(dash137);const u137=s=>dash137.querySelector(s);let dashboard137=null,shown137=null;
function refreshDashboard137(){
 if(!root.spDashboard137)return;
 dashboard137=root.spDashboard137.build(visible(),{mode:u137('[data-dash-mode137]').value});
 renderDashboard137();
}
function renderDashboard137(){
 if(!dashboard137)return;
 const cat=u137('[data-dash-category137]').value,status=u137('[data-dash-status137]').value;
 shown137=root.spDashboard137.view(dashboard137,cat,status);
 const {report,rows}=shown137;
 u137('[data-dash-scope137]').textContent='Przebiegi w zakresie: '+dashboard137.sourceRuns+' • uwzględniono filtry dat i nazw z panelu. '+dashboard137.scope;
 const stats=u137('[data-dash-stats137]');stats.replaceChildren();
 for(const [k,n] of [['warn','UWAGA'],['unknown','N/D'],['ok','Brak niezgodności'],['measurement','Informacje'],['na','Nie dotyczy']]){
  const item=doc.createElement('div');item.dataset.status=k;const title=doc.createElement('strong');title.textContent=String(report.summary[k]);const p=doc.createElement('span');p.textContent=n;item.append(title,p);stats.append(item);
 }
 const groups=u137('[data-dash-groups137]');groups.replaceChildren();
 groups.append(makeTable([['Kategoria','Kontrole','UWAGA','N/D','Pozostałe'],...report.groups.map(g=>[g.name,g.checks.length||'Brak wyników',g.summary.warn,g.summary.unknown,g.summary.ok+g.summary.measurement+g.summary.na])]));
 const target=u137('[data-dash-rows137]');target.replaceChildren();u137('[data-dash-detail137]').textContent=rows.length?'Obserwacje: '+rows.length+'; widoczne '+Math.min(rows.length,150)+' (najpierw ostrzeżenia i N/D). Eksport obejmuje wszystkie z wybranego zakresu.':'Brak obserwacji w wybranym zakresie. Nie oznacza to sprawności urządzeń.';
 if(rows.length)target.append(makeTable([['Podzespół / test','Data pomiaru','Stan','Szczegóły','Zalecenie'],...rows.slice(0,150).map(r=>[r.category+' / '+r.name+' ('+r.sourceTest+')',dateLabel(r.time),r.result,r.detail,r.advice])]));
 u137('[data-dash-report137]').disabled=!rows.length;u137('[data-dash-full137]').disabled=!dashboard137.sourceRuns;
}
c('[data-dashboard137]').onclick=()=>{
 if(!root.spDashboard137){c('[data-state]').textContent='Brak modułu pulpitu diagnostycznego.';return;}
 const sel=u137('[data-dash-category137]'),old=sel.value;sel.replaceChildren(new Option('Wszystkie kategorie',''));for(const [id,label] of Object.entries(root.spDashboard137.categories))sel.append(new Option(label,id));if([...sel.options].some(o=>o.value===old))sel.value=old;
 refreshDashboard137();if(!dash137.open)dash137.showModal();
};
u137('[data-dash-mode137]').onchange=refreshDashboard137;
u137('[data-dash-category137]').onchange=renderDashboard137;u137('[data-dash-status137]').onchange=renderDashboard137;
u137('[data-dash-refresh137]').onclick=refreshDashboard137;
u137('[data-dash-report137]').onclick=()=>{if(shown137?.rows.length)offer('Pulpit-'+(root.spDashboard137.categories[u137('[data-dash-category137]').value]||'wybrane-wyniki'),shown137.report,false);};
u137('[data-dash-full137]').onclick=()=>{if(dashboard137?.sourceRuns)offer('Pulpit-pelny',dashboard137,false);};
u137('[data-dash-close137]').onclick=()=>dash137.close();
// Assessment and history charts use the saved results only. They never start a test.
const trendsDialog=doc.createElement('dialog');trendsDialog.className='sp-bench076 sp-report132';
trendsDialog.innerHTML='<h2>Trendy zapisanych pomiarów</h2><p data-summary136 role="status"></p><div data-warnings136></div><label>Parametr i podzespół <select data-series136></select></label><p data-detail136></p><canvas data-chart136 width="900" height="300" aria-label="Wykres zapisanych pomiarów"></canvas><div class="sp-smart-table" data-points136></div><div class="sp-smart-actions"><button data-selected136>Raport wybranego trendu</button><button data-all136>Raport wszystkich trendów</button><button data-close136>Zamknij</button></div>';
doc.body.append(trendsDialog);const t136=s=>trendsDialog.querySelector(s);let trendReport=null;
function chart136(series){
 const canvas=t136('[data-chart136]'),ctx=canvas.getContext('2d');if(!ctx)return;
 const W=canvas.width,H=canvas.height;ctx.clearRect(0,0,W,H);ctx.fillStyle='#102236';ctx.fillRect(0,0,W,H);if(!series?.points.length)return;
 const pts=series.points.slice(-120),ys=pts.map(p=>p.value),ts=pts.map(p=>Date.parse(p.date));
 const low=Math.min(...ys),high=Math.max(...ys),pad=low===high?Math.max(Math.abs(low)*.05,1):(high-low)*.08,min=low-pad,max=high+pad;
 const left=90,right=W-28,top=20,bottom=H-54,x=i=>ts.at(-1)===ts[0]?(left+right)/2:left+(ts[i]-ts[0])/(ts.at(-1)-ts[0])*(right-left),y=v=>bottom-(v-min)/(max-min)*(bottom-top);
 ctx.font='15px Segoe UI, sans-serif';ctx.fillStyle='#d5e6f4';ctx.strokeStyle='#39546b';ctx.lineWidth=1;
 for(let i=0;i<5;i++){const value=min+(max-min)*i/4,py=y(value);ctx.beginPath();ctx.moveTo(left,py);ctx.lineTo(right,py);ctx.stroke();ctx.fillText(String(Number(value.toPrecision(4))),8,py+5);}
 ctx.strokeStyle='#55d8ed';ctx.lineWidth=2.5;ctx.beginPath();pts.forEach((p,i)=>{if(i===0)ctx.moveTo(x(i),y(p.value));else ctx.lineTo(x(i),y(p.value));});ctx.stroke();
 ctx.fillStyle='#73e6f7';for(const [i,p] of pts.entries()){ctx.beginPath();ctx.arc(x(i),y(p.value),3.7,0,Math.PI*2);ctx.fill();}
 ctx.fillStyle='#d5e6f4';ctx.fillText(pts[0].date.slice(0,16).replace('T',' '),left,H-20);const last=pts.at(-1).date.slice(0,16).replace('T',' ');if(pts.length>1)ctx.fillText(last,right-ctx.measureText(last).width,H-20);
}
function showTrend136(){
 const series=trendReport?.rows[Number(t136('[data-series136]').value)];
 t136('[data-selected136]').disabled=!series;t136('[data-all136]').disabled=!trendReport?.rows.length;
 const target=t136('[data-points136]');target.replaceChildren();t136('[data-detail136]').textContent=series?series.note+' • '+series.points.length+' punktów • Ostatni pomiar: '+series.last+' '+series.unit+(series.warning?' • '+series.warning:'')+(series.conflicts?' • Pominięte sprzeczne daty: '+series.conflicts:''):'Brak porównywalnych zapisanych pomiarów.';
 chart136(series);if(series)target.append(makeTable([['Data pomiaru (UTC)','Wartość ('+series.unit+')'],...series.points.slice(-20).map(p=>[p.date,p.value])]));
}
c('[data-assess136]').onclick=()=>{const r=get('[data-a]');if(!r||!root.spInsights136){c('[data-state]').textContent='Wybierz zapisany wynik A.';return;}offer('Ocena-'+r.name,root.spInsights136.assess(r),false,r.time);};
c('[data-temps136]').onclick=async()=>{
 const b=c('[data-temps136]');b.disabled=true;try{
 const data=await (root.spReadSensors089?root.spReadSensors089():fetch('/api/sensors',{cache:'no-store',signal:AbortSignal.timeout(5000)}).then(r=>{if(!r.ok)throw Error('HTTP '+r.status);return r.json();}));
 if(!Array.isArray(data?.sensors)||!data.sensors.length)throw Error('Brak odczytanych czujników');
 remember('Temperatury',{schema:'systempulse-temperature-snapshot-v1',timestamp:data.timestamp||now(),sensors:data.sensors},false);refresh();c('[data-state]').textContent='Zapisano odczyt '+data.sensors.length+' czujników do historii. '+store135.status();
 }catch(e){c('[data-state]').textContent='Nie zapisano temperatur: '+e.message;}finally{b.disabled=false;}
};
c('[data-trends136]').onclick=()=>{
 if(!root.spInsights136)return;trendReport=root.spInsights136.trends(visible());
 const sel=t136('[data-series136]');sel.replaceChildren();trendReport.rows.forEach((r,i)=>sel.append(new Option(r.name+' ('+r.unit+')',String(i))));
 const warnings=trendReport.rows.filter(r=>r.warning);t136('[data-summary136]').textContent='Serie: '+trendReport.rows.length+' • Ostrzeżenia SMART: '+warnings.length+' • Wykres: do 120 ostatnich punktów; raport: wszystkie. '+trendReport.scope;
 const box=t136('[data-warnings136]');box.replaceChildren();for(const r of warnings){const p=doc.createElement('p');p.className='sp-smart-warning';p.textContent=r.name+': '+r.warning;box.append(p);}
 showTrend136();if(!trendsDialog.open)trendsDialog.showModal();
};
t136('[data-series136]').onchange=showTrend136;
t136('[data-selected136]').onclick=()=>{const r=trendReport?.rows[Number(t136('[data-series136]').value)];if(r)offer('Trend-'+r.name,{...trendReport,rows:[r]},false);};
t136('[data-all136]').onclick=()=>{if(trendReport?.rows.length)offer('Trendy-diagnostyczne',trendReport,false);};
t136('[data-close136]').onclick=()=>trendsDialog.close();
c('[data-reset]').onclick=()=>{for(const attr of ['data-search','data-kind','data-from','data-to'])c('['+attr+']').value='';refresh();};
c('[data-filtered]').onclick=()=>{const items=visible();if(items.length)offer('Raport-wybranych-testów',{schema:'systempulse-results-v1',results:copy(items)},false);else c('[data-state]').textContent='Brak wyników dla filtra.';};
c('[data-one]').onclick=()=>{const r=get('[data-a]');if(r)offer(r.name,{schema:'systempulse-results-v1',results:[copy(r)]},false,r.time);};c('[data-two]').onclick=()=>{const r=get('[data-b]');if(r)offer(r.name,{schema:'systempulse-results-v1',results:[copy(r)]},false,r.time);};c('[data-compare]').onclick=()=>{const a=get('[data-a]'),b=get('[data-b]');if(!a||!b||a.id===b.id||a.name!==b.name){c('[data-state]').textContent='Wybierz dwa różne przebiegi tego samego testu.';return;}offer('Porównanie-'+a.name,compare(a,b),false);};c('[data-all]').onclick=()=>{if(history.length)offer('Pełny-raport',{schema:'systempulse-results-v1',results:copy(history)},false);else c('[data-state]').textContent='Nie wykonano ani nie zaimportowano wyników.';};c('[data-refresh]').onclick=refresh;
c('[data-retry]').onclick=()=>store135.retry();
c('[data-backup]').onclick=()=>{try{download('Kopia-historii','json',JSON.stringify(archive(history)),'application/json');c('[data-state]').textContent='Przekazano kopię '+history.length+' przebiegów do zapisania. '+store135.status();}catch(e){c('[data-state]').textContent='Błąd kopii: '+e.message;}};
c('[data-delete]').onclick=()=>{const r=get('[data-a]');if(!r||!store135.canEdit())return;if(root.confirm('Usunąć tylko wybrany przebieg: '+r.name+' | '+dateLabel(r.time)+'?')){history.splice(history.indexOf(r),1);store135.changed();refresh();}};
c('[data-clear]').onclick=()=>{if(store135.canEdit()&&root.confirm('Usunąć CAŁĄ lokalną historię wyników? Pobrane kopie i pliki raportów nie zostaną usunięte.')){history.length=0;store135.changed();refresh();}};
c('[data-import]').onclick=()=>{if(store135.canEdit())c('[data-file]').click();};
c('[data-file]').onchange=async e=>{try{
 const f=e.target.files[0];if(!f)return;if(f.size>2*maxArchiveBytes)throw Error('Limit importu: 64 MiB. Importuj mniejsze raporty.');
 const data=JSON.parse(await f.text()),added=buildImports(history,data,f.name,makeId,now);
 for(const r of added)history.push(r);if(added.length)store135.changed(added);refresh();c('[data-state]').textContent='Dodano '+added.length+' nowych przebiegów. Powtórne wpisy o tym samym identyfikatorze i danych pominięto. '+store135.status();
 }catch(err){c('[data-state]').textContent='Import: '+err.message;}finally{e.target.value='';}};
c('[data-close]').onclick=()=>center.close();
const button=doc.createElement('button');button.type='button';button.dataset.spTool='true';button.dataset.spToolId='service115';button.textContent='Panel serwisowy / Wyniki';if(bar){bar.append(button);button.onclick=()=>{refresh();if(!center.open)center.showModal();};if(!root.chrome?.webview){bar.hidden=false;}}
// Existing test exporters are pure result builders. Capture on completion, never trigger a test.
function capture(fn){const old=captureOnly;captureOnly=true;try{fn();}finally{captureOnly=old;}}
root.spReports132={offer,remember,capture,open:()=>button.click(),hasUnsavedHistory:()=>store135.hasUnsaved(),
 excelIndex:()=>({ready:store135.canEdit(),status:store135.status(),runs:history.map(r=>({id:r.id,name:r.name,time:validDate(r.time),schema:typeof r.data?.schema==='string'?r.data.schema:null}))}),
 excelExportRuns:ids=>{if(!store135.canEdit())throw Error('Trwa wczytywanie historii.');const bytes=excelRuns170(history,ids);download('Portal-Excel-wyniki','xlsx',bytes,'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');},
 excelExportCatalog:rows=>download('Portal-Excel-dodatki','xlsx',excelCatalog170(rows),'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'),
 excelPreview:(id,index,offset)=>{if(!store135.canEdit())throw Error('Trwa wczytywanie historii.');return excelPreview171(history,id,index,offset);},
 excelExportSection:(id,index)=>{if(!store135.canEdit())throw Error('Trwa wczytywanie historii.');download('Portal-Excel-sekcja','xlsx',excelSection171(history,id,index),'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');},
 excelComparePreview:(ids,offset)=>{if(!store135.canEdit())throw Error('Trwa wczytywanie historii.');return excelComparePreview171(history,ids,offset);},
 excelExportComparison:ids=>{if(!store135.canEdit())throw Error('Trwa wczytywanie historii.');download('Portal-Excel-porownanie','xlsx',excelCompareWorkbook171(history,ids),'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');},
 excelTrends:ids=>{if(!store135.canEdit())throw Error('Trwa wczytywanie historii.');return excelTrends172(history,ids,root.spInsights136?.trends);},
 excelExportTrend:(ids,seriesId)=>{if(!store135.canEdit())throw Error('Trwa wczytywanie historii.');download('Portal-Excel-trend','xlsx',excelTrendWorkbook172(history,ids,seriesId,root.spInsights136?.trends),'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');}
};
bridge135?.addEventListener('message',e=>store135.receive(e.data));store135.start();
})(typeof window==='undefined'?null:window);
