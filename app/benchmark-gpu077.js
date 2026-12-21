(function(root){'use strict';
const presets={720:[1280,720],1080:[1920,1080],1440:[2560,1440],2160:[3840,2160]},frames=12,rounds=3;
function summarize(samples,width,height){if(!Object.values(presets).some(p=>p[0]===width&&p[1]===height)||samples.length!==rounds||!samples.every(s=>Array.isArray(s)&&s.length===frames&&s.every(v=>Number.isFinite(v)&&v>0)))throw Error('Niekompletne pomiary GPU.');const timings=samples.flat().sort((a,b)=>a-b),mid=(timings[17]+timings[18])/2;const rates=samples.map(s=>1000*frames/s.reduce((a,b)=>a+b,0)).sort((a,b)=>a-b);return {medianMs:mid,p95Ms:timings[Math.ceil(timings.length*.95)-1],throughputFps:rates[1],megapixelsPerSecond:rates[1]*width*height/1e6,spread:100*(rates[2]-rates[0])/rates[1],roundFps:rates};}
const scenes=Object.freeze({classic:0,city:1,desert:2,space:3,neon:4,highway:5,forest:6,canyon:7,factory:8,ocean:9,station:10});
const vs=`#version 300 es
void main(){vec2 p=vec2(float((gl_VertexID<<1)&2),float(gl_VertexID&2));gl_Position=vec4(p*2.0-1.0,0.0,1.0);}`;
const fs=`#version 300 es
precision highp float;uniform vec2 size;uniform float phase;uniform int scene;out vec4 color;
float world(vec3 p){if(scene==1){vec2 cell=floor(p.xz/4.);vec2 q=mod(p.xz,4.)-2.;float h=1.+3.*fract(sin(dot(cell,vec2(12.9898,78.233)))*43758.5453);vec3 b=abs(vec3(q.x,p.y-h*.5,q.y))-vec3(1.1,h*.5,1.1);return min(p.y,length(max(b,0.))+min(max(b.x,max(b.y,b.z)),0.));}if(scene==2)return (p.y-.45*sin(p.x*.8)*cos(p.z*.6))*.65;if(scene==3){vec3 q=mod(p+4.,8.)-4.;return length(q)-1.2;}return min(3.-length(p.xy),length(vec3(p.xy,mod(p.z,5.)-2.5))-.7);}
vec3 render3(vec2 uv){vec3 ro=scene==4?vec3(0.,0.,phase):vec3(0.,2.2,phase*2.);vec3 rd=normalize(vec3(uv.x,uv.y-.18,1.5));float t=0.;bool hit=false;for(int j=0;j<64;j++){float d=world(ro+rd*t);if(d<.015){hit=true;break;}t+=max(d,.015);if(t>65.)break;}vec3 sky=mix(vec3(.05,.09,.19),vec3(.48,.65,.82),clamp(rd.y+.4,0.,1.));if(!hit)return sky;vec3 p=ro+rd*t;vec2 e=vec2(.02,0.);vec3 n=normalize(vec3(world(p+e.xyy)-world(p-e.xyy),world(p+e.yxy)-world(p-e.yxy),world(p+e.yyx)-world(p-e.yyx)));vec3 l=normalize(vec3(-.6,.9,-.4));float diffuse=max(dot(n,l),0.);float shadow=1.;float st=.08;for(int j=0;j<12;j++){float h=world(p+n*.04+l*st);shadow=min(shadow,clamp(8.*h/st,0.,1.));st+=max(h,.06);if(st>12.)break;}vec3 base=scene==2?vec3(.8,.49,.21):scene==3?vec3(.36,.43,.57):vec3(.12,.45,.65);float grid=step(.85,fract(p.x*2.))*step(.6,fract(p.y*2.));base+=grid*vec3(.6,.4,.15);if(scene==4)base+=.4*sin(p.z*3.+vec3(0.,2.,4.));vec3 c=base*(.22+.78*diffuse*shadow)+.35*pow(max(dot(reflect(-l,n),-rd),0.),24.);return mix(c,sky,1.-exp(-t*.025));}
void main(){vec2 p=(gl_FragCoord.xy*2.0-size)/size.y;if(scene!=0){color=vec4(clamp(render3(p),0.,1.),1.);return;}float a=atan(p.y,p.x);float r=length(p);vec3 c=vec3(0.0);for(int i=0;i<32;i++){float k=float(i)+1.0;float wave=sin(a*k+phase+r*8.0)+cos(r*k*1.6-phase);c+=vec3(sin(wave+k*.3),cos(wave+k*.2),sin(wave+k*.1+2.0))*.012;}color=vec4(clamp(c+vec3(.18,.34,.45)+.25*sin(vec3(2.,3.,5.)*r-phase),0.,1.),1.);}`;
const sceneLabels=Object.freeze({classic:'Klasyczna',city:'Miasto 3D',desert:'Pustynia 3D',space:'Kosmos 3D',neon:'Neonowy tunel 3D',highway:'Autostrada o zachodzie',forest:'Las iglasty',canyon:'Kanion skalny',factory:'Hala przemysłowa',ocean:'Ocean i wyspy',station:'Stacja orbitalna'});
const enhanced=`#version 300 es
precision highp float;
uniform vec2 size;
uniform float phase;
out vec4 color;
#define SCENE SCENE_ID
float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float box(vec3 p,vec3 b){vec3 q=abs(p)-b;return length(max(q,0.))+min(max(q.x,max(q.y,q.z)),0.);}
float cyl(vec3 p,float r,float h){vec2 q=abs(vec2(length(p.xz),p.y))-vec2(r,h);return min(max(q.x,q.y),0.)+length(max(q,0.));}
vec2 nearHit(vec2 a,vec2 b){return a.x<b.x?a:b;}
float hill(vec2 p){return .28*sin(p.x*.62)*sin(p.y*.35)+.14*sin(p.x*1.6+p.y*.8);}
float waves(vec2 p){return .12*sin(p.x*2.+p.y*.8+phase)+.08*cos(p.x*.7-p.y*2.1+phase*.6)+.035*sin(p.x*4.+p.y*3.);}
vec2 mapWorld(vec3 p){
#if SCENE == 5
 vec2 r=vec2(p.y,abs(p.x)<4.?1.:2.);
 float z=mod(p.z+5.,10.)-5.;
 r=nearHit(r,vec2(box(vec3(abs(p.x)-4.5,p.y-.25,z),vec3(.17,.25,4.8)),3.));
 r=nearHit(r,vec2(cyl(vec3(abs(p.x)-5.4,p.y-2.1,z),.075,2.1),3.));
 r=nearHit(r,vec2(box(vec3(abs(p.x)-4.9,p.y-4.1,z),vec3(.55,.08,.2)),4.));
 vec3 car=vec3(p.x-1.6,p.y-.40,mod(p.z+phase*.7+4.,19.)-9.);
 r=nearHit(r,vec2(box(car,vec3(.78,.32,1.52))-.09,5.));
 r=nearHit(r,vec2(box(car-vec3(0.,.39,-.15),vec3(.64,.30,.75))-.07,6.));
 vec3 w=vec3(abs(car.x)-.76,car.z,abs(car.y+.29));w.y=abs(w.y)-.98;
 r=nearHit(r,vec2(cyl(vec3(w.y,w.x,w.z),.27,.14),7.));
 return r;
#elif SCENE == 6
 vec2 r=vec2((p.y-hill(p.xz))*.7,2.);
 vec2 cell=floor((p.xz+3.)/6.);
 vec2 q=mod(p.xz+3.,6.)-3.;
 q+=vec2(hash(cell)-.5,hash(cell+7.)-.5)*1.5;
 float h=2.7+hash(cell+4.)*2.;
 if(abs(cell.x)>.1){
 float ground=hill(p.xz-q);
 vec3 a=vec3(q.x,p.y-ground,q.y);
 r=nearHit(r,vec2(cyl(a-vec3(0.,h*.46,0.),.14,h*.46),8.));
 for(int i=0;i<3;i++){float k=float(i);float y=a.y-h*(.28+k*.18);float rad=max(.02,(h*.42-y)*(.66-k*.055));float leaf=max(y-h*.42,max(-y,length(a.xz)-rad))*.75;r=nearHit(r,vec2(leaf,9.));}
 }
 return r;
#elif SCENE == 7
 float cliff=abs(p.x-1.2*sin(p.z*.12))-5.0-.45*sin(p.z*.6)-.28*sin(p.y*2.5+p.z*.8);
 float rock=max(-cliff,p.y-6.5-1.7*sin(p.z*.24)); 
 vec2 r=vec2(min(p.y,rock)*.6,p.y<.03?2.:10.);
 r=nearHit(r,vec2(length(vec3(abs(p.x)-3.4,p.y-.3,mod(p.z,8.)-4.))-.65,10.));return r;
#elif SCENE == 8
 vec2 r=vec2(min(p.y,7.-p.y),3.);
 r=nearHit(r,vec2(7.-abs(p.x),3.));
 float z=mod(p.z+4.,8.)-4.;
 r=nearHit(r,vec2(box(vec3(abs(p.x)-6.4,p.y-3.5,z),vec3(.22,3.5,.23)),5.));
 r=nearHit(r,vec2(box(vec3(p.x,p.y-6.5,z),vec3(6.6,.18,.23)),5.));
 r=nearHit(r,vec2(box(vec3(p.x,p.y-6.1,z),vec3(2.,.09,.25)),4.));
 vec3 q=vec3(abs(p.x)-4.,p.y-1.35,z);
 r=nearHit(r,vec2(box(q,vec3(1.05,1.35,1.35))-.04,5.));
 r=nearHit(r,vec2(box(q-vec3(0.,.3,-1.4),vec3(.65,.45,.04)),6.));
 return r;
#elif SCENE == 9
 vec2 r=vec2((p.y-waves(p.xz))*.65,11.);
 vec2 cell=floor((p.xz+9.)/18.);
 vec2 q=mod(p.xz+9.,18.)-9.;
 if(abs(cell.x)>.1){float h=2.4+hash(cell)*2.;float island=max(length(vec3(q.x,p.y*.65,q.y))-4.6,p.y-h+.12*length(q))* .85;r=nearHit(r,vec2(island,p.y>.6?9.:2.));}
 return r;
#else
 vec2 r=vec2(5.-length(p.xy),3.);
 float z=mod(p.z+3.,6.)-3.;
 r=nearHit(r,vec2(max(abs(z)-.20,4.4-length(p.xy)),5.));
 r=nearHit(r,vec2(box(vec3(abs(p.x)-3.7,p.y+1.5,z),vec3(.55,.40,2.2)),6.));
 r=nearHit(r,vec2(box(vec3(p.x,abs(p.y)-4.3,z),vec3(1.2,.09,2.6)),4.));
 r=nearHit(r,vec2(box(vec3(p.x,p.y+3.4,z),vec3(2.2,.15,2.9)),3.));
 return r;
#endif
}
vec3 sky(vec3 d){
#if SCENE == 10
 float star=step(.997,hash(floor(d.xy/max(.15,abs(d.z))*460.)));
 return vec3(.015,.025,.065)+star*.8;
#else
 vec3 top=vec3(.17,.36,.63),horizon=vec3(.72,.79,.87);
#if SCENE == 5 || SCENE == 7
 top=vec3(.27,.22,.38);horizon=vec3(1.,.61,.32);
#endif
 float t=clamp(d.y*1.7,0.,1.);vec3 c=mix(horizon,top,t);
 float sun=max(dot(d,normalize(vec3(-.5,.45,.8))),0.);
 return c+vec3(1.,.73,.40)*(.30*pow(sun,16.)+2.*pow(sun,500.));
#endif
}
vec3 material(float m,vec3 p){
 if(m==1.){float marks=step(abs(p.x),.055)*step(.45,fract(p.z*.22));float edge=step(3.7,abs(p.x));return mix(vec3(.085,.09,.10)+hash(floor(p.xz*65.))*.045,vec3(.88,.81,.56),max(marks,edge));}
 if(m==2.)return vec3(.36,.25,.13)*(.8+.3*hash(floor(p.xz*8.)));
 if(m==3.){vec2 f=abs(fract(p.xz*.5)-.5);return mix(vec3(.16,.19,.23),vec3(.24,.28,.32),step(.03,min(f.x,f.y)));}
 if(m==4.)return vec3(1.2,.91,.53);
 if(m==5.)return vec3(.65,.16,.065);
 if(m==6.)return vec3(.055,.20,.32);
 if(m==7.)return vec3(.035);
 if(m==8.)return vec3(.24,.12,.045);
 if(m==9.)return mix(vec3(.045,.15,.06),vec3(.24,.39,.09),hash(floor(p*8.).xz));
 if(m==10.)return mix(vec3(.43,.17,.075),vec3(.83,.46,.20),.5+.5*sin(p.y*9.+sin(p.z*1.5)));
 return vec3(.035,.25,.36);
}
void main(){
 vec2 uv=(gl_FragCoord.xy*2.-size)/size.y;
 vec3 ro=vec3(0.,1.8,phase*3.),rd=normalize(vec3(uv.x,uv.y-.16,1.55));
#if SCENE == 9
 ro.y=2.1;
#elif SCENE == 10
 ro.y=0.;rd=normalize(vec3(uv.x,uv.y,1.5));
#endif
 float t=.05;vec2 h=vec2(1.,0.);bool hit=false;
 for(int i=0;i<88;i++){h=mapWorld(ro+rd*t);if(h.x<.006+t*.00065){hit=true;break;}t+=max(h.x,.009);if(t>90.)break;}
 vec3 sk=sky(rd),c=sk;
 if(hit){vec3 p=ro+rd*t;vec2 e=vec2(.014,0.);
 vec3 n=normalize(vec3(mapWorld(p+e.xyy).x-mapWorld(p-e.xyy).x,mapWorld(p+e.yxy).x-mapWorld(p-e.yxy).x,mapWorld(p+e.yyx).x-mapWorld(p-e.yyx).x)+vec3(.00001));
 vec3 l=normalize(vec3(-.6,.85,.55));float shadow=1.,s=.06;
 for(int i=0;i<16;i++){float v=mapWorld(p+n*.035+l*s).x;shadow=min(shadow,clamp(10.*v/s,0.,1.));s+=max(v,.045);if(s>18.)break;}
 float ambient=clamp(mapWorld(p+n*.25).x/.25,.22,1.);
 float diffuse=max(dot(n,l),0.)*shadow;
 float spec=pow(max(dot(reflect(-l,n),-rd),0.),h.y==11.?60.:24.);
 vec3 base=material(h.y,p);c=base*(.22*ambient+.88*diffuse)+spec*.32*shadow;
 if(h.y==4.)c=base;
 if(h.y==6.||h.y==11.){float f=pow(1.-clamp(dot(n,-rd),0.,1.),4.);c=mix(c,sky(reflect(rd,n)),.22+.58*f);}
 c=mix(c,sk,1.-exp(-t*.012));
 }
 c=c/(1.+c);c=pow(max(c,0.),vec3(.4545));color=vec4(clamp(c,0.,1.),1.);
}`;
function sourceFor(scene){if(!Object.hasOwn(scenes,scene))throw Error('Nieznana scena GPU.');return scenes[scene]<5?fs:enhanced.replace('SCENE_ID',String(scenes[scene]));}
function workloadFor(scene){if(!Object.hasOwn(scenes,scene))throw Error('Nieznana scena GPU.');return scene==='classic'?'webgl2-procedural-v1':scenes[scene]<5?'webgl2-raymarch-v1-'+scene:'webgl2-raymarch-v2-'+scene;}
if(typeof module!=='undefined')module.exports={summarize,presets,frames,rounds,scenes,sceneLabels,sourceFor,workloadFor,vs};
if(!root?.chrome?.webview)return;
const bar=document.getElementById('sp-tools071');if(!bar)return;
const button=document.createElement('button');button.type='button';button.dataset.spTool='true';button.dataset.spToolId='benchmark-gpu';button.textContent='Benchmark GPU';bar.append(button);
const d=document.createElement('dialog');d.className='sp-bench076 sp-gpu077';d.innerHTML='<h2>Benchmark GPU – WebGL 2</h2><p>Wybierana scena proceduralna 3D, rozgrzewka i trzy serie po 12 klatek. Test mierzy renderowanie wraz z synchronizacją sterownika, nie FPS gry ani czysty czas GPU. Zamknij pozostałe testy przed rozpoczęciem. Renderowanie programowe nie jest wynikiem fizycznej karty.</p><label>Rozdzielczość <select data-resolution><option value="720">1280 × 720</option><option value="1080">1920 × 1080</option><option value="1440">2560 × 1440</option><option value="2160">3840 × 2160</option></select></label><label>Scena <select data-scene>'+Object.entries(sceneLabels).map(([id,label])=>'<option value="'+id+'">'+label+'</option>').join('')+'</select></label><p data-info role="status" aria-live="polite">Gotowy do testu.</p><canvas aria-label="Scena testowa GPU" width="320" height="180"></canvas><pre data-results></pre><div class="sp-smart-actions"><button data-preview>Podgląd 3D</button><button data-start>Rozpocznij</button><button data-stop disabled>Przerwij</button><button data-export disabled>Eksport wyników</button><button data-close>Zamknij</button></div>';document.body.append(d);
const find=q=>d.querySelector(q),start=find('[data-start]'),preview=find('[data-preview]'),stop=find('[data-stop]'),exp=find('[data-export]'),select=find('[data-resolution]'),status=find('[data-info]'),out=find('[data-results]');let active=null,result=null;
function shader(gl,type,src){const s=gl.createShader(type);if(!s)throw Error('Brak zasobów shader.');gl.shaderSource(s,src);gl.compileShader(s);if(!gl.getShaderParameter(s,gl.COMPILE_STATUS)){const message=gl.getShaderInfoLog(s);gl.deleteShader(s);throw Error('Błąd shader: '+message);}return s;}
function cancel(){if(active)active.cancelled=true;}
button.onclick=()=>{if(!d.open)d.showModal();};find('[data-close]').onclick=()=>{cancel();d.close();};d.addEventListener('cancel',cancel);d.addEventListener('close',cancel);stop.onclick=cancel;
const yieldUi=()=>new Promise(resolve=>setTimeout(resolve,0));
async function runScene(previewOnly){if(active)return;const run={cancelled:false};active=run;result=null;start.disabled=true;preview.disabled=true;stop.disabled=false;exp.disabled=true;select.disabled=true;const sceneSelect=find('[data-scene]');sceneSelect.disabled=true;const scene=sceneSelect.value;out.textContent='';let gl,program,vertex,fragment,vao,snapshot=null;const old=find('canvas'),canvas=old.cloneNode(false);old.replaceWith(canvas);const [width,height]=previewOnly?[640,360]:(presets[select.value]||presets[720]);canvas.width=width;canvas.height=height;
try{status.textContent='Inicjalizacja WebGL 2…';await yieldUi();if(run.cancelled||!d.open||document.hidden)throw Error('Test przerwany.');gl=canvas.getContext('webgl2',{alpha:false,antialias:false,powerPreference:'high-performance',failIfMajorPerformanceCaveat:false});if(!gl)throw Error('WebGL 2 niedostępny. Brak wyniku.');if(gl.drawingBufferWidth!==width||gl.drawingBufferHeight!==height)throw Error('Sterownik nie udostępnił wybranej rozdzielczości.');const debug=gl.getExtension('WEBGL_debug_renderer_info'),renderer=debug?gl.getParameter(debug.UNMASKED_RENDERER_WEBGL):null;const software=renderer===null?null:/swiftshader|llvmpipe|softpipe|software|basic render|warp/i.test(renderer);vertex=shader(gl,gl.VERTEX_SHADER,vs);fragment=shader(gl,gl.FRAGMENT_SHADER,sourceFor(scene));program=gl.createProgram();gl.attachShader(program,vertex);gl.attachShader(program,fragment);gl.linkProgram(program);if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error('Nie można połączyć shaderów.');vao=gl.createVertexArray();gl.bindVertexArray(vao);gl.useProgram(program);gl.viewport(0,0,width,height);gl.uniform2f(gl.getUniformLocation(program,'size'),width,height);const phase=gl.getUniformLocation(program,'phase');if(scenes[scene]>0&&scenes[scene]<5)gl.uniform1i(gl.getUniformLocation(program,'scene'),scenes[scene]);const deadline=performance.now()+45000;
function check(){if(run.cancelled||!d.open||document.hidden)throw Error('Test przerwany.');if(gl.isContextLost())throw Error('Utracono kontekst WebGL.');if(performance.now()>deadline)throw Error('Przekroczono limit czasu testu.');}
async function draw(i){await yieldUi();check();const t=performance.now();gl.uniform1f(phase,i*.15);gl.drawArrays(gl.TRIANGLES,0,3);gl.finish();const ms=Math.max(performance.now()-t,.001);check();if(gl.getError()!==gl.NO_ERROR)throw Error('Błąd renderowania WebGL.');return ms;}
function retainFrame(){try{const still=canvas.cloneNode(false);still.width=640;still.height=360;const ctx=still.getContext('2d');if(ctx){ctx.drawImage(canvas,0,0,640,360);snapshot=still;}}catch(e){/* Podglad nie jest pomiarem. */}}
if(previewOnly){await draw(5);retainFrame();status.textContent='Podgląd sceny – bez pomiaru wydajności.';return;}
status.textContent='Rozgrzewka – 3 klatki';for(let i=0;i<3;i++)await draw(i);const samples=[];for(let r=0;r<rounds;r++){const times=[];for(let i=0;i<frames;i++){status.textContent=`Seria ${r+1}/${rounds} · klatka ${i+1}/${frames}`;times.push(await draw(i));}samples.push(times);}check();retainFrame();const stats=summarize(samples,width,height);result={version:'5.0.161',workload:workloadFor(scene),scene,timestamp:new Date().toISOString(),width,height,renderer,softwareRendering:software,samplesMs:samples,...stats};const mode=software===true?'Renderowanie programowe – nie oceniaj fizycznej karty.':software===null?'Typ renderera nieudostępniony – akceleracja sprzętowa niepotwierdzona.':'Renderer: '+renderer+' (identyfikacja sterownika, bez niezależnej weryfikacji sprzętu).';out.textContent=`${mode}\nMediana czasu klatki: ${stats.medianMs.toFixed(2)} ms\nP95: ${stats.p95Ms.toFixed(2)} ms\nPrzepustowość renderowania: ${stats.throughputFps.toFixed(2)} kl./s\nPiksele: ${stats.megapixelsPerSecond.toFixed(2)} Mpix/s\nRozrzut prób: ${stats.spread.toFixed(1)}%`;status.textContent='Test ukończony. Wyniki porównuj tylko przy tej samej scenie, rozdzielczości i rendererze.';exp.disabled=false;window.spReports132?.remember("GPU-benchmark",result,true);
}catch(e){status.textContent=e.message;out.textContent='Brak pełnego wyniku.';}finally{try{if(gl){try{if(vao)gl.deleteVertexArray(vao);if(program)gl.deleteProgram(program);if(vertex)gl.deleteShader(vertex);if(fragment)gl.deleteShader(fragment);}finally{gl.getExtension('WEBGL_lose_context')?.loseContext();}}}finally{if(snapshot)canvas.replaceWith(snapshot);else{canvas.width=320;canvas.height=180;}active=null;start.disabled=false;preview.disabled=false;stop.disabled=true;select.disabled=false;sceneSelect.disabled=false;}}
}
start.onclick=()=>runScene(false);preview.onclick=()=>runScene(true);
exp.onclick=()=>{if(!result)return;if(window.spReports132){window.spReports132.offer('SystemPulse-GPU-benchmark',result);return;}const url=URL.createObjectURL(new Blob([JSON.stringify(result,null,2)],{type:'application/json'}));const a=document.createElement('a');a.href=url;a.download='SystemPulse-GPU-benchmark.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);};
})(typeof window==='undefined'?null:window);
