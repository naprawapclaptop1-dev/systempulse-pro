(function(root){'use strict';
function normalize(s){return String(s??'').toLocaleLowerCase('pl').normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/ł/g,'l');}
function matches(text,query){return normalize(query).trim().split(/\s+/).every(t=>normalize(text).includes(t));}
if(typeof module!=='undefined')module.exports={normalize,matches};
if(!root?.chrome?.webview)return;
const bar=document.getElementById('sp-tools071');if(!bar)return;
const tools=[...bar.querySelectorAll('button[data-sp-tool-id]')];
const panel=document.createElement('div');panel.className='sp-search150';
const label=document.createElement('label');label.textContent='Szukaj narzędzia:';label.htmlFor='sp-search148';
const input=document.createElement('input');input.id='sp-search148';input.type='search';input.placeholder='np. bateria, GPU, dysk';
const clear=document.createElement('button');clear.type='button';clear.textContent='Wyczyść';
const status=document.createElement('span');status.setAttribute('role','status');
function update(){let n=0;for(const b of tools){const yes=matches([b.textContent,b.title,b.dataset.spToolId].join(' '),input.value);if(yes){b.style.removeProperty('display');n++;}else b.style.setProperty('display','none','important');}status.textContent=n+' / '+tools.length+' narzędzi';}
input.addEventListener('input',update);clear.onclick=()=>{input.value='';update();input.focus();};input.addEventListener('keydown',e=>{if(e.key==='Escape'){input.value='';update();}});panel.append(label,input,clear,status);(bar.querySelector('.sp-toolbar-head150')||bar).append(panel);update();
})(typeof window==='undefined'?null:window);
