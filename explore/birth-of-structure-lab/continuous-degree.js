// Principal real cascade of |x|^d - a. Track consecutive superstable centers,
// then extrapolate the remaining geometric tail from the last two gaps.
function degreeAccumulation(d){
  if(d===2)return -1.4011551890920506;
  let a=1,gap=1,ratio;
  for(let period=4;period<=512;period*=2){
    function residual(t){
      let x=0;
      for(let i=0;i<period;i++)x=Math.abs(x)**d-t;
      return x;
    }
    // Skip the inherited root and bracket the first new return.
    const step=gap/32;
    let lo=a+step,hi=lo+step;
    const sign=Math.sign(residual(lo));
    while(sign*residual(hi)>0){
      if(hi>a+gap)throw Error('Cannot bracket period '+period);
      lo=hi;hi+=step;
    }
    for(let i=0;i<44;i++){
      const mid=(lo+hi)/2;
      if(sign*residual(mid)>0)lo=mid;else hi=mid;
    }
    ratio=gap/(hi-a);gap=hi-a;a=hi;
  }
  return -(a+gap/(ratio-1));
}
if(typeof module!=='undefined')module.exports=degreeAccumulation;
else (()=>{
  const id='continuous-degree',dock=document.createElement('section');
  dock.id=id;dock.hidden=true;
  dock.innerHTML=`
  <div style="max-width:650px;margin:auto">
    <div style="display:flex;align-items:center;justify-content:space-between">
      <strong>Continuous Degree</strong><output></output>
      <button data-reset>Reset</button>
    </div>
    <div style="display:flex;align-items:center;gap:10px">
      2<input aria-label="Exponent" type="range" min="2" max="4" step=".001"
        style="flex:1;height:34px;accent-color:#6de7cc">4
    </div>
    <div class="tutorial-actions">
      <select aria-label="Parameter mode">
        <option value="fixed">Fixed c</option>
        <option value="follow">Follow accumulation</option>
        <option value="free">Free c</option>
      </select>
      <select aria-label="Power lens">
        <option value="complex">Both · complex power</option>
        <option value="even">Magnitude only · even</option>
        <option value="angle">Angle only · radius squared</option>
      </select>
    </div>
    <div data-free hidden style="margin-top:5px">
      Re <input type="number" aria-label="Real c" step="any" style="width:38%">
      Im <input type="number" aria-label="Imaginary c" step="any" style="width:38%">
    </div>
    <p style="font-size:12px"></p>
  </div>`;
  document.body.append(dock);
  const [mode,lens]=dock.querySelectorAll('select');
  const [slider,re,im]=dock.querySelectorAll('input');
  let pending;
  function stop(){
    clearTimeout(pending);pending=null;dock.hidden=true;TutorialShell.deactivate(id);
  }
  function sync(){
    if(cfg.degreeMode==='grid'||!cfg.degreeMode||cfg.fractal!=='julia'){if(!dock.hidden)stop();return;}
    if(dock.hidden){TutorialShell.activate(id);dock.hidden=false;}
    slider.value=cfg.juliaPower;
    mode.value=cfg.degreeMode;
    lens.value=cfg.degreeLens;
    lens.disabled=mode.value==='follow';
    dock.querySelector('[data-free]').hidden=mode.value!=='free';
    re.value=cfg.seed.re;im.value=cfg.seed.im;
    dock.querySelector('output').textContent='d = '+cfg.juliaPower.toFixed(3);
    const note=lens.value==='angle'?'Radius squared · angle × d':lens.value==='even'?'rᵈ exp(2iθ) + c · winding 2':
      Number.isInteger(cfg.juliaPower)?'zᵈ + c · polynomial':'zᵈ + c · cut on negative real axis';
    dock.querySelector('p').textContent=note+(mode.value==='free'?'':
      (lens.disabled?' · c∞ ≈ ':' · c = ')+cfg.seed.re.toFixed(8));
    TutorialShell.sync();
  }
  function update(){
    clearTimeout(pending);pending=null;
    if(dock.hidden)return;
    const d=+slider.value,follow=mode.value==='follow';
    let seed={re:follow?degreeAccumulation(d):BASILICA_ACCUMULATION,im:0};
    if(mode.value==='free'){
      if(![re,im].every(input=>Number.isFinite(input.valueAsNumber)&&Math.abs(input.valueAsNumber)<=100)){
        FractalLab.toast('Enter both components between −100 and 100');sync();return;
      }
      seed={re:+re.value,im:+im.value};
    }
    applyConfig({...cfg,degreeMode:mode.value,degreeLens:follow?'even':lens.value,
      degreeAngle:undefined,juliaPower:d,seed,radius:Math.max(2.5,1+Math.hypot(seed.re,seed.im))},{...view});
  }
  slider.oninput=()=>{
    dock.querySelector('output').textContent='d = '+(+slider.value).toFixed(3);
    if(!pending)pending=setTimeout(update,75);
  };
  for(const input of [slider,lens,mode,re,im])input.onchange=update;
  function start(){
    clearTimeout(pending);pending=null;
    if(window.birthExpeditionActive?.()||window.birthRecordingActive?.())return FractalLab.toast('Stop the current expedition first');
    window.birthClearInitialCheckpoint?.();
    document.getElementById('cfg').classList.remove('on');
    applyConfig({...clone(DEFAULTS),degreeMode:'fixed',degreeLens:'complex',iter:240,radius:2.5},
      {cx:0,cy:0,w:3.95,a:0});
    window.birthCaptureEntryView?.();
  }
  TutorialShell.register(id,dock,stop);
  window.ContinuousDegree={sync,stop};
  document.getElementById(id+'-entry').onclick=start;
  dock.querySelector('[data-reset]').onclick=start;
  sync();
})();
