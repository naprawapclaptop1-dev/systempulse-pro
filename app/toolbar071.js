(()=>{'use strict';
if(!window.chrome?.webview)return;
const bar=document.getElementById('sp-tools071');
if(!bar||!bar.querySelector('[data-sp-tool]'))return;
document.body.classList.add('sp-layout071');
bar.hidden=false;
// Move existing buttons (not clones); keep handlers and live status updates.
for(const key of ['auto','service115','hardware140','security139','gpu138','crash','storage144','advisor115','ai121','native-gpu115','process115','fps120','rescue115','sources','history','alarms','clock','health','smart','benchmark','cpu145','benchmark-gpu','benchmark-ram','benchmark-disk','benchmark-vram','stability','fans124','power','windows-repair','drivers','windows-update','usb','network','router','internet','speed','audio','display','monitor-edid','bluetooth','battery','microphone','camera','refresh','keyboard','pointer','report']){
 const button=bar.querySelector(`[data-sp-tool-id="${key}"]`);
 if(button)bar.append(button);
}
// Scale lives in the same in-flow row as the tools, not in a separate native overlay.
const levels=[0,70,80,90,100,110,125,150,175,200];
const scale=document.createElement('div');scale.className='sp-scale072';
const label=document.createElement('label');label.htmlFor='sp-scale072';label.textContent='Skala:';
const select=document.createElement('select');select.id='sp-scale072';select.setAttribute('aria-label','Skala interfejsu');
for(const n of levels){const o=document.createElement('option');o.value=String(n);o.textContent=n===0?'Auto':n+'%';select.append(o);}
const reset=document.createElement('button');reset.type='button';reset.textContent='Reset';reset.dataset.spTool='true';reset.title='Przywróć automatyczne dopasowanie';
const setValue=n=>{if(levels.includes(n))select.value=String(n);};
setValue(levels.includes(window.__SP_INITIAL_ZOOM__)?window.__SP_INITIAL_ZOOM__:0);
const send=n=>{if(levels.includes(n)){setValue(n);window.chrome.webview.postMessage('zoom:'+n);}};
select.addEventListener('change',()=>send(Number(select.value)));reset.addEventListener('click',()=>send(0));
window.chrome.webview.addEventListener('message',e=>{if(typeof e.data==='string' && e.data.startsWith('zoom-state:'))setValue(Number(e.data.slice(11)));});
const effective=document.createElement('span');effective.className='sp-effective150';effective.setAttribute('role','status');
window.chrome.webview.addEventListener('message',e=>{if(typeof e.data==='string'&&/^zoom-effective:[0-9]+$/.test(e.data))effective.textContent='Aktualnie '+e.data.slice(15)+'%';});
const modeLabel=document.createElement('label');modeLabel.htmlFor='sp-monitor090';modeLabel.textContent='Monitoring:';
const modeSelect=document.createElement('select');modeSelect.id='sp-monitor090';modeSelect.setAttribute('aria-label','Tryb monitorowania');modeSelect.title='Ekonomiczny: analiza taktowania i kondycji tylko w otwartych panelach. Alarmy i czujniki bez zmian.';
for(const [v,t] of [['normal','Normalny'],['eco','Ekonomiczny']]){const o=document.createElement('option');o.value=v;o.textContent=t;modeSelect.append(o);}
modeSelect.value=window.spMonitor090?.mode||'normal';modeSelect.onchange=()=>window.spMonitor090?.set(modeSelect.value);window.addEventListener('sp-monitor-mode090',()=>{modeSelect.value=window.spMonitor090.mode;});
scale.append(label,select,reset,effective,modeLabel,modeSelect);
const head=document.createElement('div');head.className='sp-toolbar-head150';head.append(scale);
const list=document.createElement('div');list.className='sp-tool-list150';list.setAttribute('role','group');list.setAttribute('aria-label','Lista narzędzi');list.tabIndex=0;
for(const button of [...bar.querySelectorAll('button[data-sp-tool-id]')])list.append(button);
bar.replaceChildren(head,list);window.chrome.webview.postMessage('zoom-state');
})();
