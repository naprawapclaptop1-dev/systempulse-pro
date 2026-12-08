'use strict';
const sizes=[16,64,128], rounds=3;
function pattern(i,r){return (Math.imul(i^Math.imul(r+1,0x9e3779b9),0x85ebca6b)^0xa5a5a5a5)>>>0;}
function verify(a,b,r){let errors=0,first=null;for(let i=0;i<a.length;i++){const expected=pattern(i,r);if(a[i]!==expected||b[i]!==expected){errors++;if(first===null)first=i;}}return {errors,first};}
function trial(a,b,r,now=()=>performance.now()){const t0=now();for(let i=0;i<a.length;i++)a[i]=pattern(i,r);const t1=now();b.set(a);const t2=now();const checked=verify(a,b,r);const t3=now();return {writeMs:Math.max(t1-t0,.001),copyMs:Math.max(t2-t1,.001),verifyMs:Math.max(t3-t2,.001),...checked};}
function allocate(mib){if(!sizes.includes(mib))throw Error('Nieobsługiwany rozmiar.');return [new Uint32Array(mib*1048576/8),new Uint32Array(mib*1048576/8)];}
if(typeof module!=='undefined')module.exports={pattern,verify,trial,allocate,sizes,rounds};
else self.onmessage=({data})=>{try{const [a,b]=allocate(data?.mib);for(let r=0;r<rounds;r++){self.postMessage({type:'progress',round:r+1});const result=trial(a,b,r);self.postMessage({type:'sample',round:r+1,result});}self.postMessage({type:'done'});}catch(e){self.postMessage({type:'error',message:String(e.message||e)});}};
