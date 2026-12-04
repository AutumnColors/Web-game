/* Sound of Repetition · the band.
   The lab's original sound (one sine per slide, even left, odd right) stays as the Drone layer, untouched.
   On top, the repo's own instruments (shared/studio/synth.js, the NoteGrid engine) play the same slice in time:
     Melody  walks the slides 1 → N, one note per step: the critical orbit heard as a tune.
     Bass    plays the two family centres, even on one beat, odd on the next: two notes while the families
             are apart, one note once they mix (after K0).
     Rhythm  kick when the orbit comes back to its starting band (or exact cycle), snare half-way round, hat every step.
             The melody can be chaotic while the beat stays periodic: the bands repeat even when the points do not.
   The instruments load on demand. If they fail, the drone still plays. Global: RepetitionSound. */
(function(global){
'use strict';
const HERE=(document.currentScript&&document.currentScript.src)||location.href;
const KEY='repetition.band.v1';
const LAYERS=['drone','melody','bass','rhythm'];
const INST={melody:['piano','pluck','bell','gamelan','cleanguitar','flute','violin'],bass:['bass','synthbass','organ','pad']};
const DEFAULTS={drone:{on:true,vol:1},melody:{on:true,inst:'piano',vol:1},bass:{on:true,inst:'bass',vol:1},rhythm:{on:true,vol:1},bpm:96,pitch:'scale'};
const PENTA=[0,3,5,7,10]; // A minor pentatonic
const TRIM={melody:1,bass:.35,rhythm:1}; // measured: at level 1 the layers sit near the drone's loudness
const clone=o=>JSON.parse(JSON.stringify(o));
let cfg=clone(DEFAULTS);
try{const s=JSON.parse(localStorage.getItem(KEY)||'null');if(s)for(const k in DEFAULTS)if(s[k]!=null)cfg[k]=typeof DEFAULTS[k]==='object'?Object.assign({},DEFAULTS[k],s[k]):s[k];}catch(e){}
function save(){try{localStorage.setItem(KEY,JSON.stringify(cfg));}catch(e){}}

let loading=null;
function loadSynth(){
  if(global.NoteGridSynth)return Promise.resolve(true);
  return loading||(loading=new Promise(ok=>{const s=document.createElement('script');s.src=new URL('../../shared/studio/synth.js',HERE).href;
    s.onload=()=>ok(typeof global.NoteGridSynth==='function');s.onerror=()=>{loading=null;ok(false);};document.head.append(s);}));
}
// x in [0,1] → MIDI. Free is the drone's own mapping, 110·4^x Hz (A2 … A4). Scale snaps to the nearest pentatonic note.
function midiOf(x,mode){
  const m=45+24*x;if(mode!=='scale')return m;
  let best=Math.round(m),d=Infinity;
  for(let k=Math.floor(m)-3;k<=Math.ceil(m)+3;k++)if(PENTA.includes(((k-45)%12+12)%12)&&Math.abs(k-m)<d){d=Math.abs(k-m);best=k;}
  return best;
}
// Smallest exact cycle in the second half of the walked sequence; otherwise the band period; otherwise none.
function period(vals,bands,family){
  const L=vals.length,h=Math.floor(L/2),tol=2e-3;
  for(let p=1;p<=h-2;p++){let ok=true,n=0;for(let j=h;j+p<L;j++){n++;if(Math.abs(vals[j]-vals[j+p])>tol){ok=false;break;}}if(ok&&n>=2)return {p,kind:'cycle'};}
  if(bands&&bands>1){const p=family?bands/2:bands;if(p>1)return {p,kind:'bands'};}
  return null;
}
const ev=(inst,vel,drum)=>({vel,drum:drum||0,step:0,track:{inst,vol:1,legato:false,duck:0,kit:'',name:inst}});

/* start({N, read, onStep, onStatus})
   read() → {xs, vis, bands, family} with xs[s], vis[s] for slides s = 1..N (index 0 unused); null to rest.
   Returns {drone(fn), stop(), heard, status}. drone(fn) sets each sine: fn(s) → x, or null to silence that slide. */
function start({N,read,onStep,onStatus}){
  const A=global.AudioContext||global.webkitAudioContext,c=new A({latencyHint:'interactive'});
  const out=c.createGain();out.gain.value=0;out.gain.setTargetAtTime(1,c.currentTime,.15);out.connect(c.destination);
  // Drone: exactly the lab's original sound.
  const droneBus=c.createGain();droneBus.gain.value=cfg.drone.on?.22*cfg.drone.vol:0;droneBus.connect(out);
  const voices=[];for(let s=1;s<=N;s++){const o=c.createOscillator(),g=c.createGain(),p=c.createStereoPanner();o.type='sine';o.frequency.value=220;
    g.gain.value=1/Math.sqrt(N)/2.2;p.pan.value=s%2?.85:-.85;o.connect(g).connect(p).connect(droneBus);o.start();voices.push({o,g,on:true});}
  const api={heard:null,status:'',alive:true,ctx:c};
  const say=t=>{api.status=t;onStatus&&onStatus(t);};
  let synth=null,bus={},timer=0,k=0,next=0;
  api.drone=fn=>{const t=c.currentTime;voices.forEach((v,j)=>{const x=fn(j+1),on=x!=null;
    if(on)v.o.frequency.setTargetAtTime(110*4**x,t,.03);if(on!==v.on){v.on=on;v.g.gain.setTargetAtTime(on?1/Math.sqrt(N)/2.2:0,t,.05);}});};
  api.apply=()=>{const t=c.currentTime;droneBus.gain.setTargetAtTime(cfg.drone.on?.22*cfg.drone.vol:0,t,.05);
    if(!synth)return;for(const L of ['melody','bass','rhythm'])bus[L].forEach(g=>g.gain.setTargetAtTime(cfg[L].on?cfg[L].vol*TRIM[L]:0,t,.05));};
  function tick(t,dt){
    const S=read();if(!S){api.heard=null;return;}
    const list=[];for(let s=1;s<=N;s++)if(S.vis[s])list.push(s);if(!list.length)return;
    const j=k%list.length,m=list[j],x=S.xs[m],vals=list.map(s=>S.xs[s]),per=period(vals,S.bands,S.family);api.heard=per;
    if(cfg.melody.on)synth.play(ev(cfg.melody.inst,.75),t,dt*1.5,midiOf(x,cfg.pitch)+12,m%2?bus.melody[1]:bus.melody[0]);
    if(cfg.bass.on&&k%2===0){
      // beat by beat: even family centre, then odd family centre
      const odd=(k/2)%2===1;let sum=0,n=0;for(const s of list)if(s%2===(odd?1:0)){sum+=S.xs[s];n++;}
      if(n)synth.play(ev(cfg.bass.inst,.8),t,dt*1.9,midiOf(sum/n,cfg.pitch)-12,bus.bass[0]);
    }
    if(cfg.rhythm.on){
      let kick=false,snare=false;
      if(per){const q=j%per.p;kick=q===0;snare=per.p>1&&per.p%2===0&&q===per.p/2;}
      else kick=j===0||Math.abs(x-vals[0])<.02; // no repetition: only near-returns to the start
      if(kick)synth.play(ev('drums',.9,0),t,dt,0,bus.rhythm[0]);
      if(snare)synth.play(ev('drums',.6,1),t,dt,0,bus.rhythm[0]);
      synth.play(ev('drums',k%2?.55:.8,2),t,dt,0,bus.rhythm[0]);
    }
    if(onStep){const wait=Math.max(0,(t-c.currentTime)*1000);setTimeout(()=>{if(api.alive)onStep(m,per);},wait);}
  }
  function pump(){
    if(!api.alive)return;const dt=60/cfg.bpm/2;
    if(next<c.currentTime-.1)next=c.currentTime+.05; // tab was asleep: don't burst
    while(next<c.currentTime+.15){try{tick(next,dt);}catch(e){}next+=dt;k++;}
  }
  loadSynth().then(ok=>{
    if(!api.alive)return;
    if(!ok){say('Instruments could not load · drone only');return;}
    try{synth=global.NoteGridSynth(c);const master=synth.chain(out);
      const g=pan=>{const n=c.createGain(),p=c.createStereoPanner();p.pan.value=pan;n.connect(p).connect(master);return n;};
      bus={melody:[g(-.55),g(.55)],bass:[g(0)],rhythm:[g(0)]};api.apply();
      next=c.currentTime+.08;pump();timer=setInterval(pump,25);say('');
    }catch(e){synth=null;say('Instruments could not start · drone only');}
  });
  api.stop=()=>{if(!api.alive)return;api.alive=false;clearInterval(timer);out.gain.setTargetAtTime(0,c.currentTime,.08);setTimeout(()=>c.close(),500);};
  return api;
}

/* The mixer: one row per layer — on/off, sound, level, what it plays — plus tempo and pitch. */
const ABOUT={
  drone:'Every slide at once, gliding · the original sound',
  melody:'Walks slides 1 → N in time, one note per step',
  bass:'Even centre, then odd centre · one note after K0',
  rhythm:'Kick when the orbit returns to its band · snare half-way · hat every step'};
function mixer(el,{onChange}={}){
  const opt=(list,v)=>list.map(i=>'<option'+(i===v?' selected':'')+'>'+i+'</option>').join('');
  const row=L=>'<div class="mx-row" data-l="'+L+'"><label class="mx-on"><input type="checkbox" data-k="on"'+(cfg[L].on?' checked':'')+'> '+L[0].toUpperCase()+L.slice(1)+'</label>'+
    (INST[L]?'<select data-k="inst" aria-label="'+L+' sound">'+opt(INST[L],cfg[L].inst)+'</select>':'<span class="mx-fixed">'+(L==='drone'?'sine':'drums')+'</span>')+
    '<input type="range" data-k="vol" min="0" max="1.5" step="0.05" value="'+cfg[L].vol+'" aria-label="'+L+' level"><small>'+ABOUT[L]+'</small></div>';
  el.innerHTML='<h2>Sound · the band</h2>'+LAYERS.map(row).join('')+
    '<div class="mx-row mx-global"><label><span>Tempo · <output data-o="bpm">'+cfg.bpm+'</output> bpm</span><input type="range" data-g="bpm" min="50" max="180" step="2" value="'+cfg.bpm+'"></label>'+
    '<label>Pitch<select data-g="pitch"><option value="scale"'+(cfg.pitch==='scale'?' selected':'')+'>Scale · pentatonic</option><option value="free"'+(cfg.pitch==='free'?' selected':'')+'>Free · exact 110·4ˣ Hz</option></select></label></div>'+
    '<button type="button" data-reset>Reset sound</button>';
  el.querySelectorAll('.mx-row[data-l]').forEach(r=>{const L=r.dataset.l;r.querySelectorAll('[data-k]').forEach(inp=>{
    inp.addEventListener(inp.type==='range'?'input':'change',()=>{const k=inp.dataset.k;cfg[L][k]=k==='on'?inp.checked:k==='vol'?+inp.value:inp.value;save();onChange&&onChange(cfg);});});});
  el.querySelectorAll('[data-g]').forEach(inp=>inp.addEventListener(inp.type==='range'?'input':'change',()=>{const k=inp.dataset.g;cfg[k]=k==='bpm'?+inp.value:inp.value;
    if(k==='bpm')el.querySelector('[data-o=bpm]').textContent=cfg.bpm;save();onChange&&onChange(cfg);}));
  el.querySelector('[data-reset]').onclick=()=>{cfg=clone(DEFAULTS);save();mixer(el,{onChange});onChange&&onChange(cfg);};
}
global.RepetitionSound={start,mixer,get config(){return clone(cfg);},band:()=>cfg.melody.on||cfg.bass.on||cfg.rhythm.on,_midiOf:midiOf,_period:period};
})(window);
