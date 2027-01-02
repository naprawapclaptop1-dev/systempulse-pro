(function(root){'use strict';
function state176(value){
 const m=/^startup176:state:(paused|basic|advanced|limited):(software|gpu)$/.exec(String(value||''));
 return m?{monitor:m[1],renderer:m[2]}:null;
}
if(typeof module!=='undefined')module.exports={state176};
if(!root?.chrome?.webview)return;
const bar=document.getElementById('sp-tools071');
if(!bar)return;
const box=document.createElement('section');box.className='sp-startup176';box.setAttribute('aria-label','Monitoring automatyczny');
const status=document.createElement('span');status.setAttribute('role','status');
const help=document.createElement('span');help.className='sp-startup-help176';
box.append(status,help);bar.prepend(box);
let current={monitor:'paused',renderer:'software'};
function render(){
 status.textContent=current.monitor==='paused'?'Monitoring automatyczny — przygotowanie':current.monitor==='basic'?'Monitoring automatyczny — odczyty Windows':current.monitor==='limited'?'Monitoring ograniczony — sprawdź źródła temperatur':'Monitoring automatyczny — odczyty dostępnych źródeł';
 help.textContent=current.renderer==='software'?'Bezpieczne renderowanie interfejsu.':'Renderowanie sprzętowe dozwolone.';
}
function request(){root.chrome.webview.postMessage('startup176:state');}
root.chrome.webview.addEventListener('message',e=>{const next=state176(e.data);if(next&&(current.monitor!==next.monitor||current.renderer!==next.renderer)){current=next;render();}});
render();request();
root.setInterval(()=>{if(!document.hidden)request();},3000);
})(typeof window==='undefined'?null:window);
