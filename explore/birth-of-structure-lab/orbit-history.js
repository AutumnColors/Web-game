// Native forward-orbit diagnostics. The worker and point inspector use precisely the
// same adapter, stopping rules, categories and iteration budget. No parameter-plane sampling.
function installOrbitHistory(scope){
  'use strict';
  const MODES=[
    {v:'orbitDestination',t:'Orbit destination',s:'Where the orbit goes: finite attracting cycle, infinity, or unresolved.',tag:'Destination'},
    {v:'orbitJourney',t:'Orbit journey',s:'Ordered visits to critical, pole and distant regions before the destination decision.',tag:'Journey'},
    {v:'orbitTime',t:'Orbit decision time',s:'Number of iterations until destination evidence, not arrival at infinity.',tag:'Time'}
  ];
  const isMode=m=>MODES.some(q=>q.v===m);
  const DEST=[['#626b7b','Unresolved'],['#38cfa4','Finite attracting cycle'],['#457de9','Infinity'],['#c04e83','Numerical failure']];
  const JOURNEY=[
    ['#343e50','No tracked visit'],['#eab34c','Critical neighborhood'],['#e365ae','Pole neighborhood'],['#528fe6','Distant region'],
    ['#ed844a','Critical → distant'],['#76c6a0','Distant → critical'],['#a879ec','Pole → distant'],['#eb7684','Distant → pole'],
    ['#ece1aa','Other ordered visits'],['#ffcfdf','Exact pole'],
    ['#f5a8d9','Pole → distant → critical'],['#856fc9','Distant → pole → distant'],['#b79b5a','Critical → pole → distant']
  ];
  const labels=['ordinary','critical neighborhood','pole neighborhood','distant region','exact pole'];
  const supports=c=>!c.returnMap&&!c.renorm&&!['even','angle','split'].includes(c.degreeLens)&&!c.bottcher&&!c.expCoord&&(
    c.fractal==='joukowski'||c.fractal==='julia'&&Number.isInteger(c.juliaPower)&&c.juliaPower>=2&&c.juliaPower<=10);
  function parameters(c){
    if(!supports(c))return null;
    const p=c.fractal==='joukowski'?(c.fk?.joukowski?.c||{re:-1,im:0}):c.seed;
    return {family:c.fractal==='joukowski'?'joukowski':'polynomial',degree:c.fractal==='joukowski'?(c.fk?.joukowski?.n||1):c.juliaPower||2,cr:Number(p.re),ci:Number(p.im)};
  }
  function polynomialPower(x,y,d,out){
    let a=x,b=y;
    for(let k=1;k<d;k++){const t=a*x-b*y;b=a*y+b*x;a=t;}
    out[0]=a;out[1]=b;
  }
  // Adapters define the map, derivative modulus, critical seeds, certified escape
  // region and observation landmarks. A new family supplies these, not new layers.
  const ADAPTERS={
    polynomial:p=>{
      const bound=Math.max(2,Math.hypot(p.cr,p.ci)+1);
      return {seeds:[[0,0]],pole:false,far:bound,escape:(x,y)=>x*x+y*y>bound*bound,
        step(x,y,out){polynomialPower(x,y,p.degree,out);out[0]+=p.cr;out[1]+=p.ci;},
        derivative:(x,y)=>p.degree*Math.pow(Math.hypot(x,y),p.degree-1),
        critical:(x,y)=>x*x+y*y<=.15*.15};
    },
    joukowski:p=>{
      const a=Math.hypot(p.cr,p.ci),ux=a?p.cr/a:0,uy=a?p.ci/a:0,n=p.degree||1;
      if(n>1){
        const far=Math.max(2,a+2), roots=Array.from({length:2*n},(_,k)=>[Math.cos(Math.PI*k/n),Math.sin(Math.PI*k/n)]), power=[0,0];
        function evaluate(x,y){polynomialPower(x,y,n,power);return Math.hypot(...power);}
        return {seeds:[roots[0],roots[1]],pole:true,far,escape:(x,y)=>Math.hypot(x,y)>far,
          step(x,y,out){evaluate(x,y);const [u,v]=power,r=Math.hypot(u,v);out[0]=u+(u/r)/r+p.cr;out[1]=v-(v/r)/r+p.ci;},
          derivative(x,y){const r=evaluate(x,y),[u,v]=power;return n*Math.hypot(u-(u/r)/r,v+(v/r)/r)/Math.hypot(x,y);},
          critical:(x,y)=>roots.some(([u,v])=>(x-u)**2+(y-v)**2<=.15*.15)};
      }
      return {seeds:[[1,0],[-1,0]],pole:true,far:4,
        // Project onto c. Beyond 2/|c|, the reciprocal term has modulus
        // < |c|/2 and the projection grows by at least |c|/2 every step.
        // For c=0, each real half-plane |Re z|>1 is invariant with |z|→∞.
        escape:(x,y)=>a?x*ux+y*uy>2/a:Math.abs(x)>1,
        step(x,y,out){const s=Math.max(Math.abs(x),Math.abs(y)),u=x/s,v=y/s,d=u*u+v*v;out[0]=x+(u/d)/s+p.cr;out[1]=y-(v/d)/s+p.ci;},
        derivative:(x,y)=>{const r=x*x+y*y;if(!r)return Infinity;return Math.hypot(1-(x*x-y*y)/(r*r),2*x*y/(r*r));},
        critical:(x,y)=>(Math.abs(x)-1)**2+y*y<=.15*.15};
    }
  };
  const finite=(x,y)=>Number.isFinite(x)&&Number.isFinite(y);
  function prepare(p){
    if(!p||!ADAPTERS[p.family]||!finite(p.cr,p.ci))return null;
    const a=ADAPTERS[p.family](p),cycles=[],z=[0,0];
    // Brent-style recurrence search on each marked critical orbit, followed by
    // primitive closure and an attracting multiplier check. Not seeing a cycle
    // is NOT evidence of escape or nonexistence.
    for(const seed of a.seeds){
      let [x,y]=seed,rx=x,ry=y,span=1,lag=0;
      for(let n=0;n<8192;n++){
        if(!finite(x,y)||a.escape(x,y)||a.pole&&x===0&&y===0)break;
        if(n&&lag>0&&lag<=256&&Math.hypot(x-rx,y-ry)<1e-12){
          const points=[],startX=x,startY=y;let logMu=0,u=x,v=y;
          for(let k=1;k<=lag;k++){
            points.push([u,v]);logMu+=Math.log(a.derivative(u,v));a.step(u,v,z);u=z[0];v=z[1];
            if(!finite(u,v))break;
            if(Math.hypot(u-startX,v-startY)<1e-11){
              if(logMu<Math.log(.999999)&&!cycles.some(c=>c.points.some(q=>Math.hypot(q[0]-x,q[1]-y)<1e-8)))cycles.push({points:points.slice(),period:k,multiplier:Math.exp(logMu)});
              break;
            }
          }
          if(cycles.some(c=>c.points.some(q=>Math.hypot(q[0]-x,q[1]-y)<1e-8)))break;
        }
        if(lag===span){rx=x;ry=y;span*=2;lag=0;}
        a.step(x,y,z);x=z[0];y=z[1];lag++;
      }
    }
    return {params:p,cycles,far:a.far,pole:a.pole};
  }
  // A single numeric sampler writes four uint16 fields per pixel: destination,
  // journey, decision step (budget if unresolved), and finite cycle index + 1.
  // Only pin inspection allocates an event list.
  function sampler(spec){
    const a=ADAPTERS[spec.params.family](spec.params),z=[0,0],cycles=spec.cycles;
    const far=a.far, far2=far*far;
    function sample(x,y,limit,out,offset=0,detail=false){
      let dest=0,route=0,n=0,cycle=0,region=0,first=0,second=0,last=0,count=0,visits=0,exact=false;
      const events=detail?[]:null;
      for(;n<=limit;n++){
        if(!finite(x,y)){dest=3;break;}
        const r2=x*x+y*y;
        const next=a.pole&&x===0&&y===0?4:a.pole&&r2<=.04?2:a.critical(x,y)?1:r2>=far2?3:0;
        if(next&&next!==region){if(next!==last){if(!count)first=next;if(count===1)second=next;last=next;count++;}visits++;if(next===4)exact=true;if(events&&events.length<32)events.push({region:labels[next],step:n});}
        region=next;
        if(next===4){if(n<limit){dest=2;n++;}break;}
        if(a.escape(x,y)){dest=2;break;}
        for(let j=0;j<cycles.length&&!cycle;j++){
          const c=cycles[j];
          for(const q of c.points){const dx=x-q[0],dy=y-q[1];if(dx*dx+dy*dy<=1e-14){cycle=j+1;break;}}
        }
        if(cycle){dest=1;break;}
        if(n===limit)break;
        a.step(x,y,z);x=z[0];y=z[1];
      }
      route=exact?9:count===0?0:count===1?first:count===2&&first===1&&last===3?4:count===2&&first===3&&last===1?5:count===2&&first===2&&last===3?6:count===2&&first===3&&last===2?7:count===3&&first===2&&second===3&&last===1?10:count===3&&first===3&&second===2&&last===3?11:count===3&&first===1&&second===2&&last===3?12:8;
      out[offset]=dest;out[offset+1]=route;out[offset+2]=n;out[offset+3]=cycle;
      if(events)return {destination:dest,journey:route,step:n,cycle:cycle?cycles[cycle-1]:null,events,eventCount:visits};
    }
    return {sample};
  }
  let cachedKey='',cached=null;
  function forConfig(c){const p=parameters(c);if(!p)return null;const key=JSON.stringify(p);if(key!==cachedKey){cached=prepare(p);cachedKey=key;}return cached;}
  function inspect(spec,x,y,limit){return sampler(spec).sample(x,y,limit,new Uint16Array(4),0,true);}
  function describe(q){
    const d=DEST[q.destination][1]+(q.cycle?' · period '+q.cycle.period:'');
    return d+' · '+(q.destination===0?'budget '+q.step:'step '+q.step)+' · '+JOURNEY[q.journey][1]+(q.events.length?' ('+q.events.map(e=>e.region+' @ '+e.step).join(' → ')+(q.eventCount>q.events.length?' → …':'')+')':'');
  }
  function packed(hex){const n=parseInt(hex.slice(1),16);return (0xff000000|((n&255)<<16)|(n&0xff00)|(n>>>16))>>>0;}
  const dc=DEST.map(q=>packed(q[0])),jc=JOURNEY.map(q=>packed(q[0]));
  const cycleColors=['#38cfa4','#f0b34b','#bf8cf2','#60bcd0','#f2a6c0'];
  const cycleColor=index=>cycleColors[index%cycleColors.length];
  function destinationEntries(spec){
    if(spec.cycles.length<=1)return DEST.slice();
    return [DEST[0],...spec.cycles.map((c,i)=>[cycleColor(i),'Finite cycle '+(i+1)+' · period '+c.period]),DEST[2],DEST[3]];
  }
  function colorize(data,mode,limit,lut,out,spec){
    const logMax=Math.log1p(Math.max(1,limit));
    for(let i=0,j=0;i<data.length;i+=4,j++){
      const d=data[i];out[j]=mode==='orbitDestination'?(d===1&&spec?.cycles.length>1?packed(cycleColor(data[i+3]-1)):dc[d]):mode==='orbitJourney'?(d===3?dc[3]:jc[data[i+1]]):d===0||d===3?dc[d]:lut[Math.min(1023,Math.round(1023*Math.log1p(data[i+2])/logMax))];
    }
    return out;
  }
  scope.OrbitHistory={MODES,isMode,supports,parameters,prepare,forConfig,sampler,inspect,describe,colorize,destinationEntries,DEST,JOURNEY};
}
installOrbitHistory(typeof self!=='undefined'?self:globalThis);
if(typeof module!=='undefined')module.exports=globalThis.OrbitHistory;
