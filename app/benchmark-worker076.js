'use strict';
// Fixed deterministic integer workload; a checksum prevents dead-code elimination.
function workload(count,seed){let x=seed|0;for(let i=0;i<count;i++){x=Math.imul(x^i,1664525)+1013904223|0;x^=x>>>13;}return x>>>0;}
if(typeof module!=='undefined')module.exports=workload;
else {
  workload(200000,12345);
  self.onmessage=({data})=>{if(data!=='run')return;self.postMessage({checksum:workload(20000000,12345)});};
  self.postMessage('ready');
}
