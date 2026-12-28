(function(root){'use strict';
const presets={720:[1280,720],1080:[1920,1080],1440:[2560,1440],2160:[3840,2160]},frames=12,rounds=3;
function summarize(samples,width,height){
 if(!Object.values(presets).some(p=>p[0]===width&&p[1]===height)||!Array.isArray(samples)||samples.length!==rounds||!samples.every(s=>Array.isArray(s)&&s.length===frames&&s.every(v=>Number.isFinite(v)&&v>0)))throw Error('Niekompletne pomiary GPU.');
 const timings=samples.flat().sort((a,b)=>a-b),mid=(timings[17]+timings[18])/2;
 const rates=samples.map(s=>1000*frames/s.reduce((a,b)=>a+b,0)).sort((a,b)=>a-b);
 const mean=timings.reduce((a,b)=>a+b,0)/timings.length;
 const deviation=Math.sqrt(timings.reduce((a,b)=>a+(b-mean)**2,0)/timings.length);
 const p95=timings[Math.ceil(timings.length*.95)-1];
 const metrics={medianMs:mid,p95Ms:p95,throughputFps:rates[1],megapixelsPerSecond:rates[1]*width*height/1e6,spread:100*(rates[2]-rates[0])/rates[1],roundFps:rates,
  sampleCount:timings.length,minMs:timings[0],maxMs:timings.at(-1),meanMs:mean,frameTimeCvPercent:100*deviation/mean,slowFrameCount:timings.filter(x=>x>2*mid).length,p95ToMedianRatio:p95/mid,
  orderedRoundFps:samples.map(s=>1000*frames/s.reduce((a,b)=>a+b,0))};
 if(Object.values(metrics).flat().some(x=>!Number.isFinite(x)))throw Error('Niepoprawne statystyki GPU.');
 return metrics;
}
const scenes=Object.freeze({classic:0,city:1,desert:2,space:3,neon:4,highway:5,forest:6,canyon:7,factory:8,ocean:9,station:10,snow:11,oldtown:12,reactor:13,asteroids:14});
const vs=`#version 300 es
void main(){vec2 p=vec2(float((gl_VertexID<<1)&2),float(gl_VertexID&2));gl_Position=vec4(p*2.0-1.0,0.0,1.0);}`;
const fs=`#version 300 es
precision highp float;uniform vec2 size;uniform float phase;uniform int scene;out vec4 color;
float world(vec3 p){if(scene==1){vec2 cell=floor(p.xz/4.);vec2 q=mod(p.xz,4.)-2.;float h=1.+3.*fract(sin(dot(cell,vec2(12.9898,78.233)))*43758.5453);vec3 b=abs(vec3(q.x,p.y-h*.5,q.y))-vec3(1.1,h*.5,1.1);return min(p.y,length(max(b,0.))+min(max(b.x,max(b.y,b.z)),0.));}if(scene==2)return (p.y-.45*sin(p.x*.8)*cos(p.z*.6))*.65;if(scene==3){vec3 q=mod(p+4.,8.)-4.;return length(q)-1.2;}return min(3.-length(p.xy),length(vec3(p.xy,mod(p.z,5.)-2.5))-.7);}
vec3 render3(vec2 uv){vec3 ro=scene==4?vec3(0.,0.,phase):vec3(0.,2.2,phase*2.);vec3 rd=normalize(vec3(uv.x,uv.y-.18,1.5));float t=0.;bool hit=false;for(int j=0;j<64;j++){float d=world(ro+rd*t);if(d<.015){hit=true;break;}t+=max(d,.015);if(t>65.)break;}vec3 sky=mix(vec3(.05,.09,.19),vec3(.48,.65,.82),clamp(rd.y+.4,0.,1.));if(!hit)return sky;vec3 p=ro+rd*t;vec2 e=vec2(.02,0.);vec3 n=normalize(vec3(world(p+e.xyy)-world(p-e.xyy),world(p+e.yxy)-world(p-e.yxy),world(p+e.yyx)-world(p-e.yyx)));vec3 l=normalize(vec3(-.6,.9,-.4));float diffuse=max(dot(n,l),0.);float shadow=1.;float st=.08;for(int j=0;j<12;j++){float h=world(p+n*.04+l*st);shadow=min(shadow,clamp(8.*h/st,0.,1.));st+=max(h,.06);if(st>12.)break;}vec3 base=scene==2?vec3(.8,.49,.21):scene==3?vec3(.36,.43,.57):vec3(.12,.45,.65);float grid=step(.85,fract(p.x*2.))*step(.6,fract(p.y*2.));base+=grid*vec3(.6,.4,.15);if(scene==4)base+=.4*sin(p.z*3.+vec3(0.,2.,4.));vec3 c=base*(.22+.78*diffuse*shadow)+.35*pow(max(dot(reflect(-l,n),-rd),0.),24.);return mix(c,sky,1.-exp(-t*.025));}
void main(){vec2 p=(gl_FragCoord.xy*2.0-size)/size.y;if(scene!=0){color=vec4(clamp(render3(p),0.,1.),1.);return;}float a=atan(p.y,p.x);float r=length(p);vec3 c=vec3(0.0);for(int i=0;i<32;i++){float k=float(i)+1.0;float wave=sin(a*k+phase+r*8.0)+cos(r*k*1.6-phase);c+=vec3(sin(wave+k*.3),cos(wave+k*.2),sin(wave+k*.1+2.0))*.012;}color=vec4(clamp(c+vec3(.18,.34,.45)+.25*sin(vec3(2.,3.,5.)*r-phase),0.,1.),1.);}`;
const sceneLabels=Object.freeze({classic:'Klasyczna',city:'Miasto 3D',desert:'Pustynia 3D',space:'Kosmos 3D',neon:'Neonowy tunel 3D',highway:'Autostrada o zachodzie',forest:'Las iglasty',canyon:'Kanion skalny',factory:'Hala przemysłowa',ocean:'Ocean i wyspy',station:'Stacja orbitalna',snow:'Górski szlak zimowy',oldtown:'Kamienna starówka',reactor:'Reaktor energetyczny',asteroids:'Pas asteroid'});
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
const newWorld=`#elif SCENE == 11
 vec2 r=vec2((p.y-.23*sin(p.z*.6))*.8,12.);
 float mountain=abs(p.x)-4.5;
 float peak=3.0+2.0*sin(p.z*.19)+.65*cos(p.z*.85);
 r=nearHit(r,vec2(max(p.y-peak+mountain*.16,-mountain)*.6,p.y>1.8?12.:10.));
 float z=mod(p.z+4.,8.)-4.;
 r=nearHit(r,vec2(cyl(vec3(abs(p.x)-3.4,p.y-.65,z),.09,.75),8.));
 r=nearHit(r,vec2(box(vec3(abs(p.x)-3.4,p.y-1.25,z),vec3(.20,.11,.08)),5.));
 return r;
#elif SCENE == 12
 vec2 r=vec2(p.y,13.);
 vec2 cell=floor((p.xz+3.)/6.);
 vec2 q=mod(p.xz+3.,6.)-3.;
 if(abs(cell.x)>.1){
 float h=2.8+1.6*hash(cell);vec3 a=vec3(q.x,p.y-h*.5,q.y);
 r=nearHit(r,vec2(box(a,vec3(2.4,h*.5,2.4)),14.));
 float roof=max(abs(q.x)*.65+p.y-h-1.3,max(h-p.y,abs(q.y)-2.5));
 // Sloping roof above the rectangular facade.
 roof=max(p.y-h-1.3+abs(q.x)*.54,max(h-p.y,abs(q.y)-2.5));
 r=nearHit(r,vec2(roof*.8,5.));
 }
 float z=mod(p.z+5.,10.)-5.;
 r=nearHit(r,vec2(cyl(vec3(abs(p.x)-2.3,p.y-1.45,z),.075,1.45),3.));
 r=nearHit(r,vec2(box(vec3(abs(p.x)-2.3,p.y-3.,z),vec3(.22,.19,.22)),4.));
 return r;
#elif SCENE == 13
 vec2 r=vec2(min(p.y,8.-p.y),3.);
 r=nearHit(r,vec2(8.-abs(p.x),3.));
 float z=mod(p.z+6.,12.)-6.;
 vec3 q=vec3(abs(p.x)-4.4,p.y-3.,z);
 r=nearHit(r,vec2(cyl(q,1.4,2.8),6.));
 float ring=length(vec2(length(q.xz)-1.48,mod(q.y+.5,1.)-.5))-.115;
 r=nearHit(r,vec2(ring,15.));
 r=nearHit(r,vec2(box(vec3(p.x,p.y-7.5,z),vec3(7.5,.15,.4)),5.));
 r=nearHit(r,vec2(box(vec3(p.x,p.y-7.28,z),vec3(2.,.09,.35)),15.));
 return r;
#elif SCENE == 14
 vec3 q=mod(p+5.,10.)-5.;vec3 cell=floor((p+5.)/10.);
 q.x+=1.2*sin(cell.z*1.7+cell.y);q.y+=sin(cell.x*2.1+cell.z);
 float radius=1.1+hash(cell.xz+cell.y)*1.5;
 float rough=.18*sin(q.x*4.)*sin(q.y*3.)*sin(q.z*5.);
 return vec2((length(q)-radius+rough)*.7,10.);
#else
 vec2 r=vec2(5.-length(p.xy),3.);`;
const newMaterials=` if(m==12.)return vec3(.82,.92,1.)*(.86+.14*hash(floor(p.xz*26.)));
 if(m==13.){vec2 f=fract(vec2(p.x*1.25+floor(p.z*1.5)*.5,p.z*1.5));return mix(vec3(.10,.09,.08),vec3(.41,.39,.35),smoothstep(.015,.07,min(min(f.x,1.-f.x),min(f.y,1.-f.y)))*(.75+.25*hash(floor(p.xz*1.5))));}
 if(m==14.){float brick=step(.08,fract(p.y*2.))*step(.075,fract((p.x+p.z)*2.+floor(p.y*2.)*.5));float window=step(.22,fract((p.x+p.z)*.65))*step(fract((p.x+p.z)*.65),.74)*step(.32,fract(p.y*.8))*step(fract(p.y*.8),.86);return mix(mix(vec3(.28,.26,.23),vec3(.72,.62,.48),brick),vec3(.09,.15,.21),window);}
 if(m==15.)return vec3(.07,1.2,1.5);
 return vec3(.035,.25,.36);`;
const enhanced162=enhanced.replace('#else\n vec2 r=vec2(5.-length(p.xy),3.);',newWorld)
 .replace(' return vec3(.035,.25,.36);',newMaterials)
 .replace('#if SCENE == 10\n float star','#if SCENE == 10 || SCENE == 14\n float star')
 .replace('#elif SCENE == 10\n ro.y=0.;rd=normalize(vec3(uv.x,uv.y,1.5));','#elif SCENE == 10\n ro.y=0.;rd=normalize(vec3(uv.x,uv.y,1.5));\n#elif SCENE == 14\n ro=vec3(0.,3.8,phase*2.);rd=normalize(vec3(uv.x,uv.y-.1,1.5));')
 .replace('if(h.y==4.)c=base;','if(h.y==4.||h.y==15.)c=base;');
function sourceFor(scene){if(!Object.hasOwn(scenes,scene))throw Error('Nieznana scena GPU.');return scenes[scene]<5?fs:(scenes[scene]<11?enhanced:enhanced162).replace('SCENE_ID',String(scenes[scene]));}
function workloadFor(scene){if(!Object.hasOwn(scenes,scene))throw Error('Nieznana scena GPU.');return scene==='classic'?'webgl2-procedural-v1':scenes[scene]<5?'webgl2-raymarch-v1-'+scene:scenes[scene]<11?'webgl2-raymarch-v2-'+scene:'webgl2-raymarch-v3-'+scene;}
const suiteScenes=Object.freeze(Object.keys(scenes));
const quickScenes=Object.freeze(['classic','highway','forest','reactor']);
async function runSequence(ids,measure,check,onResult=()=>{}){
 if(!Array.isArray(ids)||!ids.length||new Set(ids).size!==ids.length||!ids.every(id=>Object.hasOwn(scenes,id)))throw Error('Niepoprawna lista scen.');
 const results=[];let failure=null;
 try{
  for(const [index,id] of ids.entries()){
   check();
   const value=await measure(id,index,ids.length);
   check();
   if(!value||value.scene!==id||value.workload!==workloadFor(id))throw Error('Nieprawidłowy wynik sceny.');
   if(results.length&&(value.width!==results[0].width||value.height!==results[0].height||value.renderer!==results[0].renderer||value.softwareRendering!==results[0].softwareRendering))throw Error('Zmieniono konfigurację renderera podczas testu.');
   results.push(value);onResult(value,results.length);
  }
 }catch(e){failure=String(e?.message||e);}
 return {results,complete:results.length===ids.length&&!failure,failure};
}
// Baseline contains only complete per-scene measurements, never a preview or a fabricated score.
function baselineFrom(data){
 if(!data||typeof data!=='object')throw Error('Brak wyniku GPU.');
 const rows=data.schema==='systempulse-gpu-suite-v1'?data.results:[data];
 if(!Array.isArray(rows)||!rows.length||rows.length>suiteScenes.length)throw Error('Brak ukończonych scen.');
 const seen=new Set();
 const measurements=rows.map(r=>{
  if(!r||!Object.hasOwn(scenes,r.scene)||seen.has(r.scene)||r.workload!==workloadFor(r.scene))throw Error('Nieznane lub powtórzone obciążenie GPU.');
  if(!(r.renderer===null||typeof r.renderer==='string'&&r.renderer.length<=512&&r.renderer.trim())||![true,false,null].includes(r.softwareRendering))throw Error('Niepoprawny renderer.');
  if(typeof r.timestamp!=='string'||!Number.isFinite(Date.parse(r.timestamp)))throw Error('Brak daty pomiaru.');
  seen.add(r.scene);
  const stats=summarize(r.samplesMs,r.width,r.height);
  if(r.samplesMs.some(row=>row.some(v=>v<.001||v>45000)))throw Error('Czas klatki poza zakresem pomiaru.');
  return {id:r.scene,name:sceneLabels[r.scene],scene:r.scene,workload:r.workload,width:r.width,height:r.height,renderer:r.renderer,softwareRendering:r.softwareRendering,timestamp:r.timestamp,samplesMs:r.samplesMs.map(row=>[...row]),...stats};
 });
 const complete=data.schema==='systempulse-gpu-suite-v1'?data.complete===true:true;
 return {schema:'systempulse-gpu-baseline-v1',timestamp:measurements.at(-1).timestamp,complete,results:measurements};
}
function loadBaseline(raw){
 if(typeof raw!=='string'||raw.length>100000)return null;
 try{const x=JSON.parse(raw);if(x.schema!=='systempulse-gpu-baseline-v1'||typeof x.complete!=='boolean')return null;return baselineFrom({schema:'systempulse-gpu-suite-v1',complete:x.complete,results:x.results});}catch{return null;}
}
function compareBaseline(before,after){
 if(before?.schema!=='systempulse-gpu-baseline-v1')throw Error('Brak punktu odniesienia.');
 const base=baselineFrom({schema:'systempulse-gpu-suite-v1',complete:before.complete,results:before.results}),cur=baselineFrom(after);
 const old=new Map(base.results.map(r=>[r.scene,r]));
 const results=cur.results.map(r=>{
  const b=old.get(r.scene);let reason=null;
  if(!b)reason='Brak sceny w punkcie odniesienia';
  else if(b.workload!==r.workload||b.width!==r.width||b.height!==r.height)reason='Inna rozdzielczość lub obciążenie';
  else if(!b.renderer||!r.renderer||b.softwareRendering===null||r.softwareRendering===null)reason='Brak identyfikacji renderera';
  else if(b.renderer!==r.renderer||b.softwareRendering!==r.softwareRendering)reason='Inny renderer';
  const row={id:r.scene,name:r.name,scene:r.scene,workload:r.workload,width:r.width,height:r.height,renderer:r.renderer,softwareRendering:r.softwareRendering,comparable:reason===null,reason};
  if(!reason){
   const delta=(oldValue,newValue)=>100*(newValue-oldValue)/oldValue;
   row.beforeFps=b.throughputFps;row.afterFps=r.throughputFps;row.fpsChangePercent=delta(b.throughputFps,r.throughputFps);
   row.beforeP95Ms=b.p95Ms;row.afterP95Ms=r.p95Ms;row.p95ChangePercent=delta(b.p95Ms,r.p95Ms);
   row.beforeCvPercent=b.frameTimeCvPercent;row.afterCvPercent=r.frameTimeCvPercent;row.cvChangePoints=r.frameTimeCvPercent-b.frameTimeCvPercent;
   row.beforeSlowFrames=b.slowFrameCount;row.afterSlowFrames=r.slowFrameCount;
  }return row;
 });
 // Missing current scenes are not considered zero-FPS failures.
 for(const b of base.results)if(!cur.results.some(r=>r.scene===b.scene))results.push({id:b.scene,name:b.name,scene:b.scene,comparable:false,reason:'Brak sceny w bieżącym pomiarze'});
 return {schema:'systempulse-gpu-comparison-v1',workload:'webgl2-before-after-v1',beforeTimestamp:base.timestamp,timestamp:cur.timestamp,beforeComplete:base.complete,afterComplete:cur.complete,comparableScenes:results.filter(x=>x.comparable).length,results};
}
const repeatCycles=3;
function chartData(data){
 const stats=summarize(data.samplesMs,data.width,data.height);
 return {maxMs:stats.maxMs,medianMs:stats.medianMs,p95Ms:stats.p95Ms,bars:data.samplesMs.flatMap((round,r)=>round.map((ms,i)=>({round:r+1,frame:i+1,ms,height:Math.max(1,100*ms/stats.maxMs),slow:ms>2*stats.medianMs})))};
}
async function runRepeat(scene,measure,check,onResult=()=>{}){
 if(!Object.hasOwn(scenes,scene))throw Error('Nieznana scena GPU.');
 const results=[];let failure=null;
 try{
  for(let i=0;i<repeatCycles;i++){
   check();const data=await measure(scene,i,repeatCycles);check();
   if(!data||data.scene!==scene||data.workload!==workloadFor(scene))throw Error('Nieprawidłowy wynik sceny.');
   const {results:[validated]}=baselineFrom(data);
   const first=results[0];
   if(first&&(first.width!==validated.width||first.height!==validated.height||first.renderer!==validated.renderer||first.softwareRendering!==validated.softwareRendering))throw Error('Zmieniono konfigurację renderera podczas testu.');
   const row={...data,...validated,id:'cycle-'+(i+1),name:'Powtórzenie '+(i+1),cycle:i+1};
   results.push(row);onResult(row,results.length);
  }
 }catch(e){failure=String(e?.message||e);}
 const first=results[0],last=results.at(-1),complete=results.length===repeatCycles&&!failure;
 const comparable=!!first&&results.length>=2&&!!first.renderer&&first.softwareRendering!==null;
 const fps=results.map(r=>r.throughputFps);
 const repeatSummary={comparable,completedCycles:results.length,measuredFrames:results.length*frames*rounds,firstToLastFpsChangePercent:comparable?100*(last.throughputFps-first.throughputFps)/first.throughputFps:null,cycleSpreadPercent:comparable?100*(Math.max(...fps)-Math.min(...fps))/(fps.reduce((a,b)=>a+b,0)/fps.length):null};
 return {results,complete,failure,repeatSummary};
}
const scaleLevels=Object.freeze(['720','1080','1440','2160']);
const levelLabel=Object.freeze({'720':'HD 720p','1080':'Full HD 1080p','1440':'QHD 1440p','2160':'4K UHD'});
async function runScale(scene,measure,check,onResult=()=>{}){
 if(!Object.hasOwn(scenes,scene))throw Error('Nieznana scena GPU.');
 const results=[];let failure=null;
 try{
  for(const [index,level] of scaleLevels.entries()){
   check();const [width,height]=presets[level];
   const data=await measure(scene,width,height,index,scaleLevels.length);check();
   if(!data||data.scene!==scene||data.workload!==workloadFor(scene)||data.width!==width||data.height!==height)throw Error('Nieprawidłowa scena lub rozdzielczość.');
   const {results:[validated]}=baselineFrom(data),first=results[0];
   if(first&&(first.renderer!==validated.renderer||first.softwareRendering!==validated.softwareRendering))throw Error('Zmieniono renderer podczas serii.');
   const comparable=!!first&&!!first.renderer&&first.softwareRendering!==null;
   const pixels=width*height,basePixels=presets[720][0]*presets[720][1];
   const row={...data,...validated,id:'res-'+level,name:levelLabel[level],level,pixels,pixelRatioTo720p:pixels/basePixels,
    fpsChangeVs720pPercent:comparable?100*(validated.throughputFps-first.throughputFps)/first.throughputFps:null,
    p95ChangeVs720pPercent:comparable?100*(validated.p95Ms-first.p95Ms)/first.p95Ms:null};
   results.push(row);onResult(row,results.length);
  }
 }catch(e){failure=String(e?.message||e);}
 return {results,complete:results.length===scaleLevels.length&&!failure,failure};
}
const enduranceTimes=Object.freeze([15,30,60]),enduranceFrameLimit=1800;
function gpuTemperature(data){
 const rows=Array.isArray(data?.sensors)?data.sensors:[];
 const temperatures=rows.filter(s=>s&&s.group==='gpu'&&Number.isFinite(s.tempC)&&s.tempC>=0&&s.tempC<=150).map(s=>s.tempC);
 return temperatures.length?Math.max(...temperatures):null;
}
function thermalMonitor(read,clock,limit=90){
 let lastRequest=-Infinity,pending=false,closed=false,peakC=null,snapshotCount=0,latestC=null,lastReading=-Infinity;
 return {
  poll(){if(closed||pending||typeof read!=='function'||clock()-lastRequest<5000)return;
   lastRequest=clock();pending=true;
   Promise.resolve().then(read).then(data=>{
    if(closed)return;latestC=gpuTemperature(data);
    if(latestC!==null){lastReading=clock();peakC=peakC===null?latestC:Math.max(peakC,latestC);snapshotCount++;}
   }).catch(()=>{latestC=null;}).finally(()=>{pending=false;});
  },
  check(){if(latestC!==null&&clock()-lastReading<=10000&&latestC>=limit)throw Error('Próg ostrzegawczy GPU: '+latestC.toFixed(1)+' °C. Przerwano test.');},
  report(){return {thermalAlertThresholdC:limit,peakReportedGpuC:peakC,gpuTemperatureSnapshots:snapshotCount,latestReadingFresh:latestC!==null&&clock()-lastReading<=10000};},
  close(){closed=true;}
 };
}
async function collectEndurance(seconds,width,height,draw,clock,check,progress=()=>{}){
 if(!enduranceTimes.includes(seconds)||!Object.values(presets).some(p=>p[0]===width&&p[1]===height))throw Error('Niepoprawna konfiguracja testu.');
 const began=clock(),samples=[];let failure=null,reason='duration';
 try{
  while(clock()-began<seconds*1000&&samples.length<enduranceFrameLimit){
   check();const ms=await draw(samples.length%frames);check();
   if(!Number.isFinite(ms)||ms<=0||ms>120000)throw Error('Niepoprawny czas klatki.');
   samples.push(ms);if(samples.length===1||samples.length%12===0)progress(Math.min(seconds,(clock()-began)/1000),samples.length);
  }
  if(clock()-began<seconds*1000){reason='frame-cap';}
 }catch(e){failure=String(e?.message||e);reason='interrupted';}
 const elapsedMs=Math.max(0,clock()-began),complete=reason==='duration'&&samples.length>0;
 const results=[];
 for(let i=0;i+frames*rounds<=samples.length;i+=frames*rounds){
  const block=samples.slice(i,i+frames*rounds),samplesMs=Array.from({length:rounds},(_,j)=>block.slice(j*frames,(j+1)*frames));
  results.push({id:'block-'+(results.length+1),name:'Blok '+(results.length+1),block:results.length+1,width,height,samplesMs,...summarize(samplesMs,width,height)});
 }
 const ordered=[...samples].sort((a,b)=>a-b),total=samples.reduce((a,b)=>a+b,0),n=samples.length;
 const aggregate=n?{minMs:ordered[0],maxMs:ordered[n-1],meanMs:total/n,p95Ms:ordered[Math.ceil(n*.95)-1],throughputFps:1000*n/total}:null;
 return {complete,reason,failure,elapsedMs,measuredFrames:n,aggregate,results,tailSamplesMs:samples.slice(results.length*frames*rounds)};
}
const pixelSizes=Object.freeze([256,512]),pixelSeeds=Object.freeze([0,31,173]);
const pixelShader=`#version 300 es
precision highp float;precision highp int;
uniform uint seed;out vec4 color;
void main(){
 uvec2 p=uvec2(gl_FragCoord.xy);uint x=p.x,y=p.y;
 uvec3 v=uvec3(x*13u+y*7u+seed*19u,(x*29u)^(y*11u)^(seed*37u),((x/8u+y/8u+seed)&1u)*255u);
 color=vec4(vec3(v&uvec3(255u))/255.0,1.0);
}`;
function pixelReference(x,y,seed){return [(x*13+y*7+seed*19)&255,((x*29)^(y*11)^(seed*37))&255,((Math.floor(x/8)+Math.floor(y/8)+seed)&1)*255,255];}
function comparePixels(bytes,size,seed){
 if(!pixelSizes.includes(size)||!pixelSeeds.includes(seed)||!(bytes instanceof Uint8Array)||bytes.length!==size*size*4)throw Error('Niekompletny odczyt RGBA8.');
 let mismatchPixels=0,mismatchChannels=0,maxChannelDelta=0,firstMismatch=null;
 for(let y=0;y<size;y++)for(let x=0;x<size;x++){
  const i=(y*size+x)*4,expected=pixelReference(x,y,seed);let wrong=false;
  for(let c=0;c<4;c++){const delta=Math.abs(bytes[i+c]-expected[c]);if(delta){wrong=true;mismatchChannels++;maxChannelDelta=Math.max(maxChannelDelta,delta);}}
  if(wrong){mismatchPixels++;if(!firstMismatch)firstMismatch={x,y,expected,actual:Array.from(bytes.subarray(i,i+4))};}
 }
 return {checkedPixels:size*size,mismatchPixels,mismatchChannels,maxChannelDelta,firstMismatch};
}
async function runPixelCheck(render,check,progress=()=>{}){
 const results=[];let failure=null;
 try{
  for(const size of pixelSizes)for(const seed of pixelSeeds){
   check();progress(size,seed,results.length+1);const bytes=await render(size,seed);check();
   results.push({id:'px-'+size+'-'+seed,name:size+'×'+size+' / wzór '+seed,size,seed,...comparePixels(bytes,size,seed)});
  }
 }catch(e){failure=String(e?.message||e);}
 const checkedPixels=results.reduce((a,r)=>a+r.checkedPixels,0),mismatchPixels=results.reduce((a,r)=>a+r.mismatchPixels,0);
 return {complete:results.length===pixelSizes.length*pixelSeeds.length&&!failure,failure,checkedPixels,mismatchPixels,results};
}
const capabilityLimits=Object.freeze({
 texture:['MAX_TEXTURE_SIZE','MAX_CUBE_MAP_TEXTURE_SIZE','MAX_3D_TEXTURE_SIZE','MAX_ARRAY_TEXTURE_LAYERS','MAX_TEXTURE_IMAGE_UNITS','MAX_VERTEX_TEXTURE_IMAGE_UNITS','MAX_COMBINED_TEXTURE_IMAGE_UNITS'],
 framebuffer:['MAX_RENDERBUFFER_SIZE','MAX_VIEWPORT_DIMS','MAX_COLOR_ATTACHMENTS','MAX_DRAW_BUFFERS','MAX_SAMPLES'],
 shaders:['MAX_VERTEX_ATTRIBS','MAX_VERTEX_UNIFORM_COMPONENTS','MAX_FRAGMENT_UNIFORM_COMPONENTS','MAX_VARYING_COMPONENTS','MAX_UNIFORM_BUFFER_BINDINGS','MAX_UNIFORM_BLOCK_SIZE','MAX_VERTEX_UNIFORM_BLOCKS','MAX_FRAGMENT_UNIFORM_BLOCKS','MAX_COMBINED_UNIFORM_BLOCKS'],
 buffers:['MAX_TRANSFORM_FEEDBACK_INTERLEAVED_COMPONENTS','MAX_TRANSFORM_FEEDBACK_SEPARATE_ATTRIBS','MAX_TRANSFORM_FEEDBACK_SEPARATE_COMPONENTS','UNIFORM_BUFFER_OFFSET_ALIGNMENT']
});
function inspectCapabilities(gl){
 if(!gl||gl.isContextLost())throw Error('WebGL 2 niedostępny lub utracony.');
 const errors=[];
 function read(key,fn,validate){
  try{const x=fn();if(gl.getError()!==gl.NO_ERROR||!validate(x))throw Error('Brak wiarygodnego odczytu');return x;}
  catch(e){errors.push({key,error:String(e?.message||e)});return null;}
 }
 const str=x=>typeof x==='string'&&x.trim().length>0&&x.length<=4096;
 const parameter=(key,valid)=>read(key,()=>{if(typeof gl[key]!=='number')throw Error('Brak stałej API');return gl.getParameter(gl[key]);},valid);
 const version=parameter('VERSION',str),shadingLanguageVersion=parameter('SHADING_LANGUAGE_VERSION',str),vendor=parameter('VENDOR',str),maskedRenderer=parameter('RENDERER',str);
 let renderer=null,unmaskedVendor=null;
 try{const debug=gl.getExtension('WEBGL_debug_renderer_info');if(debug){
  renderer=read('UNMASKED_RENDERER_WEBGL',()=>gl.getParameter(debug.UNMASKED_RENDERER_WEBGL),str);
  unmaskedVendor=read('UNMASKED_VENDOR_WEBGL',()=>gl.getParameter(debug.UNMASKED_VENDOR_WEBGL),str);
 }}catch(e){errors.push({key:'WEBGL_debug_renderer_info',error:String(e?.message||e)});}
 const softwareRendering=renderer===null?null:/swiftshader|llvmpipe|softpipe|software|basic render|warp/i.test(renderer);
 const limitGroups=Object.entries(capabilityLimits).map(([id,keys])=>({id,name:({texture:'Tekstury',framebuffer:'Bufory obrazu',shaders:'Shadery',buffers:'Bufory danych'})[id],rows:keys.map(key=>{
  const value=parameter(key,x=>key==='MAX_VIEWPORT_DIMS'?x&&x.length===2&&Array.from(x).every(v=>Number.isSafeInteger(v)&&v>0):Number.isSafeInteger(x)&&x>=0);
  return {id:key,name:key,value:value===null?null:key==='MAX_VIEWPORT_DIMS'?Array.from(value):value};
 })}));
 const precision=[];
 for(const stage of ['VERTEX_SHADER','FRAGMENT_SHADER'])for(const kind of ['LOW_FLOAT','MEDIUM_FLOAT','HIGH_FLOAT','LOW_INT','MEDIUM_INT','HIGH_INT']){
  const value=read(stage+'/'+kind,()=>{if(typeof gl[stage]!=='number'||typeof gl[kind]!=='number')throw Error('Brak stałej API');return gl.getShaderPrecisionFormat(gl[stage],gl[kind]);},x=>x&&[x.rangeMin,x.rangeMax,x.precision].every(v=>Number.isInteger(v)&&v>=0));
  precision.push({id:stage+'-'+kind,name:stage+' / '+kind,rangeMin:value?.rangeMin??null,rangeMax:value?.rangeMax??null,precision:value?.precision??null});
 }
 const extensionList=read('extensions',()=>gl.getSupportedExtensions(),x=>Array.isArray(x)&&x.length<=1024&&x.every(str));
 const extensions=extensionList===null?null:[...new Set(extensionList)].sort();
 const context=read('contextAttributes',()=>gl.getContextAttributes(),x=>x&&typeof x==='object');
 const attributes=context?Object.fromEntries(['alpha','antialias','depth','stencil','premultipliedAlpha','preserveDrawingBuffer','desynchronized'].map(k=>[k,typeof context[k]==='boolean'?context[k]:null])):null;
 if(gl.isContextLost())throw Error('Utracono kontekst WebGL.');
 return {version,shadingLanguageVersion,vendor,maskedRenderer,renderer,unmaskedVendor,softwareRendering,limitGroups,precision,extensions,attributes,errors,complete:errors.length===0};
}
function testFramebufferFormats(gl,extensions){
 const rows=[];
 for(const format of ['RGBA8','RGBA16F','RGBA32F']){
  let tex,fbo,status=null,error=null,state='not-tested';
  try{
   if(gl.isContextLost())throw Error('Utracono kontekst WebGL.');
   if(format!=='RGBA8'&&(!Array.isArray(extensions)||!extensions.includes('EXT_color_buffer_float')||!gl.getExtension('EXT_color_buffer_float'))){rows.push({id:format,name:format,state:'extension-not-available',status:null,error:null});continue;}
   tex=gl.createTexture();fbo=gl.createFramebuffer();if(!tex||!fbo)throw Error('Brak zasobów GPU.');
   gl.bindTexture(gl.TEXTURE_2D,tex);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.NEAREST);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.NEAREST);
   gl.texStorage2D(gl.TEXTURE_2D,1,gl[format],4,4);
   gl.bindFramebuffer(gl.FRAMEBUFFER,fbo);gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,tex,0);
   status=gl.checkFramebufferStatus(gl.FRAMEBUFFER);
   if(gl.getError()!==gl.NO_ERROR||gl.isContextLost())throw Error('Błąd API podczas tworzenia bufora.');
   state=status===gl.FRAMEBUFFER_COMPLETE?'complete':'incomplete';
  }catch(e){error=String(e?.message||e);state='error';}
  finally{try{gl.bindFramebuffer(gl.FRAMEBUFFER,null);gl.bindTexture(gl.TEXTURE_2D,null);if(fbo)gl.deleteFramebuffer(fbo);if(tex)gl.deleteTexture(tex);}catch{}}
  rows.push({id:format,name:format,state,status:Number.isInteger(status)?status:null,error});
 }
 return rows;
}
const textureSizes=Object.freeze([256,512]),textureSeeds=Object.freeze([7,113]);
const textureShader=`#version 300 es
precision highp float;precision highp int;
uniform highp sampler2D sourceTex;
uniform int mirrored;
out vec4 color;
void main(){
 ivec2 p=ivec2(gl_FragCoord.xy);
 if(mirrored==1)p=textureSize(sourceTex,0)-ivec2(1)-p;
 color=texelFetch(sourceTex,p,0);
}`;
function textureInput(size,seed){
 if(!textureSizes.includes(size)||!textureSeeds.includes(seed))throw Error('Nieznany wzór tekstury.');
 const bytes=new Uint8Array(size*size*4);
 for(let y=0;y<size;y++)for(let x=0;x<size;x++){
  const i=(y*size+x)*4;
  bytes[i]=(x*17+y*23+seed)&255;bytes[i+1]=(x*3^y*31^seed*11)&255;
  bytes[i+2]=(x*y+seed*13)&255;bytes[i+3]=(x*7+y*5+seed*19)&255;
 }
 return bytes;
}
function compareTexture(bytes,expected,size,mirror=false){
 if(!textureSizes.includes(size)||!(bytes instanceof Uint8Array)||!(expected instanceof Uint8Array)||bytes.length!==size*size*4||expected.length!==bytes.length)throw Error('Niekompletny odczyt tekstury.');
 let mismatchPixels=0,mismatchChannels=0,maxChannelDelta=0,firstMismatch=null;
 for(let y=0;y<size;y++)for(let x=0;x<size;x++){
  const i=(y*size+x)*4,j=mirror?((size-1-y)*size+size-1-x)*4:i;let wrong=false;
  for(let c=0;c<4;c++){const d=Math.abs(bytes[i+c]-expected[j+c]);if(d){wrong=true;mismatchChannels++;maxChannelDelta=Math.max(maxChannelDelta,d);}}
  if(wrong){mismatchPixels++;if(!firstMismatch)firstMismatch={x,y,expected:Array.from(expected.subarray(j,j+4)),actual:Array.from(bytes.subarray(i,i+4))};}
 }
 return {checkedPixels:size*size,mismatchPixels,mismatchChannels,maxChannelDelta,firstMismatch};
}
async function runTextureCheck(render,check,progress=()=>{}){
 const results=[];let failure=null;
 try{
  for(const size of textureSizes)for(const seed of textureSeeds){
   check();progress(size,seed,results.length/2+1);
   const input=textureInput(size,seed),read=await render(size,input);check();
   const sample=compareTexture(read.sampled,input,size),copy=compareTexture(read.copied,input,size,true);
   for(const [stage,stats] of [['Próbkowanie',sample],['Kopia i odbicie',copy]])results.push({id:size+'-'+seed+'-'+results.length,name:size+'×'+size+' / '+seed+' / '+stage,size,seed,stage,...stats});
  }
 }catch(e){failure=String(e?.message||e);}
 return {complete:results.length===8&&!failure,failure,checkedPixels:results.reduce((a,r)=>a+r.checkedPixels,0),mismatchPixels:results.reduce((a,r)=>a+r.mismatchPixels,0),results};
}
if(typeof module!=='undefined')module.exports={summarize,presets,frames,rounds,scenes,sceneLabels,sourceFor,workloadFor,vs,suiteScenes,quickScenes,runSequence,baselineFrom,loadBaseline,compareBaseline,chartData,runRepeat,repeatCycles,runScale,scaleLevels,collectEndurance,enduranceTimes,enduranceFrameLimit,gpuTemperature,thermalMonitor,pixelSizes,pixelSeeds,pixelShader,pixelReference,comparePixels,runPixelCheck,capabilityLimits,inspectCapabilities,testFramebufferFormats,textureSizes,textureSeeds,textureShader,textureInput,compareTexture,runTextureCheck};
if(!root?.chrome?.webview)return;
const bar=document.getElementById('sp-tools071');if(!bar)return;
const button=document.createElement('button');button.type='button';button.dataset.spTool='true';button.dataset.spToolId='benchmark-gpu';button.textContent='Benchmark GPU';bar.append(button);
const d=document.createElement('dialog');d.className='sp-bench076 sp-gpu077';d.innerHTML='<h2>Benchmark GPU – WebGL 2</h2><p>Wybierana scena proceduralna 3D, rozgrzewka i trzy serie po 12 klatek. Test mierzy renderowanie wraz z synchronizacją sterownika, nie FPS gry ani czysty czas GPU. Zamknij pozostałe testy przed rozpoczęciem. Renderowanie programowe nie jest wynikiem fizycznej karty. Seria działa do 5 minut; można ją przerwać między klatkami. Test obciążenia ma limit 1800 klatek; czujniki temperatury mogą być niedostępne. Obserwuj temperatury i przerwij test w razie nieprawidłowości.</p><label>Rozdzielczość <select data-resolution><option value="720">1280 × 720</option><option value="1080">1920 × 1080</option><option value="1440">2560 × 1440</option><option value="2160">3840 × 2160</option></select></label><label>Scena <select data-scene>'+Object.entries(sceneLabels).map(([id,label])=>'<option value="'+id+'">'+label+'</option>').join('')+'</select></label><p data-info role="status" aria-live="polite">Gotowy do testu.</p><canvas aria-label="Scena testowa GPU" width="320" height="180"></canvas><pre data-results></pre><div class="sp-smart-actions"><button data-preview>Podgląd 3D</button><button data-start>Test jednej sceny</button><button data-quick>Szybka seria (4)</button><button data-suite>Pełna seria (15)</button><button data-repeat>Powtarzalność (3×)</button><button data-scale>Test HD → 4K (4)</button><label>Czas obciążenia <select data-duration><option value="15">15 s</option><option value="30">30 s</option><option value="60">60 s</option></select></label><button data-endurance>Test obciążenia</button><button data-pixel>Kontrola pikseli GPU</button><button data-capabilities>Możliwości WebGL 2</button><button data-texture>Kontrola tekstur GPU</button><button data-stop disabled>Przerwij</button><button data-export disabled>Eksport wyników</button><button data-close>Zamknij</button></div><div class="sp-gpu-chart164" data-chart-panel hidden><h3>Czas klatek (ms)</h3><label>Pomiar <select data-chart-choice></select></label><p data-chart-caption></p><div data-chart-bars class="sp-gpu-bars164" role="img"></div><small>1–12 / 13–24 / 25–36: trzy rundy. Pomarańczowe: ponad 2× medianę. Skala do najdłuższej klatki danego pomiaru.</small></div><div class="sp-gpu-baseline163"><h3>Porównanie przed / po</h3><p data-baseline-status role="status">Brak punktu odniesienia.</p><div class="sp-smart-actions"><button data-baseline-save disabled>Zapisz bieżący jako PRZED</button><button data-baseline-clear>Usuń punkt odniesienia</button><button data-compare-export disabled>Eksport porównania</button></div><pre data-compare-results></pre></div>';document.body.append(d);
const find=q=>d.querySelector(q),start=find('[data-start]'),preview=find('[data-preview]'),quick=find('[data-quick]'),suite=find('[data-suite]'),repeat=find('[data-repeat]'),scale=find('[data-scale]'),endurance=find('[data-endurance]'),duration=find('[data-duration]'),pixel=find('[data-pixel]'),caps=find('[data-capabilities]'),texture=find('[data-texture]'),stop=find('[data-stop]'),exp=find('[data-export]'),select=find('[data-resolution]'),status=find('[data-info]'),out=find('[data-results]');let active=null,result=null,comparison=null,baseline=null;
const saveBase=find('[data-baseline-save]'),clearBase=find('[data-baseline-clear]'),compareExport=find('[data-compare-export]'),baseStatus=find('[data-baseline-status]'),baseOut=find('[data-compare-results]'),baselineKey='sp-gpu-baseline163';
const chartPanel=find('[data-chart-panel]'),chartChoice=find('[data-chart-choice]'),chartBars=find('[data-chart-bars]'),chartCaption=find('[data-chart-caption]');
let chartRows=[];
function clearChart(){chartRows=[];chartPanel.hidden=true;chartChoice.innerHTML='';chartBars.innerHTML='';chartCaption.textContent='';}
function drawChart(){
 const row=chartRows[Number(chartChoice.value)];if(!row)return;
 const data=chartData(row);
 chartCaption.textContent=`Mediana ${data.medianMs.toFixed(2)} ms • P95 ${data.p95Ms.toFixed(2)} ms • maksimum ${data.maxMs.toFixed(2)} ms`;
 // The markup contains only validated numeric samples, indices and fixed class names.
 chartBars.innerHTML=data.bars.map(b=>`<span class="sp-gpu-bar164${b.slow?' slow':''}${b.frame===1&&b.round>1?' round':''}" style="height:${b.height.toFixed(3)}%" title="Runda ${b.round}, klatka ${b.frame}: ${b.ms.toFixed(3)} ms"></span>`).join('');
 chartBars.setAttribute?.('aria-label',chartCaption.textContent+'; 36 kolejnych klatek.');
}
function setChart(data){
 clearChart();if(!data||['systempulse-gpu-pixel-v1','systempulse-gpu-capabilities-v1','systempulse-gpu-texture-v1'].includes(data.schema))return;
 chartRows=Array.isArray(data.results)?data.results:[data];
 if(!chartRows.length)return;
 chartChoice.innerHTML=chartRows.map((r,i)=>`<option value="${i}">${r.cycle?'Powtórzenie '+r.cycle:r.level?levelLabel[r.level]:r.block?'Blok '+r.block:sceneLabels[r.scene]}</option>`).join('');
 chartChoice.value='0';chartPanel.hidden=false;drawChart();
}
chartChoice.onchange=drawChart;
let baselinePersistent=false;
try{baseline=loadBaseline(root.localStorage.getItem(baselineKey));baselinePersistent=!!baseline;}catch{}
function refreshBaseline(){
 comparison=null;compareExport.disabled=true;saveBase.disabled=!!active||!result||['systempulse-gpu-repeat-v1','systempulse-gpu-scale-v1','systempulse-gpu-endurance-v1','systempulse-gpu-pixel-v1','systempulse-gpu-capabilities-v1','systempulse-gpu-texture-v1'].includes(result.schema);clearBase.disabled=!!active||!baseline;
 baseStatus.textContent=baseline?'Punkt PRZED: '+baseline.timestamp+' | '+baseline.results.length+' scen'+(baseline.complete?'':' (seria niepełna)')+(baselinePersistent?' | zapis lokalny':' | tylko bieżąca sesja'):'Brak punktu odniesienia. Po teście zapisz wynik PRZED, następnie wykonaj test PO.';
 baseOut.textContent='';
 if(!active&&['systempulse-gpu-repeat-v1','systempulse-gpu-scale-v1','systempulse-gpu-endurance-v1','systempulse-gpu-pixel-v1','systempulse-gpu-capabilities-v1','systempulse-gpu-texture-v1'].includes(result?.schema)){baseOut.textContent='Punkt odniesienia PRZED/PO dotyczy testu jednej sceny lub serii różnych scen.';return;}
 if(!active&&baseline&&result){try{
  const current=baselineFrom(result);
  if(JSON.stringify(current)===JSON.stringify(baseline)){baseOut.textContent='Zapisano punkt PRZED. Uruchom kolejny test, aby uzyskać wynik PO.';return;}
  comparison=compareBaseline(baseline,result);
  baseOut.textContent=comparison.results.map(r=>r.name+': '+(r.comparable?`FPS renderowania ${r.beforeFps.toFixed(2)} → ${r.afterFps.toFixed(2)} (${r.fpsChangePercent>=0?'+':''}${r.fpsChangePercent.toFixed(1)}%); P95 ${r.beforeP95Ms.toFixed(2)} → ${r.afterP95Ms.toFixed(2)} ms; wolne klatki ${r.beforeSlowFrames} → ${r.afterSlowFrames}${r.softwareRendering?' [programowy]':''}`:r.reason)).join('\n');
  compareExport.disabled=comparison.comparableScenes===0;
 }catch(e){baseOut.textContent=e.message;}}
}
saveBase.onclick=()=>{if(active||!result||['systempulse-gpu-repeat-v1','systempulse-gpu-scale-v1','systempulse-gpu-endurance-v1','systempulse-gpu-pixel-v1','systempulse-gpu-capabilities-v1','systempulse-gpu-texture-v1'].includes(result.schema))return;try{baseline=baselineFrom(result);baselinePersistent=false;try{root.localStorage.setItem(baselineKey,JSON.stringify(baseline));baselinePersistent=true;}catch{}refreshBaseline();}catch(e){baseStatus.textContent=e.message;}};
clearBase.onclick=()=>{if(active)return;try{root.localStorage.removeItem(baselineKey);}catch{if(baselinePersistent){baseStatus.textContent='Nie można usunąć zapisu lokalnego.';return;}}baseline=null;baselinePersistent=false;refreshBaseline();};
compareExport.onclick=()=>{if(!comparison||!comparison.comparableScenes||active)return;if(root.spReports132){root.spReports132.offer('SystemPulse-GPU-porownanie',comparison,false);return;}const url=URL.createObjectURL(new Blob([JSON.stringify(comparison,null,2)],{type:'application/json'}));const a=document.createElement('a');a.href=url;a.download='SystemPulse-GPU-porownanie.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);};
refreshBaseline();
function shader(gl,type,src){const s=gl.createShader(type);if(!s)throw Error('Brak zasobów shader.');gl.shaderSource(s,src);gl.compileShader(s);if(!gl.getShaderParameter(s,gl.COMPILE_STATUS)){const message=gl.getShaderInfoLog(s);gl.deleteShader(s);throw Error('Błąd shader: '+message);}return s;}
function cancel(){if(active)active.cancelled=true;}
button.onclick=()=>{if(!d.open)d.showModal();};find('[data-close]').onclick=()=>{cancel();d.close();};d.addEventListener('cancel',cancel);d.addEventListener('close',cancel);stop.onclick=cancel;
const yieldUi=()=>new Promise(resolve=>setTimeout(resolve,0));
function checkRun(run){if(run.cancelled||!d.open||document.hidden)throw Error('Test przerwany.');if(performance.now()>run.deadline)throw Error('Przekroczono limit czasu serii.');}
async function measureScene(run,scene,width,height,previewOnly,progress,enduranceSeconds=null){
 let gl,program,vertex,fragment,vao,snapshot=null,guard=null;const old=find('canvas'),canvas=old.cloneNode(false);old.replaceWith(canvas);canvas.width=width;canvas.height=height;
try{progress('Inicjalizacja WebGL 2…');await yieldUi();checkRun(run);gl=canvas.getContext('webgl2',{alpha:false,antialias:false,powerPreference:'high-performance',failIfMajorPerformanceCaveat:false});if(!gl)throw Error('WebGL 2 niedostępny. Brak wyniku.');if(gl.drawingBufferWidth!==width||gl.drawingBufferHeight!==height)throw Error('Sterownik nie udostępnił wybranej rozdzielczości.');const debug=gl.getExtension('WEBGL_debug_renderer_info'),renderer=debug?gl.getParameter(debug.UNMASKED_RENDERER_WEBGL):null;const software=renderer===null?null:/swiftshader|llvmpipe|softpipe|software|basic render|warp/i.test(renderer);vertex=shader(gl,gl.VERTEX_SHADER,vs);fragment=shader(gl,gl.FRAGMENT_SHADER,sourceFor(scene));program=gl.createProgram();gl.attachShader(program,vertex);gl.attachShader(program,fragment);gl.linkProgram(program);if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error('Nie można połączyć shaderów.');vao=gl.createVertexArray();gl.bindVertexArray(vao);gl.useProgram(program);gl.viewport(0,0,width,height);gl.uniform2f(gl.getUniformLocation(program,'size'),width,height);const phase=gl.getUniformLocation(program,'phase');if(scenes[scene]>0&&scenes[scene]<5)gl.uniform1i(gl.getUniformLocation(program,'scene'),scenes[scene]);const deadline=performance.now()+(enduranceSeconds?enduranceSeconds*1000+15000:45000);
function check(){checkRun(run);if(guard){guard.poll();guard.check();}if(gl.isContextLost())throw Error('Utracono kontekst WebGL.');if(performance.now()>deadline)throw Error('Przekroczono limit czasu testu.');}
async function draw(i){await yieldUi();check();const t=performance.now();gl.uniform1f(phase,i*.15);gl.drawArrays(gl.TRIANGLES,0,3);gl.finish();const ms=Math.max(performance.now()-t,.001);check();if(gl.getError()!==gl.NO_ERROR)throw Error('Błąd renderowania WebGL.');return ms;}
function retainFrame(){try{const still=canvas.cloneNode(false);still.width=640;still.height=360;const ctx=still.getContext('2d');if(ctx){ctx.drawImage(canvas,0,0,640,360);snapshot=still;}}catch(e){/* Podglad nie jest pomiarem. */}}
if(previewOnly){await draw(5);retainFrame();progress('Podgląd sceny – bez pomiaru wydajności.');return null;}
if(enduranceSeconds){
 let limit=90;
 try{const c=JSON.parse(root.localStorage.getItem('sp.thermal.alerts066')||'{}').cfg?.gpu;if(Number.isFinite(c)&&c>=30&&c<=120)limit=Math.min(90,c);}catch{}
 guard=thermalMonitor(typeof root.spReadSensors089==='function'?()=>root.spReadSensors089():null,()=>performance.now(),limit);
 guard.poll();
 progress('Rozgrzewka – 3 klatki');for(let i=0;i<3;i++)await draw(i);
 const data=await collectEndurance(enduranceSeconds,width,height,draw,()=>performance.now(),check,(elapsed,n)=>progress(`Obciążenie: ${elapsed.toFixed(1)} / ${enduranceSeconds} s · ${n} klatek`));
 const thermal=guard.report();if(data.measuredFrames)retainFrame();
 return {schema:'systempulse-gpu-endurance-v1',version:'5.0.170',workload:'webgl2-endurance-v1-'+workloadFor(scene),scene,width,height,renderer,softwareRendering:software,timestamp:new Date().toISOString(),requestedSeconds:enduranceSeconds,frameLimit:enduranceFrameLimit,thermal,...data};
}
progress('Rozgrzewka – 3 klatki');for(let i=0;i<3;i++)await draw(i);const samples=[];for(let r=0;r<rounds;r++){const times=[];for(let i=0;i<frames;i++){progress(`Seria ${r+1}/${rounds} · klatka ${i+1}/${frames}`);times.push(await draw(i));}samples.push(times);}check();retainFrame();const stats=summarize(samples,width,height);return {version:'5.0.170',workload:workloadFor(scene),scene,timestamp:new Date().toISOString(),width,height,renderer,softwareRendering:software,samplesMs:samples,...stats};}finally{guard?.close();try{if(gl){try{if(vao)gl.deleteVertexArray(vao);if(program)gl.deleteProgram(program);if(vertex)gl.deleteShader(vertex);if(fragment)gl.deleteShader(fragment);}finally{gl.getExtension('WEBGL_lose_context')?.loseContext();}}}finally{if(snapshot)canvas.replaceWith(snapshot);else{canvas.width=320;canvas.height=180;}}}
}
async function measurePixels(run,progress){
 const old=find('canvas'),canvas=old.cloneNode(false);old.replaceWith(canvas);canvas.width=512;canvas.height=512;
 let gl,vertex,fragment,program,vao,texture,fbo;
 try{
  await yieldUi();checkRun(run);gl=canvas.getContext('webgl2',{alpha:false,antialias:false,powerPreference:'high-performance'});
  if(!gl)throw Error('WebGL 2 niedostępny.');
  const debug=gl.getExtension('WEBGL_debug_renderer_info'),renderer=debug?gl.getParameter(debug.UNMASKED_RENDERER_WEBGL):null;
  const softwareRendering=renderer===null?null:/swiftshader|llvmpipe|softpipe|software|basic render|warp/i.test(renderer);
  vertex=shader(gl,gl.VERTEX_SHADER,vs);fragment=shader(gl,gl.FRAGMENT_SHADER,pixelShader);
  program=gl.createProgram();if(!program)throw Error('Brak programu GPU.');
  gl.attachShader(program,vertex);gl.attachShader(program,fragment);gl.linkProgram(program);
  if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error('Nie można połączyć shaderów.');
  vao=gl.createVertexArray();texture=gl.createTexture();fbo=gl.createFramebuffer();
  if(!vao||!texture||!fbo)throw Error('Brak zasobów GPU.');
  gl.bindVertexArray(vao);gl.useProgram(program);
  gl.bindTexture(gl.TEXTURE_2D,texture);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.NEAREST);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.NEAREST);
  gl.bindFramebuffer(gl.FRAMEBUFFER,fbo);gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,texture,0);
  for(const flag of [gl.DITHER,gl.BLEND,gl.DEPTH_TEST,gl.SCISSOR_TEST])gl.disable(flag);
  const seedLocation=gl.getUniformLocation(program,'seed');
  if(seedLocation===null)throw Error('Brak parametru wzoru.');
  function check(){checkRun(run);if(gl.isContextLost())throw Error('Utracono kontekst WebGL.');}
  const data=await runPixelCheck(async(size,seed)=>{
   await yieldUi();check();
   gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA8,size,size,0,gl.RGBA,gl.UNSIGNED_BYTE,null);
   if(gl.checkFramebufferStatus(gl.FRAMEBUFFER)!==gl.FRAMEBUFFER_COMPLETE)throw Error('Niekompletny bufor RGBA8.');
   gl.viewport(0,0,size,size);gl.uniform1ui(seedLocation,seed);gl.drawArrays(gl.TRIANGLES,0,3);
   const bytes=new Uint8Array(size*size*4);
   gl.readPixels(0,0,size,size,gl.RGBA,gl.UNSIGNED_BYTE,bytes);
   check();if(gl.getError()!==gl.NO_ERROR)throw Error('Błąd renderowania lub odczytu pikseli.');
   return bytes;
  },check,progress);
  return {schema:'systempulse-gpu-pixel-v1',version:'5.0.170',workload:'webgl2-pixel-rgba8-v1',timestamp:new Date().toISOString(),renderer,softwareRendering,requestedPatterns:pixelSizes.length*pixelSeeds.length,...data};
 }finally{
  try{if(gl){try{if(fbo)gl.deleteFramebuffer(fbo);if(texture)gl.deleteTexture(texture);if(vao)gl.deleteVertexArray(vao);if(program)gl.deleteProgram(program);if(vertex)gl.deleteShader(vertex);if(fragment)gl.deleteShader(fragment);}finally{gl.getExtension('WEBGL_lose_context')?.loseContext();}}}finally{canvas.width=320;canvas.height=180;}
 }
}
async function measureCapabilities(run){
 const old=find('canvas'),canvas=old.cloneNode(false);old.replaceWith(canvas);canvas.width=4;canvas.height=4;let gl;
 try{
  await yieldUi();checkRun(run);gl=canvas.getContext('webgl2',{alpha:false,antialias:false,powerPreference:'high-performance'});
  if(!gl)throw Error('WebGL 2 niedostępny. Brak wyniku możliwości.');
  const info=inspectCapabilities(gl);checkRun(run);
  const framebufferFormats=testFramebufferFormats(gl,info.extensions);checkRun(run);
  if(gl.isContextLost())throw Error('Utracono kontekst WebGL.');
  return {schema:'systempulse-gpu-capabilities-v1',appVersion:'5.0.170',workload:'webgl2-capabilities-v1',timestamp:new Date().toISOString(),...info,complete:info.complete&&framebufferFormats.every(r=>r.state!=='error'),framebufferFormats};
 }finally{try{gl?.getExtension('WEBGL_lose_context')?.loseContext();}finally{canvas.width=320;canvas.height=180;}}
}
async function measureTextures(run,progress){
 const old=find('canvas'),canvas=old.cloneNode(false);old.replaceWith(canvas);canvas.width=512;canvas.height=512;
 let gl,vertex,fragment,program,vao,fbo;const textures=[];
 try{
  await yieldUi();checkRun(run);gl=canvas.getContext('webgl2',{alpha:false,antialias:false,powerPreference:'high-performance'});
  if(!gl)throw Error('WebGL 2 niedostępny.');
  const debug=gl.getExtension('WEBGL_debug_renderer_info'),renderer=debug?gl.getParameter(debug.UNMASKED_RENDERER_WEBGL):null;
  const softwareRendering=renderer===null?null:/swiftshader|llvmpipe|softpipe|software|basic render|warp/i.test(renderer);
  vertex=shader(gl,gl.VERTEX_SHADER,vs);fragment=shader(gl,gl.FRAGMENT_SHADER,textureShader);
  program=gl.createProgram();if(!program)throw Error('Brak programu GPU.');
  gl.attachShader(program,vertex);gl.attachShader(program,fragment);gl.linkProgram(program);
  if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error('Nie można połączyć shaderów.');
  vao=gl.createVertexArray();fbo=gl.createFramebuffer();
  if(!vao||!fbo)throw Error('Brak zasobów GPU.');
  gl.bindVertexArray(vao);gl.useProgram(program);gl.activeTexture(gl.TEXTURE0);
  for(let i=0;i<3;i++){const t=gl.createTexture();if(!t)throw Error('Brak tekstury GPU.');textures.push(t);gl.bindTexture(gl.TEXTURE_2D,t);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.NEAREST);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.NEAREST);}
  const [source,copy,target]=textures,srcLoc=gl.getUniformLocation(program,'sourceTex'),mirrorLoc=gl.getUniformLocation(program,'mirrored');
  if(srcLoc===null||mirrorLoc===null)throw Error('Brak parametrów shadera.');
  gl.uniform1i(srcLoc,0);gl.pixelStorei(gl.UNPACK_ALIGNMENT,1);gl.pixelStorei(gl.PACK_ALIGNMENT,1);
  for(const flag of [gl.DITHER,gl.BLEND,gl.DEPTH_TEST,gl.SCISSOR_TEST])gl.disable(flag);
  gl.bindFramebuffer(gl.FRAMEBUFFER,fbo);gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,target,0);
  function check(){checkRun(run);if(gl.isContextLost())throw Error('Utracono kontekst WebGL.');if(gl.getError()!==gl.NO_ERROR)throw Error('Błąd API tekstur lub odczytu.');}
  const data=await runTextureCheck(async(size,input)=>{
   await yieldUi();check();
   for(const [t,bytes] of [[source,input],[copy,null],[target,null]]){gl.bindTexture(gl.TEXTURE_2D,t);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA8,size,size,0,gl.RGBA,gl.UNSIGNED_BYTE,bytes);}
   if(gl.checkFramebufferStatus(gl.FRAMEBUFFER)!==gl.FRAMEBUFFER_COMPLETE)throw Error('Niekompletny bufor RGBA8.');
   gl.viewport(0,0,size,size);
   function draw(t,mirror){gl.bindTexture(gl.TEXTURE_2D,t);gl.uniform1i(mirrorLoc,mirror);gl.drawArrays(gl.TRIANGLES,0,3);const b=new Uint8Array(size*size*4);gl.readPixels(0,0,size,size,gl.RGBA,gl.UNSIGNED_BYTE,b);check();return b;}
   const sampled=draw(source,0);
   gl.bindTexture(gl.TEXTURE_2D,copy);gl.copyTexSubImage2D(gl.TEXTURE_2D,0,0,0,0,0,size,size);check();
   const copied=draw(copy,1);return {sampled,copied};
  },check,progress);
  return {schema:'systempulse-gpu-texture-v1',version:'5.0.170',workload:'webgl2-texture-rgba8-v1',timestamp:new Date().toISOString(),renderer,softwareRendering,requestedStages:8,...data};
 }finally{try{if(gl){try{if(fbo)gl.deleteFramebuffer(fbo);for(const t of textures)gl.deleteTexture(t);if(vao)gl.deleteVertexArray(vao);if(program)gl.deleteProgram(program);if(vertex)gl.deleteShader(vertex);if(fragment)gl.deleteShader(fragment);}finally{gl.getExtension('WEBGL_lose_context')?.loseContext();}}}finally{canvas.width=320;canvas.height=180;}}
}
function modeText(data){return data.softwareRendering===true?'Renderowanie programowe – nie oceniaj fizycznej karty.':data.softwareRendering===null?'Typ renderera nieudostępniony – akceleracja sprzętowa niepotwierdzona.':'Renderer: '+data.renderer+' (identyfikacja sterownika, bez niezależnej weryfikacji sprzętu).';}
async function runScene(previewOnly,ids=null,repeatMode=false,scaleMode=false,enduranceMode=false,pixelMode=false,capsMode=false,textureMode=false){
 if(active)return;
 const seconds=Number(duration.value)||15;
 if(enduranceMode&&!enduranceTimes.includes(seconds))return;
 const run={cancelled:false,deadline:performance.now()+(textureMode?60000:capsMode?15000:pixelMode?60000:enduranceMode?seconds*1000+60000:scaleMode?240000:repeatMode?180000:ids?300000:60000)};
 active=run;result=null;exp.disabled=true;stop.disabled=false;refreshBaseline();clearChart();
 const sceneSelect=find('[data-scene]'),controls=[start,preview,quick,suite,repeat,scale,endurance,duration,pixel,caps,texture,select,sceneSelect];
 for(const c of controls)c.disabled=true;
 out.textContent='';
 const [width,height]=previewOnly?[640,360]:(presets[select.value]||presets[720]);
 try{
  if(previewOnly){await measureScene(run,sceneSelect.value,width,height,true,msg=>status.textContent=msg);return;}
  if(textureMode){
   const data=await measureTextures(run,(size,seed,index)=>status.textContent=`Tekstury ${index}/4 – ${size}×${size}, wzór ${seed}`);
   if(data.results.length){
    result=data;out.textContent=modeText(data)+'\nSprawdzono: '+data.checkedPixels+' pikseli; niezgodne: '+data.mismatchPixels+'\n'+data.results.map(r=>r.name+': '+r.mismatchPixels+' / '+r.checkedPixels+' niezgodnych').join('\n')+'\nOgraniczony test transferu tekstur RGBA8, nie pełne sprawdzenie VRAM.';
    exp.disabled=false;window.spReports132?.remember('GPU-tekstury',result,true);
   }else out.textContent='Brak ukończonego wzoru.';
   status.textContent=data.complete?(data.mismatchPixels?'Wykryto rozbieżności tekstur.':'Wszystkie etapy zgodne.'):'Kontrola nieukończona: '+data.results.length+'/8. '+(data.failure||'Przerwano.');
   return;
  }
  if(capsMode){
   status.textContent='Odczyt możliwości WebGL 2…';
   const data=await measureCapabilities(run);result=data;
   const lines=[modeText(data),'API: '+(data.version||'brak danych'),'GLSL: '+(data.shadingLanguageVersion||'brak danych'),'Rozszerzenia: '+(data.extensions?.length??'brak danych')];
   for(const g of data.limitGroups){lines.push('\n'+g.name+':');for(const r of g.rows)lines.push(r.name+': '+(r.value===null?'N/D':Array.isArray(r.value)?r.value.join(' × '):r.value));}
   lines.push('\nBufory 4×4: '+data.framebufferFormats.map(r=>r.name+' '+({'complete':'kompletny','incomplete':'niekompletny','extension-not-available':'brak rozszerzenia','error':'błąd','not-tested':'nie sprawdzono'}[r.state]||r.state)).join(' | '));
   lines.push('\nLimity zgłoszone przez renderer, nie fizyczny rozmiar VRAM. Pełność bufora nie potwierdza wszystkich operacji renderowania.');
   out.textContent=lines.join('\n');status.textContent=data.complete?'Odczyt możliwości ukończony.':'Odczyt częściowy – szczegóły w raporcie.';
   exp.disabled=false;window.spReports132?.remember('GPU-mozliwosci',result,true);return;
  }
  if(pixelMode){
   const data=await measurePixels(run,(size,seed,index)=>status.textContent=`Kontrola pikseli ${index}/6 – ${size}×${size}, wzór ${seed}`);
   if(data.results.length){
    result=data;
    out.textContent=modeText(data)+'\nSprawdzono piksele RGBA8: '+data.checkedPixels+'; niezgodne: '+data.mismatchPixels+'\n'+data.results.map(r=>r.name+': '+r.mismatchPixels+' / '+r.checkedPixels+' niezgodnych').join('\n')+'\nTo ograniczony test renderowania i odczytu, nie pełne sprawdzenie VRAM ani gwarancja sprawności karty.';
    exp.disabled=false;window.spReports132?.remember('GPU-piksele',result,true);
   }else out.textContent='Brak ukończonego wzoru.';
   status.textContent=data.complete?(data.mismatchPixels?'Wykryto rozbieżności pikseli.':'Wszystkie wzory zgodne.'):`Kontrola nieukończona: ${data.results.length}/6. ${data.failure||'Przerwano.'}`;
   return;
  }
  if(enduranceMode){
   const data=await measureScene(run,sceneSelect.value,width,height,false,msg=>status.textContent=msg,seconds);
   if(data.measuredFrames){
    result=data;const t=data.thermal,m=data.aggregate;
    out.textContent=`${modeText(data)}\nZmierzono ${data.measuredFrames} klatek w ${(data.elapsedMs/1000).toFixed(1)} s.\nŚredni czas: ${m.meanMs.toFixed(2)} ms | P95: ${m.p95Ms.toFixed(2)} ms | maksimum: ${m.maxMs.toFixed(2)} ms\nPrzepustowość renderowania: ${m.throughputFps.toFixed(2)} kl./s\nTemperatura GPU: ${t.peakReportedGpuC===null?'brak odczytu':t.peakReportedGpuC.toFixed(1)+' °C (maksimum zgłoszonych czujników)'}; próg ostrzegawczy ${t.thermalAlertThresholdC} °C, odczyty: ${t.gpuTemperatureSnapshots}.\nNie jest to gwarancja sprawności ani automatyczna ochrona termiczna.`;
    exp.disabled=false;window.spReports132?.remember('GPU-obciazenie',result,true);
   }else out.textContent='Brak ukończonych klatek.';
   status.textContent=data.complete?'Test obciążenia ukończony.':data.reason==='frame-cap'?'Osiągnięto limit klatek przed upływem czasu.':`Test nieukończony: ${data.failure||'Przerwano.'}`;
   return;
  }
  if(scaleMode){
   const lines=[],scene=sceneSelect.value;
   const series=await runScale(scene,(id,w,h,index,total)=>measureScene(run,id,w,h,false,msg=>status.textContent=`Rozdzielczość ${index+1}/${total} – ${w}×${h}: ${msg}`),()=>checkRun(run),data=>{
    const change=data.fpsChangeVs720pPercent===null?'':` | FPS vs 720p: ${data.fpsChangeVs720pPercent>=0?'+':''}${data.fpsChangeVs720pPercent.toFixed(1)}%`;
    lines.push(`${data.name} (${data.width}×${data.height}): ${data.throughputFps.toFixed(2)} kl./s | P95 ${data.p95Ms.toFixed(2)} ms | ${data.megapixelsPerSecond.toFixed(2)} Mpix/s${change}`);
    out.textContent=modeText(data)+'\n'+lines.join('\n');
   });
   const first=series.results[0];
   if(first){
    result={schema:'systempulse-gpu-scale-v1',version:'5.0.170',workload:'webgl2-scale-v1-'+workloadFor(scene),scene,renderer:first.renderer,softwareRendering:first.softwareRendering,timestamp:new Date().toISOString(),requestedLevels:[...scaleLevels],completedLevels:series.results.length,complete:series.complete,failure:series.failure,results:series.results};
    out.textContent+='\nKażda rozdzielczość ma odrębny pomiar 36 klatek; brak wspólnego wyniku FPS.';
    exp.disabled=false;window.spReports132?.remember('GPU-rozdzielczosci',result,true);
   }else out.textContent='Brak ukończonych rozdzielczości.';
   status.textContent=series.complete?'Test HD → 4K ukończony: 4/4.':`Test rozdzielczości nieukończony: ${series.results.length}/4. ${series.failure||'Przerwano.'}`;
   return;
  }
  if(repeatMode){
   const lines=[];
   const scene=sceneSelect.value;
   const series=await runRepeat(scene,(id,index,total)=>measureScene(run,id,width,height,false,msg=>status.textContent=`Powtórzenie ${index+1}/${total}: ${msg}`),()=>checkRun(run),data=>{
    lines.push(`Powtórzenie ${data.cycle}: ${data.throughputFps.toFixed(2)} kl./s | P95 ${data.p95Ms.toFixed(2)} ms | wolne klatki ${data.slowFrameCount}/${data.sampleCount}`);
    out.textContent=modeText(data)+'\n'+lines.join('\n');
   });
   const first=series.results[0];
   if(first){
    result={schema:'systempulse-gpu-repeat-v1',version:'5.0.170',workload:'webgl2-repeat-v1-'+workloadFor(scene),scene,width,height,renderer:first.renderer,softwareRendering:first.softwareRendering,timestamp:new Date().toISOString(),requestedCycles:repeatCycles,complete:series.complete,failure:series.failure,repeatSummary:series.repeatSummary,results:series.results};
    const m=series.repeatSummary;
    if(m.comparable)out.textContent+='\nZmiana pierwsze → ostatnie ukończone powtórzenie: '+m.firstToLastFpsChangePercent.toFixed(2)+'%; rozrzut cykli: '+m.cycleSpreadPercent.toFixed(2)+'%.';
    else out.textContent+='\nZa mało porównywalnych cykli lub nieznany renderer.';
    out.textContent+='\nTo powtarzalność krótkich prób, nie ciągły test termiczny ani potwierdzenie sprawności GPU.';
    exp.disabled=false;window.spReports132?.remember('GPU-powtarzalnosc',result,true);
   }else out.textContent='Brak ukończonych powtórzeń.';
   status.textContent=series.complete?'Powtarzalność ukończona: 3/3.':`Powtarzalność nieukończona: ${series.results.length}/3. ${series.failure||'Przerwano.'}`;
   return;
  }
  if(!ids){
   const data=await measureScene(run,sceneSelect.value,width,height,false,msg=>status.textContent=msg);checkRun(run);result=data;
   out.textContent=`${modeText(data)}\nMediana czasu klatki: ${data.medianMs.toFixed(2)} ms\nP95: ${data.p95Ms.toFixed(2)} ms\nPrzepustowość renderowania: ${data.throughputFps.toFixed(2)} kl./s\nPiksele: ${data.megapixelsPerSecond.toFixed(2)} Mpix/s\nRozrzut prób: ${data.spread.toFixed(1)}%\nNajkrótsza / najdłuższa klatka: ${data.minMs.toFixed(2)} / ${data.maxMs.toFixed(2)} ms\nZmienność czasu klatki (CV): ${data.frameTimeCvPercent.toFixed(1)}%\nKlatki ponad 2× medianę: ${data.slowFrameCount}/${data.sampleCount}`;
   status.textContent='Test ukończony. Zmienność klatek nie jest diagnozą uszkodzenia. Porównuj tę samą scenę, rozdzielczość i renderer.';
   exp.disabled=false;window.spReports132?.remember('GPU-benchmark',result,true);return;
  }
  const lines=[];
  const series=await runSequence(ids,(id,index,total)=>measureScene(run,id,width,height,false,msg=>status.textContent=`Scena ${index+1}/${total} – ${sceneLabels[id]}: ${msg}`),()=>checkRun(run),(data)=>{
   lines.push(`${sceneLabels[data.scene]}: ${data.throughputFps.toFixed(2)} kl./s | P95 ${data.p95Ms.toFixed(2)} ms | rozrzut ${data.spread.toFixed(1)}% | wolne klatki ${data.slowFrameCount}/${data.sampleCount}`);
   out.textContent=modeText(data)+'\n'+lines.join('\n');
  });
  const first=series.results[0];
  if(first){
   result={schema:'systempulse-gpu-suite-v1',version:'5.0.170',workload:'webgl2-suite-v1-'+ids.join('-'),timestamp:new Date().toISOString(),width,height,renderer:first.renderer,softwareRendering:first.softwareRendering,requestedScenes:[...ids],completedScenes:series.results.length,complete:series.complete,failure:series.failure,results:series.results.map(data=>({...data,id:data.scene,name:sceneLabels[data.scene]}))};
   exp.disabled=false;window.spReports132?.remember('GPU-seria',result,true);
  }
  status.textContent=series.complete?`Seria ukończona: ${ids.length}/${ids.length}. Bez wspólnego wyniku FPS.`:`Seria nieukończona: ${series.results.length}/${ids.length}. ${series.failure||'Przerwano.'}`;
  if(!first)out.textContent='Brak pełnego wyniku sceny.';
 }catch(e){status.textContent=e.message;out.textContent='Brak pełnego wyniku.';}
 finally{active=null;stop.disabled=true;for(const c of controls)c.disabled=false;refreshBaseline();try{setChart(result);}catch{clearChart();}}
}
start.onclick=()=>runScene(false);preview.onclick=()=>runScene(true);
quick.onclick=()=>runScene(false,quickScenes);suite.onclick=()=>runScene(false,suiteScenes);repeat.onclick=()=>runScene(false,null,true);scale.onclick=()=>runScene(false,null,false,true);endurance.onclick=()=>runScene(false,null,false,false,true);pixel.onclick=()=>runScene(false,null,false,false,false,true);caps.onclick=()=>runScene(false,null,false,false,false,false,true);texture.onclick=()=>runScene(false,null,false,false,false,false,false,true);
exp.onclick=()=>{if(!result)return;if(window.spReports132){window.spReports132.offer(result.schema==='systempulse-gpu-texture-v1'?'SystemPulse-GPU-tekstury':result.schema==='systempulse-gpu-capabilities-v1'?'SystemPulse-GPU-mozliwosci':result.schema==='systempulse-gpu-pixel-v1'?'SystemPulse-GPU-piksele':result.schema==='systempulse-gpu-endurance-v1'?'SystemPulse-GPU-obciazenie':result.schema==='systempulse-gpu-scale-v1'?'SystemPulse-GPU-rozdzielczosci':result.schema==='systempulse-gpu-repeat-v1'?'SystemPulse-GPU-powtarzalnosc':result.schema==='systempulse-gpu-suite-v1'?'SystemPulse-GPU-seria':'SystemPulse-GPU-benchmark',result,false);return;}const url=URL.createObjectURL(new Blob([JSON.stringify(result,null,2)],{type:'application/json'}));const a=document.createElement('a');a.href=url;a.download=result.schema==='systempulse-gpu-texture-v1'?'SystemPulse-GPU-tekstury.json':result.schema==='systempulse-gpu-capabilities-v1'?'SystemPulse-GPU-mozliwosci.json':result.schema==='systempulse-gpu-pixel-v1'?'SystemPulse-GPU-piksele.json':result.schema==='systempulse-gpu-endurance-v1'?'SystemPulse-GPU-obciazenie.json':result.schema==='systempulse-gpu-scale-v1'?'SystemPulse-GPU-rozdzielczosci.json':result.schema==='systempulse-gpu-repeat-v1'?'SystemPulse-GPU-powtarzalnosc.json':result.schema==='systempulse-gpu-suite-v1'?'SystemPulse-GPU-seria.json':'SystemPulse-GPU-benchmark.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);};
})(typeof window==='undefined'?null:window);
