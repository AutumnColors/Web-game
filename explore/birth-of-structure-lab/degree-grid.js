// Four escape-time fields share the Lab camera, worker queue and palette.
(()=>{
  const id='degree-grid',dock=document.createElement('section');
  const names=['Baseline','Angle only','Magnitude only','Both'];
  const colors=['#ffffff','#78d8ff','#ffbc66','#80f3cd'];
  dock.id=id;dock.hidden=true;
  dock.innerHTML=`
  <div data-picker hidden style="text-align:center">
    Pan or zoom, then tap to set c. <button data-cancel>Cancel</button>
  </div>
  <div data-controls style="max-width:620px;margin:auto;font-size:14px">
    <div style="display:flex;align-items:center;gap:9px">
      <strong style="flex:1">Four views</strong>
      <label><input type="checkbox"> Link sliders</label>
      <button data-back>All four</button><button data-reset>Reset</button>
    </div>
    ${['Magnitude','Angle'].map((name,i)=>`
      <label style="display:grid;grid-template-columns:78px 1fr 46px;align-items:center;gap:6px;color:${colors[2-i]}">
        ${name}<input type="range" min="2" max="4" step=".001" aria-label="${name}"
          style="height:32px;min-width:0;width:100%;accent-color:currentColor;color:inherit">
        <output style="font-variant-numeric:tabular-nums"></output>
      </label>`).join('')}
    <small></small>
    <details>
      <summary style="overflow-wrap:anywhere"></summary>
      <div style="display:flex;gap:6px;flex-wrap:wrap">
        <select aria-label="Shared parameter mode" style="flex:1">
          <option value="fixed">Fixed c</option>
          <option value="follow">Follow accumulation</option>
        </select>
        <button data-pick>Pick from Mandelbrot</button>
      </div>
      <form style="margin-top:6px">
        <div style="display:flex;gap:6px">
          <input aria-label="Complex c" placeholder="-0.8 + 0.156i" required
            style="flex:1;min-width:0;font-size:16px;color:white;background:#101624;border:1px solid #506176;border-radius:7px;padding:6px">
          <button>Apply c</button>
        </div>
        <small role="alert"></small>
      </form>
      <p hidden>All four share the estimated real accumulation point for the magnitude slider. Moving magnitude changes c in every panel.</p>
    </details>
  </div>`;
  document.body.append(dock);
  const [link,mag,angle]=dock.querySelectorAll('input');
  const outputs=dock.querySelectorAll('output'),backButton=dock.querySelector('[data-back]');
  const tiles=names.map(()=>({}));
  const active=()=>!dock.hidden&&cfg.degreeMode==='grid'&&cfg.degreeGrid[3]===-1;
  const values=(i,a,b)=>[i>=2?a:2,i>0&&i%2?b:2];
  let timer,last=mag;
  const mode=dock.querySelector('select'),form=dock.querySelector('form');
  const field=form.querySelector('input'),message=form.querySelector('small');
  let saved=null;
  function fixed(config,seed){
    return {...config,seed,gridFollow:false,radius:Math.max(2.5,1+Math.hypot(seed.re,seed.im))};
  }
  form.onsubmit=event=>{
    event.preventDefault();
    const seed=parseC(field.value);
    if(!seed){message.textContent='Use real, imaginary or a complex value such as −0.8 + 0.156i with |c| ≤ 10.';return;}
    applyConfig(fixed(cfg,seed),{...view});
  };
  mode.onchange=()=>change();
  dock.querySelector('[data-pick]').onclick=()=>{
    clearTimeout(timer);timer=null;
    saved={config:clone(cfg),camera:{...view}};
    cancelSpatialCameraMotion();discard();
    applyConfig({...clone(DEFAULTS),fractal:'mandelbrot',gridPicker:true,mode:'escape'},
      {cx:-.5,cy:0,w:3.6,a:0});
  };
  function finishPick(seed){
    const {config,camera}=saved;
    saved=null;cancelSpatialCameraMotion();
    applyConfig(seed?fixed(config,seed):config,camera);
  }
  dock.querySelector('[data-cancel]').onclick=()=>finishPick(null);
  function placeTap(x,y){
    if(!saved||!cfg.gridPicker)return false;
    const [re,im]=toWorld(x,y);
    if(Math.hypot(re,im)>10)FractalLab.toast('Choose |c| ≤ 10');
    else finishPick({re,im});
    return true;
  }
  function discard(){
    for(const t of tiles){cancel(t.job);t.job=t.layer=t.key=null;}
  }
  function stop(){
    saved=null;
    clearTimeout(timer);timer=null;discard();document.body.classList.remove('degree-grid-active');dock.hidden=true;TutorialShell.deactivate(id);
  }
  function readout(){
    outputs[0].textContent=(+mag.value).toFixed(3);
    outputs[1].textContent=(+angle.value).toFixed(3);
  }
  function sync(){
    const picking=!!(saved&&cfg.gridPicker&&cfg.fractal==='mandelbrot');
    const wasPicking=!dock.querySelector('[data-picker]').hidden;
    dock.querySelector('[data-picker]').hidden=!picking;
    dock.querySelector('[data-controls]').hidden=picking;
    if(picking){document.body.classList.add('degree-grid-active');TutorialShell.flush();return;}
    saved=null;
    if(cfg.degreeMode!=='grid'){if(!dock.hidden)stop();return;}
    if(dock.hidden){TutorialShell.activate(id);dock.hidden=false;}
    const [a,b,linked,i]=cfg.degreeGrid;
    document.body.classList.toggle('degree-grid-active',i<0);
    mag.value=a;angle.value=b;link.checked=!!linked;readout();
    backButton.hidden=i<0;
    dock.querySelector('strong').textContent=names[i]||'Four views';
    dock.querySelector('small').textContent=(i<0?'Tap to expand · Drag or pinch to move all':
      'Magnitude '+cfg.juliaPower+' · Angle '+cfg.degreeAngle);
    mode.value=cfg.gridFollow?'follow':'fixed';
    form.hidden=!!cfg.gridFollow;
    dock.querySelector('p').hidden=!cfg.gridFollow;
    const {re,im}=cfg.seed;
    field.value=re+(im?(im<0?' - ':' + ')+Math.abs(im)+'i':'');
    message.textContent='';
    dock.querySelector('summary').textContent=(cfg.gridFollow?'Shared c ≈ ':'Shared c = ')+field.value;
    if(i>=0)discard();
    if(wasPicking)TutorialShell.flush();else TutorialShell.sync();needDraw=true;
  }
  function change(i=cfg.degreeGrid[3],reset=false){
    clearTimeout(timer);timer=null;
    const a=+mag.value,b=+angle.value,[radial,angular]=values(i,a,b);
    const next=reset?{...clone(DEFAULTS),iter:240,radius:2.5}:cfg;
    const gridFollow=!reset&&mode.value==='follow';
    const seed=gridFollow?{re:degreeAccumulation(a),im:0}:next.seed;
    applyConfig({...fixed(next,seed),gridFollow,degreeMode:'grid',degreeLens:'split',degreeGrid:[a,b,+link.checked,i],
      juliaPower:radial,degreeAngle:angular},reset?{cx:0,cy:0,w:3.95,a:0}:{...view});
  }
  function start(){
    if(window.birthExpeditionActive?.()||window.birthRecordingActive?.())return FractalLab.toast('Stop the current expedition first');
    window.birthClearInitialCheckpoint?.();
    document.getElementById('cfg').classList.remove('on');
    mag.value=angle.value='2.415';link.checked=false;last=mag;
    dock.querySelector('details').open=false;
    change(-1,true);window.birthCaptureEntryView?.();
  }
  for(const input of [mag,angle]){
    input.oninput=()=>{
      last=input;
      if(link.checked)mag.value=angle.value=input.value;
      readout();
      if(!timer)timer=setTimeout(()=>change(),85);
    };
    input.onchange=()=>change();
  }
  link.onchange=()=>{
    if(link.checked)mag.value=angle.value=last.value;
    change();
  };
  backButton.onclick=()=>change(-1);
  dock.querySelector('[data-reset]').onclick=start;
  function draw(g,labels){
    if(!active())return false;
    const [a,b]=cfg.degreeGrid,W=Math.ceil(Wd/2),H=Math.ceil(Hd/2);
    g.save();g.setTransform(1,0,0,1,0,0);
    g.fillStyle='#080e1b';g.fillRect(0,0,Wd,Hd);
    tiles.forEach((tile,i)=>{
      const [r,t]=values(i,a,b),x=(i%2)*Wd/2,y=(i>>1)*Hd/2;
      const key=[r,t,view.cx,view.cy,view.a,view.w,W,H,cfg.seed.re,cfg.seed.im,cfg.iter,cfg.palette].join('/');
      if(key!==tile.key){
        cancel(tile.job);tile.key=key;
        const e=engineOf({...cfg,juliaPower:r,degreeAngle:t});
        tile.job=render('degreeGrid',{...view},W,H,itFor(view.w),e,false,L=>{
          if(tile.key!==key)return;
          L.imgs[0]=paint(L,'escape');tile.layer=L;tile.job=null;needDraw=true;
        });
      }
      g.save();g.beginPath();g.rect(x,y,Wd/2,Hd/2);g.clip();
      g.translate(x,y);g.scale(.5,.5);
      if(tile.layer)blit(tile.layer,0);
      g.restore();
      g.strokeStyle='#7389a780';g.lineWidth=DPR;g.strokeRect(x,y,Wd/2,Hd/2);
      if(labels){
        g.save();g.translate(x+(i===0?59:7)*DPR,y+7*DPR);g.scale(DPR,DPR);
        g.textAlign='left';g.font='600 12px system-ui';
        g.fillStyle='#07101ee6';g.fillRect(0,0,g.measureText(names[i]).width+16,23);
        g.fillStyle=colors[i];g.fillText(names[i],8,16);g.restore();
      }
    });
    g.restore();return true;
  }
  TutorialShell.register(id,dock,stop);
  document.getElementById(id+'-entry').onclick=start;
  window.DegreeGrid={active,draw,stop,sync,placeTap,expand:change,ready:()=>tiles.every(t=>t.layer&&!t.job)};
  sync();
})();
