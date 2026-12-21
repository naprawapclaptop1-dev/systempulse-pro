'use strict';
function pattern(i,r){return Math.imul(i^r,0x9e3779b1)>>>0;}
function verify(a,r){for(let i=0;i<a.length;i++)if(a[i]!==pattern(i,r))return i;return -1;}
if(typeof module!=='undefined')module.exports={pattern,verify};
else {
 let running=false, lease=0,end=0,rounds=0,buffer;
 function finish(type,extra={}){if(!running)return;running=false;buffer=null;self.postMessage({type,rounds,...extra});}
 function chunk(){if(!running)return;const now=performance.now();if(now>=lease){finish('error',{message:'Utrata kontroli temperatur.'});return;}if(now>=end){finish('done');return;}
 try{const r=rounds+1;for(let i=0;i<buffer.length;i++)buffer[i]=pattern(i,r);const bad=verify(buffer,r);if(bad>=0){finish('error',{message:'Niezgodność danych RAM',index:bad});return;}rounds++;if(rounds%16===0)self.postMessage({type:'progress',rounds});setTimeout(chunk,0);}catch(e){finish('error',{message:String(e.message||e)});}}
 self.onmessage=({data})=>{if(data?.type==='lease'&&running){lease=performance.now()+3500;return;}if(data?.type!=='start'||running)return;if(![15,30,60,900,3600,28800,86400].includes(data.seconds)){self.postMessage({type:'error',message:'Nieprawidłowy czas'});return;}running=true;lease=performance.now()+3500;end=performance.now()+data.seconds*1000;try{buffer=new Uint32Array(1048576);chunk();}catch(e){finish('error',{message:String(e.message||e)});}};
}
