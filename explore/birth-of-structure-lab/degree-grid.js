// Four escape-time fields share the Lab camera, worker queue and palette.
(()=>{
  const id='degree-grid',dock=document.createElement('section');
  const names=['Baseline','Angle only','Magnitude only','Both'];
  const colors=['#ffffff','#78d8ff','#ffbc66','#80f3cd'];
  dock.id=id;dock.hidden=true;
  dock.innerHTML=`
  <div style="max-width:620px;margin:auto;font-size:14px">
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
  </div>`;
  document.body.append(dock);
  const [link,mag,angle]=dock.querySelectorAll('input');
  const outputs=dock.querySelectorAll('output'),backButton=dock.querySelector('[data-back]');
  const tiles=names.map(()=>({}));
  const active=()=>!dock.hidden&&cfg.degreeMode==='grid'&&cfg.degreeGrid[3]===-1;
  const values=(i,a,b)=>[i>=2?a:2,i>0&&i%2?b:2];
  let timer,last=mag;
  function discard(){
    for(const t of tiles){cancel(t.job);t.job=t.layer=t.key=null;}
  }
  function stop(){
    clearTimeout(timer);timer=null;discard();document.body.classList.remove('degree-grid-active');dock.hidden=true;TutorialShell.deactivate(id);
  }
  function readout(){
    outputs[0].textContent=(+mag.value).toFixed(3);
    outputs[1].textContent=(+angle.value).toFixed(3);
  }
  function sync(){
    if(cfg.degreeMode!=='grid'){if(!dock.hidden)stop();return;}
    if(dock.hidden){TutorialShell.activate(id);dock.hidden=false;}
    const [a,b,linked,i]=cfg.degreeGrid;
    document.body.classList.toggle('degree-grid-active',i<0);
    mag.value=a;angle.value=b;link.checked=!!linked;readout();
    backButton.hidden=i<0;
    dock.querySelector('strong').textContent=names[i]||'Four views';
    dock.querySelector('small').textContent=(i<0?'Tap to expand · Drag or pinch to move all':
      'Magnitude '+cfg.juliaPower+' · Angle '+cfg.degreeAngle)+' · c = '+cfg.seed.re.toFixed(6);
    if(i>=0)discard();
    TutorialShell.sync();needDraw=true;
  }
  function change(i=cfg.degreeGrid[3],reset=false){
    clearTimeout(timer);timer=null;
    const a=+mag.value,b=+angle.value,[radial,angular]=values(i,a,b);
    const next=reset?{...clone(DEFAULTS),iter:240,radius:2.5}:cfg;
    applyConfig({...next,degreeMode:'grid',degreeLens:'split',degreeGrid:[a,b,+link.checked,i],
      juliaPower:radial,degreeAngle:angular},reset?{cx:0,cy:0,w:3.95,a:0}:{...view});
  }
  function start(){
    if(window.birthExpeditionActive?.()||window.birthRecordingActive?.())return FractalLab.toast('Stop the current expedition first');
    window.birthClearInitialCheckpoint?.();
    document.getElementById('cfg').classList.remove('on');
    mag.value=angle.value='2.415';link.checked=false;last=mag;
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
  window.DegreeGrid={active,draw,stop,sync,expand:change,ready:()=>tiles.every(t=>t.layer&&!t.job)};
  sync();
})();
