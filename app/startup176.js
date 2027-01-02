(function(root){'use strict';
function state176(value){
 const m=/^startup176:state:(paused|basic|advanced):(software|gpu)$/.exec(String(value||''));
 return m?{monitor:m[1],renderer:m[2]}:null;
}
if(typeof module!=='undefined')module.exports={state176};
if(!root?.chrome?.webview)return;
const bar=document.getElementById('sp-tools071');
if(!bar)return;
const box=document.createElement('section');box.className='sp-startup176';box.setAttribute('aria-label','Bezpieczny start');
const status=document.createElement('span');status.setAttribute('role','status');
const basic=document.createElement('button');basic.type='button';basic.textContent='Włącz podstawowe odczyty';
const advanced=document.createElement('button');advanced.type='button';advanced.textContent='Włącz rozszerzone czujniki';
const help=document.createElement('span');help.className='sp-startup-help176';
box.append(status,basic,advanced,help);bar.prepend(box);
let current={monitor:'paused',renderer:'software'};
function render(){
 status.textContent=current.monitor==='paused'?'Bezpieczny start — odczyty wstrzymane':current.monitor==='basic'?'Podstawowe odczyty Windows włączone':'Rozszerzone odczyty włączone (dostępność zależy od sprzętu)';
 basic.disabled=current.monitor!=='paused';
 advanced.disabled=current.monitor==='advanced';
 help.textContent=current.renderer==='software'?'Renderowanie: tryb programowy żądany. Testy GPU: zamknij program, wybierz Start → SystemPulse Pro – Tryb GPU.':'Renderowanie: sprzętowe dozwolone. Testy GPU sprawdzają faktyczny renderer.';
}
basic.onclick=()=>root.chrome.webview.postMessage('startup176:basic');
advanced.onclick=()=>root.chrome.webview.postMessage('sensor-probe');
root.chrome.webview.addEventListener('message',e=>{const next=state176(e.data);if(next){current=next;render();}});
render();root.chrome.webview.postMessage('startup176:state');
})(typeof window==='undefined'?null:window);
