(function(root){'use strict';
const ids=['temps','space','smart','drivers','usb','network','battery','monitor','audio','bluetooth'];
const states=['ok','warn','unknown','na'];const kinds=['bsod','whea','power','shutdown'];
function summarize(auto,crash){
 const result={auto:null,crash:null};
 if(auto?.schema==='systempulse-auto-v1'&&Array.isArray(auto.rows)&&auto.rows.length<=10&&new Set(auto.rows.map(r=>r?.id)).size===auto.rows.length&&auto.rows.every(r=>ids.includes(r?.id)&&states.includes(r?.status))&&auto.rows.length){result.auto={complete:auto.complete===true&&auto.rows.length===10,rows:ids.filter(id=>auto.rows.some(r=>r.id===id)).map(id=>({id,status:auto.rows.find(r=>r.id===id).status}))};}
 if(crash?.schema==='systempulse-crash-v1'&&[7,30].includes(crash.days)&&Array.isArray(crash.rows)&&crash.rows.length<=200&&crash.rows.every(r=>kinds.includes(r?.kind))){result.crash={days:crash.days,complete:crash.eventComplete===true&&crash.truncated===false,counts:Object.fromEntries(kinds.map(k=>[k,crash.rows.filter(r=>r.kind===k).length]))};}
 return result.auto||result.crash?result:null;
}
if(typeof module!=='undefined')module.exports={summarize};
if(!root?.chrome?.webview)return;
const bar=document.getElementById('sp-tools071');if(!bar)return;
const b=document.createElement('button');b.type='button';b.dataset.spTool='true';b.dataset.spToolId='ai121';b.textContent='SystemPulse AI';bar.append(b);
const d=document.createElement('dialog');d.className='sp-bench076';d.innerHTML='<h2>SystemPulse AI — opcjonalna analiza Gemini</h2><p>Najpierw wykonaj Diagnozę AUTO lub Awarie / BSOD. Analiza online przesyła tylko statusy kategorii i liczniki zdarzeń, bez treści raportów. Wynik jest sugestią, nie potwierdzeniem usterki. Może obowiązywać opłata u dostawcy API.</p><div class="sp-smart-actions"><button data-open>Podgląd danych i konfiguracja AI</button><button data-offline>Asystent offline</button><button data-close>Zamknij</button></div><p data-info role="status"></p>';document.body.append(d);
b.onclick=()=>{if(!d.open)d.showModal();};d.querySelector('[data-close]').onclick=()=>d.close();d.querySelector('[data-offline]').onclick=()=>{d.close();bar.querySelector('[data-sp-tool-id="advisor115"]')?.click();};d.querySelector('[data-open]').onclick=()=>{const r=summarize(root.spAutoLatest115,root.spCrashLatest115);if(!r){d.querySelector('[data-info]').textContent='Brak raportu. Uruchom Diagnozę AUTO lub Awarie / BSOD.';return;}try{root.chrome.webview.postMessage('ai121:open:'+JSON.stringify(r));}catch{d.querySelector('[data-info]').textContent='Brak połączenia z aplikacją Windows.';}};
})(typeof window==='undefined'?null:window);
