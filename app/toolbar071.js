(()=>{'use strict';
if(!window.chrome?.webview)return;
const bar=document.getElementById('sp-tools071');
if(!bar||!bar.querySelector('[data-sp-tool]'))return;
document.body.classList.add('sp-layout071');
bar.hidden=false;
// Move existing buttons (not clones); keep handlers and live status updates.
for(const key of ['sources','history','alarms','clock','health']){
 const button=bar.querySelector(`[data-sp-tool-id="${key}"]`);
 if(button)bar.append(button);
}
})();
