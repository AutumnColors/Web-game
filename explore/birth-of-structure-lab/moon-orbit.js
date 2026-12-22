// Local inspector. Nothing here changes the Lab camera, parameter or pin.
window.MoonOrbit=(()=>{
  const teal='#60e6d4', gold='#ffcb78', pink='#ff8da8';
  const num=x=>Number.isFinite(x)?String(+x.toPrecision(9)):'—';
  const pair=([x,y])=>num(x)+(y<0?' − ':' + ')+num(Math.abs(y))+'i';
  function open(config,pin){
    const F=FamilyKernels,K=F.kernel,m=config.fk.moonshine;
    const parameter=config.fractal==='moonparam',c=parameter?pin:m.c;
    if(!c)return;
    const branch=NewtonReturns.cascade(m.seed,c);
    const p=F.workerParams('moonshine',{moonshine:{...m,c,chart:'half'}});
    const starts=NewtonReturns.cascades.map(q=>[q.title+' critical',[.5,q.origin.im]]);
    let selected=branch.seed==='lower'?1:0;
    if(m.seed==='custom')selected=starts.push(['Custom',[p.startX,p.startY]])-1;
    if(!parameter&&pin){
      const z=m.chart==='disk'?K.moonLift(pin.re,pin.im):[pin.re,pin.im];
      if(z[1]>0)selected=starts.push(['Pinned τ',z])-1;
    }
    const d=document.createElement('dialog');
    d.id='moonOrbit';
    d.setAttribute('aria-label','Moonshine orbit inspector');
    d.innerHTML=`<style>
    #moonOrbit{position:fixed;inset:0;margin:auto;width:min(94vw,530px);max-height:92dvh;padding:16px;overflow:auto;overscroll-behavior:contain;box-sizing:border-box;border:1px solid #365563;background:#091721;color:#e7f4fa;border-radius:18px;font:14px/1.45 system-ui;touch-action:pan-y;user-select:text;color-scheme:dark}
    #moonOrbit::backdrop{background:#010911bd}
    #moonOrbit :is(button,select){background:#173140;color:inherit;font:inherit;padding:7px 10px;min-height:38px;border:1px solid #355264;border-radius:10px;cursor:pointer}
    #moonOrbit button:disabled{opacity:.45}
    #moonOrbit .moRow{display:flex;align-items:center;gap:7px;flex-wrap:wrap;margin:6px 0}
    #moonOrbit canvas{display:block;position:static;width:100%;height:auto;background:#061019;border-radius:12px;touch-action:pan-y}
    #moonOrbit input[type=range]{width:100%;accent-color:${teal};touch-action:none}
    #moonOrbit small{display:block;color:#abc3d1;font-size:13px;overflow-wrap:anywhere}
    #moonOrbit summary{cursor:pointer;font-weight:650;font-size:17px;padding:9px 0}
    #moonOrbit details{border-top:1px solid #28404d;margin-top:10px}
    #moonOrbit [hidden]{display:none}
    </style>
    <div class="moRow"><strong style="flex:1;font-size:18px">Moonshine Newton</strong><button data-close>Done</button></div>
    <small data-target></small>
    <div class="moRow">Start <select aria-label="Orbit start"></select><button data-prev aria-label="Previous step">−</button><button data-play>Play</button><button data-next aria-label="Next step">+</button></div>
    <input type="range" min="0" max="64" value="0" aria-label="Orbit step">
    <div data-step></div><small data-stop></small>
    <details open><summary>Real dynamics</summary><small data-note></small>
    <section>
    <div class="moRow"><label><input type="checkbox" checked> Quadratic</label><button data-focus>Zoom to fold</button><button data-fit>Reset</button></div>
    <canvas width="900" height="550" aria-label="Newton graph and cobweb"></canvas>
    <small><span style="color:${teal}">━ Newton</span> · <span style="color:${gold}">┄ Taylor parabola</span> · <span style="color:${pink}">━ Orbit</span> · Grey diagonal y′ = y</small>
    <small data-fitinfo></small>
    </section></details>
    <details open><summary>Lattice orbit</summary>
    <canvas width="900" height="330" aria-label="Current and reduced lattice bases"></canvas>
    <small data-reduced></small><div data-j></div>
    <small>Same shape up to rotation and scale. Gold and teal mark the two basis vectors. Each panel fits its own basis.</small></details>`;
    const get=s=>d.querySelector(s),field=name=>get('[data-'+name+']');
    const select=get('select'),range=get('[type=range]'),overlay=get('[type=checkbox]');
    starts.forEach(([label],i)=>select.add(new Option(label,i)));
    select.selectedIndex=selected;
    field('target').textContent='Target C = '+c.re+(c.im===0?'':(c.im<0?' − ':' + ')+Math.abs(c.im)+'i');
    document.body.append(d);
    let orbit,n,zoom,timer,real,a,b,vertex,stop;
    function pause(){clearInterval(timer);timer=null;field('play').textContent='Play';}
    function step(i){
      n=Math.max(0,Math.min(i,orbit.length-1));range.value=n;
      field('prev').disabled=!n;field('next').disabled=n===orbit.length-1;
      if(field('next').disabled)pause();
      const z=orbit[n],info=K.moonInfo(...z);
      field('step').textContent='Step '+n+'  ·  τ = '+pair(z);
      field('stop').textContent=stop&&n===orbit.length-1?stop:'';
      lattice(get('details:last-child canvas'),z,info.reduced);
      field('reduced').textContent='Reduced τ = '+(info.reduced?pair(info.reduced):'outside numerical range');
      field('j').textContent='j(τ) ≈ '+(info.j?.every(Number.isFinite)?(real?num(info.j[0]):pair(info.j)):
        Number.isFinite(info.logAbs)?'magnitude 10^'+num(info.logAbs/Math.LN10):'unavailable');
      if(real)graph();
    }
    function value(y){
      const r=K.familyEval(p,.5,y);
      return r.status?NaN:r.f[1];
    }
    function reset(){
      pause();zoom=0;stop='';
      const z=starts[select.selectedIndex][1];
      orbit=[z];real=c.im===0&&z[0]===.5;
      a=starts[select.selectedIndex<2?select.selectedIndex:branch.seed==='lower'?1:0][1][1];
      for(let i=0;i<64;i++){
        const q=K.familyEval(p,...orbit[i]);
        if(q.status||!q.f.every(Number.isFinite)||!(q.f[1]>0)){
          stop=q.status===1?'Pole reached.':q.status?'Numerical limit.':'Next step leaves the upper half-plane.';break;
        }
        orbit.push(real?[.5,q.f[1]]:q.f);
        if(Math.hypot(...orbit[i].map((v,k)=>v-q.f[k]))<1e-13){stop='Stationary to numerical precision.';break;}
      }
      range.max=orbit.length-1;field('play').disabled=orbit.length===1;
      get('section').hidden=!real;
      field('note').textContent=real?'τ = ½ + iy. Tap the graph to start at a new y. Dots mark the two selected folds. Dashed red lines mark poles.':
        c.im!==0?'A complex target can leave the line Re τ = ½. Follow the full complex orbit below.':'This start is off Re τ = ½. Choose a critical point for the real graph.';
      if(real){
        const h=1e-6;
        vertex=value(a);
        b=(K.familyEval(p,.5,a+h).d[0]-K.familyEval(p,.5,a-h).d[0])/(4*h);
      }
      step(Math.min(orbit.length-1,1));
    }
    let lo,span;
    function graph(){
      const g=get('canvas').getContext('2d');
      g.clearRect(0,0,900,550);
      span=zoom ? .08/2**(zoom-1):.72;lo=zoom?a-span/2:.18;
      const height=zoom?Math.max(1e-10,Math.abs(b)*span*span*.42):span;
      const bottom=zoom?vertex-height*(b>0?.23:.77):lo;
      const X=x=>125+745*(x-lo)/span,Y=y=>486-445*(y-bottom)/height;
      function line(x,y,u,v,color,width=2){
        g.strokeStyle=color;g.lineWidth=width;g.beginPath();g.moveTo(X(x),Y(y));g.lineTo(X(u),Y(v));g.stroke();
      }
      g.font='29px system-ui';g.fillStyle='#b3cbd9';
      for(let i=0;i<=4;i++){
        const x=lo+span*i/4,y=bottom+height*i/4;
        line(x,bottom,x,bottom+height,'#193443');line(lo,y,lo+span,y,'#193443');
        g.textAlign='center';g.fillText(x.toFixed(zoom?4:2),X(x),520,100);
        g.textAlign='right';g.fillText(num(y),113,Y(y)+7,105);
      }
      g.fillText('y′',110,25);g.fillText('y',896,520);
      g.save();g.beginPath();g.rect(125,41,745,445);g.clip();
      line(lo,lo,lo+span,lo+span,'#8ea4b7');
      const poles=[.5,Math.sqrt(.75),1/Math.sqrt(12)].filter(y=>c.re!==(y===.5?1728:0));
      g.setLineDash([8,8]);
      for(const y of poles)line(y,bottom,y,bottom+height,'#e36f74');
      g.setLineDash([]);
      const quad=x=>vertex+b*(x-a)**2;
      for(const fn of overlay.checked?[value,quad]:[value]){
        let last=NaN;
        if(fn===quad)g.setLineDash([14,10]);
        for(let i=0;i<=750;i++){
          const x=lo+span*i/750,y=fn(x);
          if(Number.isFinite(y+last)&&Math.abs(y-last)<height*.7)
            line(x-span/750,last,x,y,fn===quad?gold:teal,4);
          last=y;
        }
      }
      g.setLineDash([]);
      for(const [,z] of starts.slice(0,2)){
        g.fillStyle=z[1]===a?gold:teal;g.beginPath();g.arc(X(z[1]),Y(value(z[1])),7,0,7);g.fill();
      }
      for(let i=1;i<=n;i++){
        const x=orbit[i-1][1],y=orbit[i][1];
        line(x,x,x,y,pink,3);line(x,y,y,y,pink,3);
      }
      g.restore();
      field('focus').disabled=zoom>=6;
      field('fitinfo').textContent=overlay.checked?'At a ≈ '+num(a)+', y′ ≈ '+num(vertex)+(b<0?' − ':' + ')+num(Math.abs(b))+' (y − a)². Error at a + '+num(span/4)+' ≈ '+num(Math.abs(value(a+span/4)-quad(a+span/4))):'';
    }
    get('canvas').onclick=e=>{
      const t=(e.offsetX*900/e.currentTarget.clientWidth-125)/745;
      if(t<0||t>1)return;
      const i=starts.findIndex(s=>s[0]==='Graph');
      if(i<0){starts.push(['Graph']);select.add(new Option('Graph'));}
      select.selectedIndex=starts.length-1;starts.at(-1)[1]=[.5,lo+span*t];reset();
    };
    select.onchange=reset;
    field('prev').onclick=()=>{pause();step(n-1);};
    field('next').onclick=()=>{pause();step(n+1);};
    field('play').onclick=()=>{
      if(timer)return pause();
      if(n===orbit.length-1)step(0);
      field('play').textContent='Pause';timer=setInterval(()=>step(n+1),520);
    };
    range.oninput=()=>{pause();step(+range.value);};
    overlay.onchange=graph;
    field('focus').onclick=()=>{zoom++;graph();};
    field('fit').onclick=()=>{zoom=0;graph();};
    field('close').onclick=()=>d.close();
    d.onclose=()=>{pause();d.remove();};
    d.showModal();reset();
  }
  function lattice(canvas,z,reduced){
    const g=canvas.getContext('2d');
    g.clearRect(0,0,900,330);
    [z,reduced].forEach((v,i)=>{
      if(!v)return;
      const [x,y]=v,s=110/Math.max(1,Math.hypot(x,y));
      g.save();g.translate(225+i*450,144);
      g.beginPath();g.rect(-216,-140,432,280);g.clip();
      g.fillStyle='#93bbd4';
      const rows=Math.min(75,Math.ceil(140/(s*y))),cols=Math.min(75,Math.ceil(216/s));
      for(let j=-rows;j<=rows;j++)for(let k=-cols;k<=cols;k++){
        const u=(k+j*x-Math.round(j*x))*s;
        g.beginPath();g.arc(u,-j*y*s,3.6,0,7);g.fill();
      }
      for(const [u,w,color] of [[s,0,gold],[x*s,-y*s,teal]]){
        g.strokeStyle=g.fillStyle=color;g.lineWidth=5;
        g.beginPath();g.moveTo(0,0);g.lineTo(u,w);g.stroke();
        g.beginPath();g.arc(u,w,7,0,7);g.fill();
      }
      g.restore();g.fillStyle='#c2dce8';g.font='26px system-ui';g.textAlign='center';
      g.fillText(i?'Fundamental domain':'Orbit basis',225+i*450,315);
    });
  }
  return {open};
})();
