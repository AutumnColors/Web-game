// Rebuild the periods 1–6 with the actual Universal Lab center and worker code.
// No dependencies except Node. Pairs are the finite, exact characteristic-ray catalog for n<=6.
const fs=require('node:fs'),vm=require('node:vm'),zlib=require('node:zlib'),path=require('node:path');
const {kneading,tree,planarEmbedding}=require('./combinatorial-math.cjs');
const here=__dirname, source=fs.readFileSync(path.join(here,'../birth-of-structure-lab/engine.js'),'utf8');
let frame;
const ctx=vm.createContext({postMessage:x=>{frame=x;}});
vm.runInContext(source.split('const WORKER_SRC=`')[1].split('`;')[0],ctx);
vm.runInContext(source.slice(source.indexOf('function centreOf('),source.indexOf('// the mathematical universe:')),ctx);
const palette=vm.runInNewContext(source.slice(source.indexOf('function ramp('),source.indexOf('/* ---------- configuration'))+'\nPALETTES.classic.cyc',{BLACK:0xff000000});
const catalog=[
 [1,[0],'Circle',[]],
 [2,[1,2],'Basilica',[{parentPeriod:1,rotation:'1/2'}]],
 [3,[1,2],'Rabbit',[{parentPeriod:1,rotation:'1/3'}]],
 [3,[3,4],'Airplane',[]],
 [3,[5,6],'Anti-Rabbit',[{parentPeriod:1,rotation:'2/3'}]],
 [4,[1,2],'Quarter-turn satellite',[{parentPeriod:1,rotation:'1/4'}]],
 [4,[3,4],'Primitive tripod (upper)',[]],
 [4,[6,9],'Double Basilica',[{parentPeriod:1,rotation:'1/2'},{parentPeriod:2,rotation:'1/2'}]],
 [4,[7,8],'Primitive real period 4',[]],
 [4,[11,12],'Primitive tripod (lower)',[]],
 [4,[13,14],'Three-quarter-turn satellite',[{parentPeriod:1,rotation:'3/4'}]],
 [5,[1,2],'One-fifth satellite',[{parentPeriod:1,rotation:'1/5'}]],
 [5,[3,4],'Four-arm primitive (upper)',[]],
 [5,[5,6],'Tripod 1101 (upper)',[]],
 [5,[7,8],'Tripod 1100 (upper)',[]],
 [5,[9,10],'Two-fifths satellite',[{parentPeriod:1,rotation:'2/5'}]],
 [5,[11,12],'Double tripod (upper)',[]],
 [5,[13,18],'Real period 5 · 1011',[]],
 [5,[14,17],'Real period 5 · 1001',[]],
 [5,[15,16],'Real period 5 · 1000',[]],
 [5,[19,20],'Double tripod (lower)',[]],
 [5,[21,22],'Three-fifths satellite',[{parentPeriod:1,rotation:'3/5'}]],
 [5,[23,24],'Tripod 1100 (lower)',[]],
 [5,[25,26],'Tripod 1101 (lower)',[]],
 [5,[27,28],'Four-arm primitive (lower)',[]],
 [5,[29,30],'Four-fifths satellite',[{parentPeriod:1,rotation:'4/5'}]],
 [6,[1,2],"One-sixth satellite",[{"parentPeriod":1,"rotation":"1/6"}]],
 [6,[3,4],"Primitive period 6 \u00b7 3/63",[]],
 [6,[5,6],"Primitive period 6 \u00b7 5/63",[]],
 [6,[7,8],"Primitive period 6 \u00b7 7/63",[]],
 [6,[10,17],"Doubled Rabbit",[{"parentPeriod":1,"rotation":"1/3"},{"parentPeriod":3,"rotation":"1/2","parentId":"p3-1-2"}]],
 [6,[11,12],"Primitive period 6 \u00b7 11/63",[]],
 [6,[13,14],"Primitive period 6 \u00b7 13/63",[]],
 [6,[15,16],"Primitive period 6 \u00b7 15/63",[]],
 [6,[19,20],"Primitive period 6 \u00b7 19/63",[]],
 [6,[22,25],"Tripled Basilica (Rabbit)",[{"parentPeriod":1,"rotation":"1/2"},{"parentPeriod":2,"rotation":"1/3","parentId":"p2-1-2"}]],
 [6,[23,24],"Primitive period 6 \u00b7 23/63",[]],
 [6,[26,37],"Basilica tuned by Airplane",[{"parentPeriod":1,"rotation":"1/2"},{"parentPeriod":2,"rotation":null,"parentId":"p2-1-2","factorId":"p3-3-4"}]],
 [6,[28,35],"Doubled Airplane",[{"parentPeriod":3,"rotation":"1/2","parentId":"p3-3-4"}]],
 [6,[29,34],"Primitive period 6 \u00b7 29/63",[]],
 [6,[30,33],"Primitive period 6 \u00b7 30/63",[]],
 [6,[31,32],"Primitive period 6 \u00b7 31/63",[]],
 [6,[38,41],"Tripled Basilica (Anti-Rabbit)",[{"parentPeriod":1,"rotation":"1/2"},{"parentPeriod":2,"rotation":"2/3","parentId":"p2-1-2"}]],
 [6,[39,40],"Primitive period 6 \u00b7 39/63",[]],
 [6,[43,44],"Primitive period 6 \u00b7 43/63",[]],
 [6,[46,53],"Doubled Anti-Rabbit",[{"parentPeriod":1,"rotation":"2/3"},{"parentPeriod":3,"rotation":"1/2","parentId":"p3-5-6"}]],
 [6,[47,48],"Primitive period 6 \u00b7 47/63",[]],
 [6,[49,50],"Primitive period 6 \u00b7 49/63",[]],
 [6,[51,52],"Primitive period 6 \u00b7 51/63",[]],
 [6,[55,56],"Primitive period 6 \u00b7 55/63",[]],
 [6,[57,58],"Primitive period 6 \u00b7 57/63",[]],
 [6,[59,60],"Primitive period 6 \u00b7 59/63",[]],
 [6,[61,62],"Five-sixths satellite",[{"parentPeriod":1,"rotation":"5/6"}]]
];
function enumerate(p){
 const roots=[];
 for(let a=-2;a<=.75;a+=.05)for(let b=-1.2;b<=1.21;b+=.05){
  let x=a,y=b;
  for(let i=0;i<80;i++){
   let r=0,s=0,dr=0,di=0;
   for(let k=0;k<p;k++){let t=2*(r*dr-s*di)+1;di=2*(r*di+s*dr);dr=t;t=r*r-s*s+x;s=2*r*s+y;r=t;}
   const d=dr*dr+di*di;if(!Number.isFinite(d)||d===0)break;
   const dx=(r*dr+s*di)/d,dy=(s*dr-r*di)/d;x-=dx;y-=dy;
   if(Math.hypot(dx,dy)<1e-13){
    const center=ctx.centreOf(x,y);if(center?.p===p){
     x=Math.abs(center.cr)<1e-14?0:center.cr;y=Math.abs(center.ci)<1e-14?0:center.ci;
     if(!roots.some(q=>Math.hypot(x-q.re,y-q.im)<1e-8))roots.push({re:x,im:y});
    }break;
   }
  }
 }
 if(roots.length!==[0,1,1,3,6,15,27][p])throw Error('Enumeration incomplete '+p+' '+roots.length);
 return roots;
}
function crc32(buf){let c=0xffffffff;for(const b of buf){c^=b;for(let i=0;i<8;i++)c=(c>>>1)^((c&1)?0xedb88320:0);}return(c^0xffffffff)>>>0;}
function chunk(type,data){const name=Buffer.from(type),len=Buffer.alloc(4),crc=Buffer.alloc(4);len.writeUInt32BE(data.length);crc.writeUInt32BE(crc32(Buffer.concat([name,data])));return Buffer.concat([len,name,data,crc]);}
function picture(c,file){
 const W=480,w=4.2,step=w/W;
 ctx.onmessage({data:{W,rows:W,y0row:0,or:-w/2+step/2,oi:w/2-step/2,exr:step,exi:0,eyr:0,eyi:-step,maxIt:800,kind:1,pw:2,kr:c.re,ki:c.im,R2:16,stopMode:'outward'}});
 const raw=Buffer.alloc(W*(1+3*W));for(let y=0;y<W;y++)for(let x=0;x<W;x++){
  const i=y*W+x,mu=frame.T[i]+frame.F[i]+.5288,col=frame.T[i]===65535?0:palette[((Math.sqrt(Math.max(mu,0))*90)|0)&1023],j=y*(1+3*W)+1+x*3;
  raw[j]=col&255;raw[j+1]=(col>>>8)&255;raw[j+2]=(col>>>16)&255;
 }
 const ihdr=Buffer.alloc(13);ihdr.writeUInt32BE(W,0);ihdr.writeUInt32BE(W,4);ihdr[8]=8;ihdr[9]=2;
 fs.writeFileSync(file,Buffer.concat([Buffer.from([137,80,78,71,13,10,26,10]),chunk('IHDR',ihdr),chunk('IDAT',zlib.deflateSync(raw)),chunk('IEND',Buffer.alloc(0))]));
}
const roots=Object.fromEntries([1,2,3,4,5,6].map(p=>[p,enumerate(p)]));
const records=[],used=new Set();fs.mkdirSync(path.join(here,'combinatorial-images'),{recursive:true});
for(const [period,rays,title,ancestry] of catalog){
 const denominator=2**period-1;
 const raySamples=period===1?[]:rays.map(a=>ctx.parameterInverse(1e-5,2*Math.PI*a/denominator));
 if(raySamples.some(q=>!q.every(Number.isFinite)))throw Error('Lab ray trace failed');
 let nearest=q=>roots[period].slice().sort((a,b)=>Math.hypot(a.re-q[0],a.im-q[1])-Math.hypot(b.re-q[0],b.im-q[1]))[0];
 const c=period===1?roots[1][0]:nearest(raySamples[0]);
 if(raySamples.some(q=>nearest(q)!==c)||used.has(c))throw Error('Ambiguous ray assignment');
 used.add(c);
 const nu=kneading(rays[0],period);if(rays.some(a=>kneading(a,period)!==nu))throw Error('Kneading mismatch');
 let orbit=[],x=0,y=0;for(let i=0;i<period;i++){orbit.push({re:x,im:y});let t=x*x-y*y+c.re;y=2*x*y+c.im;x=t;}
 const residual=Math.hypot(x,y),minimumEarlier=period===1?null:Math.min(...orbit.slice(1).map(z=>Math.hypot(z.re,z.im)));
 if(residual>1e-10||(minimumEarlier!==null&&minimumEarlier<1e-6))throw Error('Not exact period');
 const id='p'+period+'-'+rays.join('-'),image='combinatorial-images/'+id+'.png';
 const mirror=rays.map(a=>(denominator-a)%denominator).sort((a,b)=>a-b);
 const reflectionId='p'+period+'-'+[rays.join('-'),mirror.join('-')].sort()[0];
 const h=tree(nu),branchCycles=planarEmbedding(h,rays,denominator);
 const planarFamily='p'+period+'-'+nu+':'+branchCycles.map(b=>b.rotation).join(',');
 if(period>=5){const check=rays.map(a=>ctx.parameterInverse(5e-6,2*Math.PI*a/denominator));if(check.some(q=>!q.every(Number.isFinite)||nearest(q)!==c))throw Error('Ray refinement mismatch');}
 records.push({id,title,degree:2,period,c,characteristicRays:{numerators:rays,denominator},binaryWords:period===1?['0']:rays.map(a=>a.toString(2).padStart(period,'0')),kneading:nu,reflectionId,planarFamily,branchCycles,abstractFamily:'p'+period+'-'+nu,tree:h,ancestry,ancestryRoute:period===1?"1":ancestry.length?ancestry.map(a=>a.parentPeriod).join(" → ")+" → "+period:"Primitive "+period,orbit,residual,minimumEarlier,raySamples:raySamples.map(q=>({re:q[0],im:q[1]})),rayPotential:period===1?null:1e-5,image,view:{cx:0,cy:0,w:4.2,a:0},iterations:800,escapeRadius:4});
 picture(c,path.join(here,image));console.log(id,c,nu,residual);
}
fs.writeFileSync(path.join(here,'../../shared/atlas/sources/combinatorial.json'),JSON.stringify({schemaVersion:1,degree:2,periods:[1,2,3,4,5,6],records},null,2)+'\n');
