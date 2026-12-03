importScripts('corn-outer-function.js?v=5');
const C=self.CornOuterFunction;
self.onmessage=e=>{const {id,kind,d,Z,width,recipe,stage,field,W,H,view,maxS}=e.data;try{
 if(kind==='trace'){const g={...d,S:new Float64Array(d.W*d.H),T:new Uint16Array(d.W*d.H)};
 for(let j=0;j<d.H;j++)for(let i=0;i<d.W;i++){const k=j*d.W+i,v=C.orbit(C.chartToZ(d,[(i+.5)/d.W,(j+.5)/d.H]),d.c,d.maxIt,d.radius,false);g.S[k]=v.sensitivity??0;g.T[k]=v.escaped?v.iterations:65535;}
 const tr=C.cascadePaths(g,C.chartAnchors(d,Z),width,k=>self.postMessage({id,progress:k}));let m=null,error='';if(tr.complete){try{m=C.build(d,tr);m.recipe.traceDiagnostics=tr.diagnostics;m.recipe.traceMethod=tr.method;}catch(e){error=e.message}}else error=Object.values(tr.errors).join('; ');self.postMessage({id,partial:tr,recipe:m?.recipe,report:m?C.seamReport(m):null,error});return;}
 if(kind==='render'){const m=C.fromRecipe(recipe),s=recipe.source,buf=new Uint8ClampedArray(W*H*4);let hits=0,overlap=0,unresolved=0;
 for(let j=0;j<H;j++)for(let i=0;i<W;i++){const q=[view.cx+((i+.5)*view.w/W-view.w/2-view.pan[0])/view.sx,view.cy+((j+.5)*view.h/H-view.h/2-view.pan[1])/view.sy],a=m.lookup(q,stage),k=4*(j*W+i);buf[k+3]=255;if(!a.length)continue;hits++;if(a.length>1)overlap++;const p=a[(i+j)%a.length];if(field==='pieces'){buf.set([[62,129,191],[180,83,145],[67,143,88]][p.region],k);continue;}const v=C.orbit(p.z,s.c,s.maxIt,s.radius,field==='potential');if(!v.escaped){unresolved++;continue;}let t=field==='potential'?.20+.60*(.5+.5*Math.cos(2*Math.PI*v.log2Potential)):Math.sqrt(Math.max(0,Math.min(1,field==='escape'?v.iterations/s.maxIt:v.sensitivity/maxS)));if(!Number.isFinite(t))t=0;buf[k]=Math.round(145*t);buf[k+1]=Math.round(245*t);buf[k+2]=Math.round(175*t);}
 self.postMessage({id,W,H,buf,hits,overlap,unresolved},[buf.buffer]);}
 }catch(err){self.postMessage({id,error:err.message});}};
