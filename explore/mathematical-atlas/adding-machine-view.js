'use strict';
/* One exact clock, several finite representations. Independent of the Lab canvas. */
const AddingMachineView=(()=>{
  const M=AddingMachine, palette=['#e6b777','#80e2d0','#79d4ff','#c49bff','#f49fb9'];
  const circle=(x,y,r,fill,extra='')=>`<circle cx="${x}" cy="${y}" r="${r}" fill="${fill}" ${extra}/>`;
  const line=(x,y,u,v,stroke,extra='')=>`<line x1="${x}" y1="${y}" x2="${u}" y2="${v}" stroke="${stroke}" ${extra}/>`;
  function create(c){
    const root=document.createElement('section');root.id='adding-machine';
    root.innerHTML=`
      <div class="row am-options">
        <label class="sel">Base<select id="am-base">${[2,3,4,5].map(b=>`<option value="${b}">${b}</option>`).join('')}</select></label>
        <label class="sel">Visible depth<select id="am-depth">${[1,2,3,4,5].map(n=>`<option value="${n}" ${n===4?'selected':''}>${n}</option>`).join('')}</select></label>
        <label class="sel">Representation<select id="am-view"><option value="cantor">Cantor</option><option value="tree">Tree</option><option value="quadratic">Quadratic</option></select></label>
      </div>
      <div class="am-pictures">
        <section class="am-panel"><h2>Nested clocks</h2><svg id="am-clocks" viewBox="0 0 340 250" role="img" aria-label="Nested cyclic clocks"></svg><div id="am-digits" aria-label="Clock digits"></div></section>
        <section class="am-panel"><h2 id="am-view-title">Cantor embedding</h2><svg id="am-geometry" viewBox="0 0 340 210" role="img" aria-label="Clock representation"></svg><p class="muted" id="am-note"></p></section>
      </div>
      <div class="am-controls">
        <div class="am-state"><span>Iteration <strong id="am-time">0</strong></span><span id="am-states"></span></div>
        <div class="am-actions"><button id="am-reset" type="button">Reset</button><button id="am-back" type="button">−1</button><button id="am-step" class="primary" type="button">+1</button><button id="am-jump" type="button">+2</button><button id="am-play" type="button" aria-pressed="false">Play</button></div>
      </div>`;
    const $=id=>root.querySelector('#am-'+id);
    let time=0n,timer=null;
    const orbit=M.quadraticOrbit(c,1024);
    const render=()=>{
      const base=+$('base').value,depth=+$('depth').value,view=$('view').value;
      const digits=M.digits(time,base,depth), period=base**depth;
      $('time').textContent=time.toString();$('states').textContent=period+' visible states';
      $('back').disabled=time===0n;$('jump').textContent='+'+base;
      $('digits').innerHTML=digits.map((d,j)=>`<div style="--digit:${palette[j]}"><small>C<sub>${base**(j+1)}</sub></small><strong>${d}</strong></div>`).reverse().join('');
      $('digits').dataset.address=digits.slice().reverse().join('');
      let rings='';
      for(let j=0;j<depth;j++){
        const p=base**(j+1),r=109*(j+1)/depth,a=2*Math.PI*M.residue(time,base,j+1)/p;
        rings+=circle(170,125,r,'none','stroke="#344353"');
        // The outer rings may have more states than pixels; thin their inactive ticks only.
        const marks=Math.min(p,160);
        for(let i=0;i<marks;i++){const angle=2*Math.PI*Math.floor(i*p/marks)/p;rings+=circle(170+r*Math.sin(angle),125-r*Math.cos(angle),1.5,'#627085');}
        const x=170+r*Math.sin(a),y=125-r*Math.cos(a);
        rings+=line(170,125,x,y,palette[j],'stroke-opacity=".75"')+circle(x,y,4.8,palette[j]);
      }
      $('clocks').innerHTML=rings+circle(170,125,3,'#e8edf5');
      let picture='';
      const y=n=>12+n*180/depth;
      if(view==='tree'){
        $('view-title').textContent='Address tree';
        picture=circle(170,y(0),3,palette[0]);
        for(let n=1;n<=depth;n++){
          const p=base**n,active=M.addressIndex(time,base,n),length=316/p;
          let edges='',nodes='';
          for(let i=0;i<p;i++){
            const x=12+(i+.5)*length,px=12+(Math.floor(i/base)+.5)*length*base;
            edges+=`M${px} ${y(n-1)}L${x} ${y(n)}`;nodes+=`M${x} ${y(n)}h.01`;
          }
          const x=12+(active+.5)*length,px=12+(Math.floor(active/base)+.5)*length*base;
          picture+=`<path d="${edges}" fill="none" stroke="#344353" stroke-width=".65"/><path d="${nodes}" fill="none" stroke="#80e2d0" stroke-opacity=".7" stroke-linecap="round" stroke-width="2"/>`+line(px,y(n-1),x,y(n),'#e6b777','stroke-width="2"')+circle(x,y(n),4,'#e6b777');
        }
        $('note').textContent='Follow the highlighted address from the smallest clock to the deepest.';
      }else if(view==='quadratic'){
        $('view-title').textContent='Quadratic Feigenbaum orbit';
        const x=z=>15+(z+1.5)/2.2*310;
        for(let n=1;n<=depth;n++){
          const active=M.residue(time,2,n);
          let background='',foreground='';
          orbit.forEach((z,i)=>{const mark=`M${x(z)} ${y(n)}h.01`;if(i%2**n===active)foreground+=mark;else background+=mark;});
          picture+=`<path d="${background}" stroke="#80e2d0" stroke-opacity=".18" stroke-width="2" stroke-linecap="round"/><path d="${foreground}" stroke="#e6b777" stroke-width="2.6" stroke-linecap="round"/>`;
          if(time<BigInt(orbit.length))picture+=circle(x(orbit[Number(time)]),y(n),4.5,'#fff','stroke="#e6b777" stroke-width="1.5"');
        }
        $('note').textContent='Finite numerical orbit at c = '+c+'. Orange marks the selected clock class.'+(time<BigInt(orbit.length)?' White marks the current iterate.':' Current iterate is outside the 1024-point sample.');
      }else{
        $('view-title').textContent='Cantor embedding';
        for(let n=1;n<=depth;n++){
          const p=base**n,active=M.residue(time,base,n);let points='';
          for(let i=0;i<p;i++)points+=`M${170+153*M.cantor(BigInt(i),base,n)} ${y(n)}h.01`;
          picture+=`<path d="${points}" stroke="#80e2d0" stroke-opacity=".7" stroke-linecap="round" stroke-width="2.6"/>`+circle(170+153*M.cantor(BigInt(active),base,n),y(n),4.5,'#e6b777');
        }
        $('note').textContent='Constructed Cantor geometry. Each row reveals one more clock.';
      }
      $('geometry').innerHTML=picture;
      $('geometry').dataset.view=view;$('geometry').dataset.address=$('digits').dataset.address;
    };
    const step=amount=>{time+=BigInt(amount);render();};
    const stop=()=>{clearInterval(timer);timer=null;$('play').textContent='Play';$('play').setAttribute('aria-pressed','false');};
    $('reset').onclick=()=>{stop();time=0n;render();};
    $('back').onclick=()=>{if(time>0n)step(-1);};$('step').onclick=()=>step(1);$('jump').onclick=()=>step(+$('base').value);
    $('play').onclick=()=>{if(timer!==null){stop();return;}$('play').textContent='Pause';$('play').setAttribute('aria-pressed','true');timer=setInterval(()=>{if(!root.isConnected){stop();return;}step(1);},250);};
    $('base').onchange=()=>{const quadratic=$('view').querySelector('[value=quadratic]');quadratic.disabled=$('base').value!=='2';if(quadratic.disabled&&$('view').value==='quadratic')$('view').value='cantor';render();};
    $('depth').onchange=$('view').onchange=render;
    render();return root;
  }
  return {create};
})();
