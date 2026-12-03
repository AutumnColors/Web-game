/* Corn Valley LR assembly. Geometry is measured in the native (angle, log-radius)
 * chart, not the complex plane. No ellipse fit changes the source or the maps. */
(function(root,factory){const C=factory();if(typeof module==='object'&&module.exports)module.exports=C;else root.CornLRAssembly=C;})(globalThis,function(){
'use strict';
const stages=['Four anchors','Trace sensitivity','Cut three regions','Reflect / exchange','Match LR scale','Align inner stems','Join along LR','Test the geometry'];
const add=(a,b)=>[a[0]+b[0],a[1]+b[1]],sub=(a,b)=>[a[0]-b[0],a[1]-b[1]],mul=(a,k)=>[a[0]*k,a[1]*k],dot=(a,b)=>a[0]*b[0]+a[1]*b[1],norm=a=>Math.hypot(...a),perp=a=>[-a[1],a[0]],unit=a=>mul(a,1/norm(a)),clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
const native=(d,p)=>[p[0]*d.angleSpan,p[1]*d.logSpan],chart=(d,p)=>[p[0]/d.angleSpan,p[1]/d.logSpan];
function frame(d,A){const L=native(d,A.L),R=native(d,A.R),T=native(d,A.T),M=mul(add(L,R),.5),a=norm(sub(R,L))/2;if(!(a>1e-9))throw Error('L and R must be distinct');const e=unit(sub(R,L)),n0=perp(e),n=mul(n0,dot(sub(T,M),n0)>0?-1:1);if(Math.abs(dot(sub(T,M),n))<1e-9)throw Error('T must not lie on LR');return {M,e,n,a,local:p=>[dot(sub(p,M),e),dot(sub(p,M),n)],world:p=>add(M,add(mul(e,p[0]),mul(n,p[1])))};}
function piece(d,A,F,i,path){
 const T=native(d,A.T),E=native(d,i===0?A.L:A.R),U=native(d,path[0]),edge=sub(E,T),len=norm(edge);if(!(len>1e-9))throw Error('Side attachment edge is too short');
 const e=unit(edge),n0=perp(e),n=mul(n0,dot(sub(U,T),n0)>=0?1:-1),sign=i===0?1:-1,lambda=F.a/len;
 const local=p=>{const v=sub(native(d,p),T);return [sign*dot(v,e),dot(v,n)]};
 const unlocal=p=>chart(d,add(T,add(mul(e,sign*p[0]),mul(n,p[1]))));
 const axis=path.slice().reverse().map(local);let monotone=axis.length>1&&axis.every((p,j)=>j===0||p[1]>axis[j-1][1]+1e-10);
 // A nonmonotone axis is not silently flattened or sorted.
 const shift=y=>{if(!monotone||y<=0)return 0;if(y>=axis.at(-1)[1])return axis.at(-1)[0];let l=0,r=axis.length-1;while(r-l>1){const m=(l+r)>>1;if(axis[m][1]<=y)l=m;else r=m;}const a=axis[l],b=axis[r];return a[0]+(b[0]-a[0])*(y-a[1])/(b[1]-a[1]);};
 const scale=st=>st>=4?lambda:1,offset=st=>st<6?sign*F.a*.20:0;
 const map=(p,st)=>{const [x,y]=local(p),k=scale(st);return [k*(x-(st>=5?shift(y):0))+offset(st),k*y];};
 const inverse=(p,st)=>{const k=scale(st),y=p[1]/k,x=(p[0]-offset(st))/k+(st>=5?shift(y):0);return unlocal([x,y]);};
 return {map,inverse,local,lambda,len,sign,monotone,axis,shift,det:sign*(e[0]*n[1]-e[1]*n[0])};
}
function polygons(A,path){
 const {T,L,R}=A,U=path[0];
 if(!(U[1]<T[1]&&T[1]<L[1]&&T[1]<R[1]&&L[0]<T[0]&&T[0]<R[0]))throw Error('Choose U above T, and L / R below T on opposite sides');
 return [[T,L,R],[[0,0],[U[0],0],...path,L,[L[0],1],[0,1]],[[U[0],0],[1,0],[1,1],[R[0],1],R,...path.slice().reverse()]];
}
// Finite-resolution trough trace in the raw sensitivity field. A guided
// corridor picks locally strong transverse gradient contrast with continuity.
// U is an explicit finite guide, not a demonstrated endpoint at infinity.
function sensitivityTrace(d,A){
 const {W,H,S,T}=d,U=A.U,B=A.T,top=U[1];if(!S||!T||S.length!==W*H||T.length!==W*H)return {points:[U,B],resolved:false,reason:'Raw sensitivity unavailable; straight guide only',firstSupported:1};
 const rows=Math.max(2,Math.min(400,Math.ceil((B[1]-top)*H))),rad=Math.max(4,Math.min(48,Math.round(W*.075))),N=2*rad+1,back=new Int16Array((rows+1)*N),scores=new Float32Array((rows+1)*N);let prev=new Float64Array(N);prev.fill(-Infinity);prev[rad]=0;
 const val=(x,y)=>{if(x<0||x>=W||y<0||y>=H)return null;const k=y*W+x,v=S[k];return T[k]!==65535&&Number.isFinite(v)?v:null;};
 const center=t=>B[0]+(U[0]-B[0])*t;
 for(let j=1;j<=rows;j++){const t=j/rows,y=Math.max(0,Math.min(H-1,Math.floor((B[1]+(top-B[1])*t)*H))),x0=center(t)*W-.5,next=new Float64Array(N);next.fill(-Infinity);
 for(let i=0;i<N;i++){const x=Math.round(x0+i-rad),a=val(x-2,y),b=val(x+2,y),v=val(x,y);if(x<0||x>=W)continue;
 const q=a===null||b===null?0:v===null?0:Math.max(0,Math.min(a,b)-v)/Math.max(1e-9,Math.abs(a-v)+Math.abs(b-v));scores[j*N+i]=q;
 let best=-Infinity,bi=rad;for(let k=Math.max(0,i-3);k<=Math.min(N-1,i+3);k++){const z=prev[k]-.08*Math.abs(i-k);if(z>best){best=z;bi=k;}}
 next[i]=best+q-.10*((i-rad)/rad)**2;back[j*N+i]=bi;
 }prev=next;}
 let i=0;for(let k=1;k<N;k++)if(prev[k]>prev[i])i=k;if(!Number.isFinite(prev[i]))return {points:[U,B],resolved:false,reason:'No continuous path in corridor',firstSupported:1};
 const points=[],supported=[];for(let j=rows;j>0;j--){const t=j/rows;points.push([clamp(center(t)+(i-rad)/W,0,1),B[1]+(top-B[1])*t]);supported.push(scores[j*N+i]>.025);i=back[j*N+i];}points.push(B);supported.push(false);
 const count=supported.filter(Boolean).length,first=supported.indexOf(true);
 return {points,resolved:count/rows>.25,coverage:count/rows,firstSupported:first<0?rows:first,reason:'Traced outward from T; U is the finite window exit (not infinity); dashed portion lacks resolved ridge support'};
}
// Read the original annotated overview in physical chart coordinates.
// Approximate calibration: theta from its 0–90 degree grid; ln r from its
// labelled radial levels. These are editable references, not detected tips.
function referenceAnchors(d){
 if(!d||!Number.isFinite(d.a)||!(d.angleSpan>0&&d.logSpan>0))return null;
 const to=(deg,r)=>{const theta=deg*Math.PI/180,angle=Math.atan2(Math.sin(theta-d.a),Math.cos(theta-d.a));return [angle/d.angleSpan+.5,(d.logOuter-Math.log(r))/d.logSpan];};
 const A={U:to(49.6,Math.exp(d.logOuter)),T:to(57.54,.00292),L:to(51.09,.00160),R:to(59.30,.00144)};
 A.U[1]=0;
 return Object.values(A).every(p=>p.every(x=>Number.isFinite(x)&&x>=0&&x<=1))?A:null;
}
const initial=d=>{const ref=referenceAnchors(d);return {A:ref||{U:[.55,0],T:[.64,.475],L:[.568,.72],R:[.70,.75]},calibrated:!!ref,stage:0,visible:[true,true,true],axes:true,field:true,ellipse:true,potential:false,rays:false,threshold:28,vertical:false};};
function analyze(widths,a,b){const rows=widths.filter(p=>p[0]>=0&&p[0]<=b&&Number.isFinite(p[1]));if(!(a>0&&b>0)||!rows.length)return null;let e=0,wide=0;for(const [y,w] of rows){const ref=a*Math.sqrt(Math.max(0,1-(y/b)**2));e+=(w-ref)**2;wide=Math.max(wide,w-a);}return {rms:Math.sqrt(e/rows.length)/a,bulge:wide/a,rows:rows.length};}
// Measure support from source samples, independent of screen pan, zoom or layers.
function measure(d,m,threshold){
 const {F,pieces,masks}=m,rows=[[],[]],cross=[0,0],overlap=[0,0],total=[0,0],stride=Math.max(1,Math.ceil(Math.sqrt(d.W*d.H/240000)));let b=0;
 for(let j=0;j<d.H;j+=stride)for(let i=0;i<d.W;i+=stride){const k=j*d.W+i,a=4*k;if(d.T?.[k]===65535||Math.max(d.rgba[a],d.rgba[a+1],d.rgba[a+2])<threshold)continue;for(let z=0;z<2;z++){if(masks[z+1][a+3]<128)continue;const p=pieces[z].map([(i+.5)/d.W,(j+.5)/d.H],6);total[z]++;if(p[1]<0){cross[z]++;continue;}if(p[0]*pieces[z].sign<0)overlap[z]++;b=Math.max(b,p[1]);rows[z].push(p);}}
 const bins=80,metrics=rows.map(ps=>{const width=new Float64Array(bins+1);width.fill(NaN);if(!(b>0))return null;for(const [x,y] of ps){const k=Math.min(bins,Math.round(y/b*bins));width[k]=Math.max(Number.isFinite(width[k])?width[k]:0,Math.abs(x));}return analyze(Array.from(width,(v,i)=>[i/bins*b,v]),F.a,b);});
 return {b,metrics,cross,overlap,total,stride};
}
let saved=null,lastKey='';
function open(d){
 if(document.getElementById('corn-lr-assembly'))return;
 if(!(d.W>2&&d.H>2&&d.angleSpan>0&&d.logSpan>0&&d.rgba?.length===4*d.W*d.H))throw Error('A settled rectangular log-polar field is required');
 const key=[d.c,d.a,d.logOuter,d.logSpan,d.angleSpan,d.W,d.H].join(':');if(key!==lastKey){saved=initial(d);lastKey=key;}
 const s=saved,dlg=document.createElement('dialog');dlg.id='corn-lr-assembly';dlg.style.cssText='width:100vw;height:100dvh;max-width:none;max-height:none;box-sizing:border-box;margin:0;border:0;padding:8px;background:#09171d;color:#e2f0e8;font:13px system-ui;overflow:hidden';
 dlg.innerHTML='<div style="height:100%;display:flex;flex-direction:column;gap:6px;min-height:0"><div style="display:flex;justify-content:space-between;align-items:center"><b>LR leaf reconstruction</b><button data-act="close">Close</button></div><div data-title style="font-weight:600"></div><div style="display:flex;gap:4px;flex-wrap:wrap"><button data-act="back">← Back</button><button data-act="next">Next →</button><button data-act="fit">Fit</button><button data-act="minus">−</button><button data-act="plus">+</button><button data-act="layers">Layers</button></div><div data-edit style="display:flex;gap:6px;align-items:center;flex-wrap:wrap"><label>Set <select data-anchor><option>T</option><option>L</option><option>R</option><option value="U">U guide</option></select></label><button data-act="undo">Undo</button><button data-act="reset">Reference points</button><small>Tap T, L and R on the actual leaf ends. U is an outward direction guide.</small></div><div data-layers hidden><label><input type="checkbox" data-vis="0"> Seed</label> <label><input type="checkbox" data-vis="1"> Blue</label> <label><input type="checkbox" data-vis="2"> Pink</label> <label><input type="checkbox" data-opt="axes"> Lines</label> <label><input type="checkbox" data-opt="field"> Field</label> <label><input type="checkbox" data-opt="potential"> Potential levels</label> <label><input type="checkbox" data-opt="rays"> Rays</label> <label><input type="checkbox" data-opt="vertical"> Vertical LR</label> <label><input type="checkbox" data-opt="ellipse"> Ellipse guide</label></div><canvas data-view style="width:100%;flex:1;min-height:0;touch-action:none;display:block;background:#06120f;border-radius:8px"></canvas><label data-thresh hidden>Support brightness <input type="range" min="1" max="160" step="1" data-threshold style="width:55%"><output data-thresh-value></output></label><div data-status style="font-size:11px;min-height:34px;line-height:1.35"></div></div>';
 document.body.append(dlg);const q=x=>dlg.querySelector(x),cv=q('[data-view]'),ctx=cv.getContext('2d'),colors=['#80dda3','#69b5ff','#f3a1d2'];
 for(const el of dlg.querySelectorAll('button,select'))el.style.cssText='background:#14262c;color:inherit;border:1px solid #557078;border-radius:14px;padding:7px 9px;font:12px system-ui';
 let zoom=1,pan=[0,0],view=null,queued=false,closed=false,history=[],pointers=new Map(),moved=false,cache=null,cal=null,diagnostic=null;
 function fit(){zoom=1;pan=[0,0];schedule()}
 function schedule(){if(!queued&&!closed){queued=true;requestAnimationFrame(draw)}}
 function model(){const k=JSON.stringify(s.A);if(cache?.key===k)return cache;const F=frame(d,s.A);polygons(s.A,[s.A.U,s.A.T]);const tr=sensitivityTrace(d,s.A),polys=polygons(s.A,tr.points),pieces=[piece(d,s.A,F,0,tr.points),piece(d,s.A,F,1,tr.points)],masks=polys.map(poly=>{const c=document.createElement('canvas');c.width=d.W;c.height=d.H;const g=c.getContext('2d');g.beginPath();poly.forEach(([x,y],i)=>i?g.lineTo(x*d.W,y*d.H):g.moveTo(x*d.W,y*d.H));g.closePath();g.fill();return g.getImageData(0,0,d.W,d.H).data;});return cache={key:k,F,tr,polys,pieces,masks};}
 function index(p){if(!p||p.some(x=>!Number.isFinite(x)||x<0||x>1))return -1;return Math.min(d.H-1,Math.floor(p[1]*d.H))*d.W+Math.min(d.W-1,Math.floor(p[0]*d.W));}
 function hit(m,p,i){const k=index(p);return k>=0&&m.masks[i][4*k+3]>127?k:-1;}
 function draw(){queued=false;if(closed)return;const rect=cv.getBoundingClientRect(),w=Math.max(32,rect.width),h=Math.max(32,rect.height),ratio=Math.min(1.5,devicePixelRatio||1,680/Math.max(w,h));cv.width=Math.round(w*ratio);cv.height=Math.round(h*ratio);const W=cv.width,H=cv.height,st=s.stage;
 q('[data-title]').textContent=(st+1)+' / '+stages.length+' · '+stages[st];q('[data-edit]').style.display=st<=1?'flex':'none';q('[data-thresh]').hidden=st!==7;q('[data-threshold]').value=s.threshold;q('[data-thresh-value]').textContent=s.threshold;q('[data-act="back"]').disabled=st===0;q('[data-act="next"]').disabled=st===7;
 let m;try{m=model()}catch(e){ctx.fillStyle='#06120f';ctx.fillRect(0,0,W,H);q('[data-status]').textContent=e.message+' · Adjust the marked points on the source.';q('[data-act="next"]').disabled=true;
 if(st<=1){const k=Math.max(1e-9,Math.min((w-18)/d.W,(h-18)/d.H))*zoom,sx=k*d.W/d.angleSpan,sy=k*d.H/d.logSpan;view={x:d.angleSpan/2,y:d.logSpan/2,sx,sy,w,h,source:true};const c=document.createElement('canvas');c.width=d.W;c.height=d.H;c.getContext('2d').putImageData(new ImageData(new Uint8ClampedArray(d.rgba),d.W,d.H),0,0);ctx.setTransform(W/w,0,0,H/h,0,0);const x=(w-d.W*k)/2+pan[0],y=(h-d.H*k)/2+pan[1];ctx.drawImage(c,x,y,d.W*k,d.H*k);for(const [name,p] of Object.entries(s.A)){const a=x+p[0]*d.W*k,b=y+p[1]*d.H*k;ctx.fillStyle='#f5cf69';ctx.beginPath();ctx.arc(a,b,4,0,7);ctx.fill();ctx.font='12px system-ui';ctx.fillText(name,a+7,b-5);}}
 return}
 const {F,tr,polys,pieces}=m,source=st<=2,rotate=p=>s.vertical&&!source?[p[1],-p[0]]:p,unrotate=p=>s.vertical&&!source?[-p[1],p[0]]:p;
 const maps=(p,i)=>source?native(d,p):i===0?F.local(native(d,p)):pieces[i-1].map(p,st);
 const inv=(p,i)=>source?chart(d,p):i===0?chart(d,F.world(p)):pieces[i-1].inverse(p,st);
 let points=source?[[0,0],[d.angleSpan,d.logSpan]]:polys.flatMap((poly,i)=>s.visible[i]?poly.flatMap((p,j)=>{const a=poly[(j+1)%poly.length];return Array.from({length:12},(_,k)=>rotate(maps(add(p,mul(sub(a,p),k/12)),i)));}):[]);
 if(!points.length)points=[[-F.a,0],[F.a,F.a]];const xs=points.map(p=>p[0]),ys=points.map(p=>p[1]),x0=Math.min(...xs),x1=Math.max(...xs),y0=Math.min(...ys),y1=Math.max(...ys),scale=Math.max(1e-9,Math.min((w-18)/Math.max(x1-x0,1e-9),(h-18)/Math.max(y1-y0,1e-9)))*zoom;
 // In source view use the original chart raster aspect, not native-unit stretch.
 const sx=source?Math.max(1e-9,Math.min((w-18)/d.W,(h-18)/d.H))*d.W/d.angleSpan*zoom:scale,sy=source?sx*d.angleSpan/d.W*d.H/d.logSpan:scale;
 view={x:(x0+x1)/2,y:(y0+y1)/2,sx,sy,w,h,source};
 const screen=p=>{const z=rotate(p);return [w/2+pan[0]+(z[0]-view.x)*sx,h/2+pan[1]+(z[1]-view.y)*sy];};
 const world=p=>unrotate([view.x+(p[0]-w/2-pan[0])/sx,view.y+(p[1]-h/2-pan[1])/sy]);
 const im=ctx.createImageData(W,H);
 for(let j=0;j<H;j++)for(let i=0;i<W;i++){const p=world([(i+.5)*w/W,(j+.5)*h/H]),k=4*(j*W+i);let rgb=[6,18,15],hits=0;
 if(st<2){const ix=index(inv(p,0));if(ix>=0&&s.field)rgb=Array.from(d.rgba.subarray(4*ix,4*ix+3));}
 else for(let z=0;z<3;z++){if(!s.visible[z])continue;const v=inv(p,z),ix=hit(m,v,z);if(ix<0)continue;const a=4*ix,b=Math.max(d.rgba[a],d.rgba[a+1],d.rgba[a+2]);
 if(s.field&&(!hits||((i+j)%6<3))){rgb=z===0?Array.from(d.rgba.subarray(a,a+3)):z===1?[Math.round(b*.33),Math.round(b*.72),b]:[b,Math.round(b*.45),Math.round(b*.8)];}hits++;}
 im.data.set([rgb[0],rgb[1],rgb[2],255],k);}
 ctx.putImageData(im,0,0);ctx.setTransform(W/w,0,0,H/h,0,0);
 const line=(ps,col,width=1,dash=[])=>{if(ps.length<2)return;ctx.strokeStyle=col;ctx.lineWidth=width;ctx.setLineDash(dash);ctx.beginPath();ps.forEach((p,i)=>i?ctx.lineTo(...screen(p)):ctx.moveTo(...screen(p)));ctx.stroke();ctx.setLineDash([]);};
 const mark=(p,label,col='#f5cf69')=>{const [x,y]=screen(p);ctx.fillStyle=col;ctx.beginPath();ctx.arc(x,y,4,0,7);ctx.fill();ctx.font='12px system-ui';ctx.fillText(label,x+7,y-5);};
 if(s.axes){if(source){for(const [k,p] of Object.entries(s.A))mark(native(d,k==='U'&&st>=1?tr.points[0]:p),k==='U'?'U (window exit)':k);if(st>=1){const first=tr.firstSupported??0;line(tr.points.slice(0,first+1).map(p=>maps(p,0)),colors[0],1.5,[4,4]);line(tr.points.slice(first).map(p=>maps(p,0)),colors[0],2);}if(st>=2){line([s.A.T,s.A.L].map(p=>maps(p,0)),colors[1],2);line([s.A.T,s.A.R].map(p=>maps(p,0)),colors[2],2);line([s.A.L,s.A.R].map(p=>maps(p,0)),'#f5cf69',2);}}
 else{if(s.visible[0]){line(polys[0].concat([polys[0][0]]).map(p=>maps(p,0)),colors[0],1.5);mark(maps(s.A.T,0),'T');}for(let i=1;i<3;i++)if(s.visible[i]){line(tr.points.map(p=>maps(p,i)),colors[i],2);line([s.A.T,i===1?s.A.L:s.A.R].map(p=>maps(p,i)),colors[i],3);mark(maps(s.A.T,i),st>=6?'':'M'+i,colors[i]);}line([[-F.a,0],[F.a,0]],'#f5cf69',1.5,[4,3]);mark([-F.a,0],'L');mark([F.a,0],'R');mark([0,0],'M');}}
 if((s.potential||s.rays)&&st>=2){try{const C=window.CornPotentialCalibration,M=window.CornReconstruction;if(C&&M&&!cal)cal=C.build(d,M.chartToZ,M.zToChart,typeof bottcherInverse==='function'?bottcherInverse:null);if(cal)for(let i=0;i<3;i++)if(s.visible[i]){const seg=(a,b,c)=>{if(hit(m,a,i)>=0&&hit(m,b,i)>=0)line([maps(a,i),maps(b,i)],c,.8);};if(s.potential)for(const c of cal.contours)for(const [a,b] of c.segments)seg(a,b,'#9aefaa');if(s.rays)for(const ray of cal.rays)for(const p of ray.paths)for(let j=1;j<p.length;j++)seg(p[j-1],p[j],'#ffca76');}}catch(e){/* field remains visible; report layer failure */q('[data-status]').dataset.layerError=e.message;}}
 if(st===7&&(!diagnostic||diagnostic.key!==m.key||diagnostic.threshold!==s.threshold))diagnostic={key:m.key,threshold:s.threshold,...measure(d,m,s.threshold)};const supportMax=st===7?diagnostic.b:0,metrics=st===7?diagnostic.metrics:[],cross=st===7?diagnostic.cross:[],overlaps=st===7?diagnostic.overlap:[];
 if(st===7&&s.ellipse&&supportMax>0){for(const sign of [-1,1])line(Array.from({length:81},(_,i)=>{const t=i/80;return [sign*F.a*Math.sqrt(1-t*t),supportMax*t]}),'#f5cf69',1,[4,4]);}
 const fmt=x=>Number.isFinite(x)?x.toFixed(3):'—',sc=pieces.map(p=>fmt(p.lambda)).join(' / '),bad=pieces.some(p=>!p.monotone);
 const desc=['Set T at the seed tip, L and R at the two lower ends. U guides the outward trace to the upper window edge. '+(s.calibrated?'Reference dots calibrated from the marked overview; verify them.':'Uncalibrated guides: place the three leaf points manually.')+'','Raw sensitivity corridor trace · '+tr.reason+' · ridge support '+(tr.coverage==null?'unavailable':Math.round(tr.coverage*100)+'%')+'.','Three source regions: green seed, blue left and pink right. Straight T–L / T–R cuts are provisional; chart edges clip the outer slices.','Chart isometries orient the two source edges along LR; pink left, blue right. No scale change. Parities '+pieces.map(p=>p.det<0?'reflected':'direct').join(' / ')+'.','Independent similarity scales blue / pink: '+sc+'. Each attachment length is |LR|/2. δ is not assumed to be a spatial scale.','Straighten the traced inner stems with transverse shear only. '+(bad?'Nonmonotone trace: its shear is skipped; no forced axis.':'Both stems align; unequal outer contours retained.'),'Remove the separation. Pink covers LM, blue covers MR; the seed stays fixed. Out-of-side samples are not deleted.','Support-based ellipse test (display brightness threshold, not Julia boundary). RMS blue / pink '+metrics.map(a=>fmt(a?.rms)).join(' / ')+' · outward bulge '+metrics.map(a=>fmt(a?.bulge)).join(' / ')+' · samples crossing LR / inner axis '+cross.reduce((a,b)=>a+b,0)+' / '+overlaps.reduce((a,b)=>a+b,0)+'. Source-sampled diagnostic; no ellipse shaping.'][st];
 q('[data-status]').textContent=desc+(st<=1?' · r range '+Math.exp(d.logOuter-d.logSpan).toExponential(2)+' – '+Math.exp(d.logOuter).toExponential(2):'')+(q('[data-status]').dataset.layerError?' · Potential layer unavailable: '+q('[data-status]').dataset.layerError:'');dlg.dataset.stage=String(st);dlg.dataset.scales=sc;dlg.dataset.stemsAligned=String(!bad);
 }
 const loc=e=>{const b=cv.getBoundingClientRect();return [e.clientX-b.left,e.clientY-b.top]};
 function zoomAt(f,p){if(!view)return;const z=clamp(zoom*f,.25,40),m=z/zoom;pan=[p[0]-view.w/2-(p[0]-view.w/2-pan[0])*m,p[1]-view.h/2-(p[1]-view.h/2-pan[1])*m];zoom=z;schedule();}
 cv.onpointerdown=e=>{cv.setPointerCapture(e.pointerId);pointers.set(e.pointerId,loc(e));moved=pointers.size>1;};
 cv.onpointermove=e=>{if(!pointers.has(e.pointerId))return;const old=pointers.get(e.pointerId),p=loc(e);if(pointers.size===2){const o=[...pointers].find(([id])=>id!==e.pointerId)[1],a=norm(sub(old,o)),b=norm(sub(p,o));if(a>2)zoomAt(b/a,mul(add(p,o),.5));moved=true;}else if(norm(sub(old,p))>2||moved){moved=true;pan=add(pan,sub(p,old));schedule()}pointers.set(e.pointerId,p);};
 cv.onpointerup=e=>{if(!moved&&pointers.size===1&&s.stage<=1&&view){const p=loc(e),v=chart(d,[view.x+(p[0]-view.w/2-pan[0])/view.sx,view.y+(p[1]-view.h/2-pan[1])/view.sy]);if(v.every(x=>x>=0&&x<=1)){history.push(JSON.stringify(s.A));const k=q('[data-anchor]').value;s.A[k]=k==='U'?[v[0],0]:v;schedule();}}pointers.delete(e.pointerId);};cv.onpointercancel=e=>pointers.delete(e.pointerId);cv.onwheel=e=>{e.preventDefault();zoomAt(Math.exp(-e.deltaY*.002),loc(e));};
 const act=(k,f)=>q('[data-act="'+k+'"]').onclick=f;
 act('close',()=>dlg.close());act('back',()=>{s.stage=Math.max(0,s.stage-1);fit()});act('next',()=>{try{model();s.stage=Math.min(7,s.stage+1);fit()}catch(e){q('[data-status]').textContent=e.message}});act('fit',fit);act('plus',()=>view&&zoomAt(1.4,[view.w/2,view.h/2]));act('minus',()=>view&&zoomAt(1/1.4,[view.w/2,view.h/2]));act('layers',()=>q('[data-layers]').hidden=!q('[data-layers]').hidden);act('undo',()=>{if(history.length){s.A=JSON.parse(history.pop());schedule()}});act('reset',()=>{history.push(JSON.stringify(s.A));const v=initial(d);s.A=v.A;s.calibrated=v.calibrated;fit()});
 for(const el of dlg.querySelectorAll('[data-vis]')){el.checked=s.visible[+el.dataset.vis];el.onchange=()=>{s.visible[+el.dataset.vis]=el.checked;schedule()};}for(const el of dlg.querySelectorAll('[data-opt]')){el.checked=s[el.dataset.opt];el.onchange=()=>{s[el.dataset.opt]=el.checked;if(el.dataset.opt==='vertical')fit();else schedule()};}q('[data-threshold]').oninput=e=>{s.threshold=+e.target.value;schedule()};
 const ro=new ResizeObserver(schedule);ro.observe(cv);dlg.addEventListener('close',()=>{closed=true;ro.disconnect();dlg.remove()},{once:true});dlg.showModal();schedule();
}
return {frame,piece,polygons,sensitivityTrace,referenceAnchors,analyze,measure,initial,stages,open};
});
