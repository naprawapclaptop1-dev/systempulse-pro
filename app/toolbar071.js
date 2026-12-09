(()=>{'use strict';
if(!window.chrome?.webview)return;
const bar=document.getElementById('sp-tools071');
if(!bar||!bar.querySelector('[data-sp-tool]'))return;
document.body.classList.add('sp-layout071');
bar.hidden=false;
// Move existing buttons (not clones); keep handlers and live status updates.
for(const key of ['sources','history','alarms','clock','health','smart','benchmark','benchmark-gpu','benchmark-ram','benchmark-disk','benchmark-vram','stability','power','windows-repair','drivers','windows-update','usb','network']){
 const button=bar.querySelector(`[data-sp-tool-id="${key}"]`);
 if(button)bar.append(button);
}
// Scale lives in the same in-flow row as the tools, not in a separate native overlay.
const levels=[100,110,125,150,175,200];
const scale=document.createElement('div');scale.className='sp-scale072';
const label=document.createElement('label');label.htmlFor='sp-scale072';label.textContent='Skala:';
const select=document.createElement('select');select.id='sp-scale072';select.setAttribute('aria-label','Skala interfejsu');
for(const n of levels){const o=document.createElement('option');o.value=String(n);o.textContent=n+'%';select.append(o);}
const reset=document.createElement('button');reset.type='button';reset.textContent='Reset';reset.dataset.spTool='true';reset.title='Przywróć 100%';
const setValue=n=>{if(levels.includes(n))select.value=String(n);};
setValue(levels.includes(window.__SP_INITIAL_ZOOM__)?window.__SP_INITIAL_ZOOM__:100);
const send=n=>{if(levels.includes(n)){setValue(n);window.chrome.webview.postMessage('zoom:'+n);}};
select.addEventListener('change',()=>send(Number(select.value)));reset.addEventListener('click',()=>send(100));
window.chrome.webview.addEventListener('message',e=>{if(typeof e.data==='string' && e.data.startsWith('zoom-state:'))setValue(Number(e.data.slice(11)));});
scale.append(label,select,reset);bar.append(scale);window.chrome.webview.postMessage('zoom-state');
})();
