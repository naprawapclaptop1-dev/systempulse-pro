(()=>{'use strict';
if(!window.chrome?.webview)return;
const tools=Array.from(document.querySelectorAll('button[data-sp-tool="true"]'));
if(!tools.length)return;
const media=matchMedia('(max-width: 850px)');
const original=new Map(tools.map(b=>[b,b.style.cssText]));
const dock=document.createElement('details');
dock.style.cssText='position:fixed;bottom:8px;right:8px;z-index:10000;max-width:calc(100vw - 16px);max-height:calc(100vh - 16px);overflow:auto;background:#101b2b;color:#e2e8f0;border:1px solid #38bdf8;border-radius:8px;padding:8px;box-sizing:border-box';
const summary=document.createElement('summary');summary.textContent='Narzędzia diagnostyczne';summary.style.cursor='pointer';dock.append(summary);
const items=document.createElement('div');items.style.cssText='display:flex;flex-direction:column;gap:6px;padding-top:8px';dock.append(items);
const css=document.createElement('style');css.textContent='@media(max-width:850px){dialog{box-sizing:border-box!important;max-width:calc(100vw - 24px)!important;max-height:calc(100vh - 24px)!important;overflow:auto!important;} }';document.head.append(css);
function layout(){
 if(media.matches){
  if(!dock.isConnected)document.body.append(dock);
  for(const b of tools){b.style.cssText='position:static;background:#12334a;color:white;border:1px solid #38bdf8;padding:8px;border-radius:8px;text-align:left;white-space:normal';items.append(b);}
 }else{
  for(const b of tools){b.style.cssText=original.get(b);document.body.append(b);}
  dock.remove();dock.open=false;
 }
}
items.addEventListener('click',()=>{dock.open=false;});
media.addEventListener('change',layout);layout();
})();
