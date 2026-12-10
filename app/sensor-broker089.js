(function(root){'use strict';
// One in-flight local sensor request; cache only successful recent snapshots.
function makeReader(fetcher,clock=()=>performance.now(),ttl=1800){
 let pending=null, cached=null, received=-Infinity;
 return function read(){
  if(pending)return pending;
  if(cached!==null&&clock()-received<ttl)return Promise.resolve(cached);
  const controller=new AbortController();const timeout=setTimeout(()=>controller.abort(),1800);
  pending=Promise.resolve().then(()=>fetcher('/api/sensors',{cache:'no-store',signal:controller.signal})).then(r=>{if(!r.ok)throw Error('HTTP '+r.status);return r.json()}).then(data=>{
   if(!data||!Array.isArray(data.sensors))throw Error('Nieprawidłowy raport czujników');
   cached=data;received=clock();return data;
  }).catch(e=>{cached=null;received=-Infinity;throw e;}).finally(()=>{clearTimeout(timeout);pending=null;});
  return pending;
 };
}
if(typeof module!=='undefined')module.exports=makeReader;
if(root?.chrome?.webview)root.spReadSensors089=makeReader(root.fetch.bind(root));
})(typeof window==='undefined'?null:window);
