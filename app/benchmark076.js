(function(root){'use strict';
const iterations=20000000, rounds=3;
function summarize(times,threads){if(times.length!==rounds||!times.every(t=>Number.isFinite(t)&&t>0)||!Number.isInteger(threads)||threads<1||threads>4)throw Error('Niekompletne próby');const rates=times.map(t=>iterations*threads/t/1000);const sorted=[...rates].sort((a,b)=>a-b);return {threads,rates,median:sorted[1],spread:100*(sorted[2]-sorted[0])/sorted[1]};}
if(typeof module!=='undefined')module.exports={summarize,iterations,rounds};
if(!root?.chrome?.webview)return;
const bar=document.getElementById('sp-tools071');if(!bar)return;
const button=document.createElement('button');button.type='button';button.dataset.spTool='true';button.dataset.spToolId='benchmark';button.textContent='Benchmark CPU';bar.append(button);
const d=document.createElement('dialog');d.className='sp-bench076';d.innerHTML='<h2>Benchmark CPU – powtarzalność</h2><p>Trzy próby stałego obciążenia całkowitoliczbowego na 1 oraz maksymalnie 4 wątkach Web Worker. Zamknij inne testy przed rozpoczęciem. To wynik silnika JavaScript, nie natywny benchmark CPU. Wyniki porównuj w tym samym środowisku.</p><p data-info role="status" aria-live="polite">Gotowy do testu.</p><pre data-results></pre><div class="sp-smart-actions"><button data-start>Rozpocznij</button><button data-stop disabled>Przerwij</button><button data-export disabled>Eksport wyników</button><button data-close>Zamknij</button></div>';document.body.append(d);
const find=q=>d.querySelector(q), start=find('[data-start]'), stop=find('[data-stop]'), exp=find('[data-export]'), status=find('[data-info]'), output=find('[data-results]');
let active=null,result=null;
function cancel(){if(active){active.cancelled=true;active.abort?.();}}
function measure(threads,run){return new Promise((resolve,reject)=>{
 const workers=[];let ready=0,finished=0,t0=0,done=false,checksum=null,timer;
 const finish=(error,value)=>{if(done)return;done=true;clearTimeout(timer);for(const w of workers)w.terminate();run.abort=null;error?reject(error):resolve(value);};
 run.abort=()=>finish(Error('Test przerwany.'));
 timer=setTimeout(()=>finish(Error('Przekroczono limit czasu próby.')),20000);
 try{for(let i=0;i<threads;i++){
  const w=new Worker('./benchmark-worker076.js');workers.push(w);
  w.onerror=()=>finish(Error('Błąd silnika testowego.'));
  w.onmessage=e=>{if(done)return;if(e.data==='ready'){if(++ready===threads){t0=performance.now();for(const worker of workers)worker.postMessage('run');}}else if(Number.isInteger(e.data?.checksum)&&ready===threads){if(checksum!==null&&checksum!==e.data.checksum){finish(Error('Niezgodna suma kontrolna prób.'));return;}checksum=e.data.checksum;if(++finished===threads)finish(null,{ms:Math.max(performance.now()-t0,0.001),checksum});}else finish(Error('Nieprawidłowa odpowiedź testu.'));};
 }}catch(e){finish(e);}
});}
button.onclick=()=>{if(!d.open)d.showModal();};find('[data-close]').onclick=()=>d.close();d.addEventListener('close',cancel);stop.onclick=cancel;
start.onclick=async()=>{if(active)return;const run={cancelled:false,abort:null};active=run;result=null;output.textContent='';start.disabled=true;stop.disabled=false;exp.disabled=true;
 try{const multi=Math.max(1,Math.min(4,Math.floor(navigator.hardwareConcurrency||1)));const groups=[];let expected=null;
 for(const threads of [...new Set([1,multi])]){const times=[];for(let r=1;r<=rounds;r++){if(run.cancelled)throw Error('Test przerwany.');status.textContent=`${threads} wątek/wątki – próba ${r}/${rounds}`;const sample=await measure(threads,run);if(expected!==null&&expected!==sample.checksum)throw Error('Niezgodna suma kontrolna.');expected=sample.checksum;times.push(sample.ms);}groups.push(summarize(times,threads));}
 if(run.cancelled)throw Error('Test przerwany.');result={version:'5.0.100',workload:'integer-js-v1',timestamp:new Date().toISOString(),iterationsPerWorker:iterations,checksum:expected,groups};
 output.textContent=groups.map(g=>`${g.threads} wątek/wątki: ${g.median.toFixed(2)} mln iteracji/s (mediana)\nPróby: ${g.rates.map(v=>v.toFixed(2)).join(' / ')}\nRozrzut (max-min)/mediana: ${g.spread.toFixed(1)}%`).join('\n\n');if(groups.length===2)output.textContent+=`\n\nPrzyspieszenie: ${(groups[1].median/groups[0].median).toFixed(2)}×`;status.textContent='Test ukończony. Czas obejmuje komunikację z gotowymi workerami.';exp.disabled=false;window.spReports132?.remember("CPU-benchmark",result,true);
 }catch(e){status.textContent=e.message;output.textContent='Brak pełnego wyniku.';}finally{active=null;start.disabled=false;stop.disabled=true;}
};
exp.onclick=()=>{if(!result)return;if(window.spReports132){window.spReports132.offer('SystemPulse-CPU-benchmark',result);return;}const url=URL.createObjectURL(new Blob([JSON.stringify(result,null,2)],{type:'application/json'}));const a=document.createElement('a');a.href=url;a.download='SystemPulse-CPU-benchmark.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);};
})(typeof window==='undefined'?null:window);
