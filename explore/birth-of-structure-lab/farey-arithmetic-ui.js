'use strict';
(()=>{
const F=window.FareyArithmetic,$=id=>document.getElementById(id);
let pair=F.initial(),history=[],timer=null,fieldKey='',mode=0,parent=F.main(),stack=[],cache=new Map();
const field=$('field'),overlay=$('markers'),ctx=field.getContext('2d'),o=overlay.getContext('2d'),W=field.width,H=field.height;
const fmt=x=>Number.isFinite(x)?x.toPrecision(7):'—';
function point(theta){if(!cache.has(theta))cache.set(theta,F.ray(parent,theta));return cache.get(theta);}
const root=a=>point(F.fraction(a));
const sep=(a,b)=>a&&b?F.distance(a,b):NaN;
const target=()=>$('target').value==='a'?pair[0]:$('target').value==='b'?pair[1]:F.add(...pair);
function parentControls(){
 const q=target(),valid=q[0]>0&&q[0]<q[1]&&parent.period*q[1]<=F.MAX_PARENT;
 $('U').disabled=!valid;$('up').disabled=!stack.length;
 $('parent-status').textContent=valid?'Enter '+F.text(q)+' → parent period '+parent.period*q[1]+'. Relative fractions stay unchanged.':q[0]===0||q[0]===q[1]?'Choose a nonzero rotation (0/1 and 1/1 are the parent cusp).':'Numerical descent limit: parent period '+F.MAX_PARENT+'.';
}
function enter(){
 pause();const a=target(),child=F.descend(parent,a);
 if(!child){$('parent-status').textContent='Could not verify the selected child numerically. Parent unchanged.';return;}
 stack.push({parent,pair,history,mode,camera:$('camera').value});
 parent=child;cache=new Map();history=[{pair,op:'U · Enter '+F.text(a)}];$('camera').value='parent';update();
}
function ascend(){
 pause();if(!stack.length)return;const s=stack.pop();
 ({parent,pair,history,mode}=s);cache=new Map();$('mode').value=mode;$('camera').value=s.camera;update();
}
function camera(){
 if($('camera').value==='all')return {x:-.65,y:0,w:3.3};
 let points=[root(pair[0]),root(pair[1]),root(F.add(...pair))];
 if(mode)points.push(point(F.limit(mode)));
 if($('camera').value==='parent')points.push(parent.center,parent.cusp,...[.125,.25,.375,.5,.625,.75,.875].map(point));
 points=points.filter(Boolean);if(!points.length)points=[parent.center,parent.cusp];
 const xs=points.map(p=>p[0]),ys=points.map(p=>p[1]),x=(Math.max(...xs)+Math.min(...xs))/2,y=(Math.max(...ys)+Math.min(...ys))/2;
 return {x,y,w:Math.max(1e-8,2.3*(Math.max(...xs)-Math.min(...xs)),2.3*(Math.max(...ys)-Math.min(...ys))*W/H)};
}
function drawField(c){
 const key=[c.x,c.y,c.w].join();if(key===fieldKey)return;fieldKey=key;
 const image=ctx.createImageData(W,H),d=image.data,scale=c.w/W,max=Math.min(1800,Math.max(160,Math.round(160+140*Math.log10(3.3/c.w))));
 for(let py=0;py<H;py++){const y=c.y+(H/2-py-.5)*scale,y2=y*y;
 for(let px=0;px<W;px++){const x=c.x+(px+.5-W/2)*scale,ix=4*(py*W+px),u=x-.25,q=u*u+y2;
 let n=0,a=0,b=0,aa=0,bb=0;
 if(q*(q+u)<=.25*y2||(x+1)*(x+1)+y2<=.0625)n=max;
 else while(n<max&&aa+bb<=4){b=2*a*b+y;a=aa-bb+x;aa=a*a;bb=b*b;n++;}
 if(n===max){d[ix]=9;d[ix+1]=17;d[ix+2]=27;}
 else{const v=Math.max(0,n+1-Math.log2(Math.log(Math.sqrt(aa+bb)))),t=Math.min(1,Math.log1p(v)/Math.log1p(max));d[ix]=Math.round(225-145*t);d[ix+1]=Math.round(239-105*t);d[ix+2]=Math.round(250-25*t);}
 d[ix+3]=255;
 }}
 ctx.putImageData(image,0,0);
}
function draw(){
 const c=camera();drawField(c);o.clearRect(0,0,W,H);
 const xy=([x,y])=>[W/2+(x-c.x)*W/c.w,H/2-(y-c.y)*W/c.w];
 const angles=pair.map(F.fraction).sort((a,b)=>a-b);
 o.beginPath();let connected=false;const samples=parent.period<=2?120:32;for(let i=0;i<=samples;i++){const c=point(angles[0]+(angles[1]-angles[0])*i/samples);if(!c){connected=false;continue;}const p=xy(c);if(connected)o.lineTo(...p);else o.moveTo(...p);connected=true;}
 o.strokeStyle='#e7eefcaa';o.setLineDash([5,5]);o.lineWidth=1.5;o.stroke();o.setLineDash([]);
 function marker(p,col,label,dx,dy,cross=false){
 if(!p)return;const [x,y]=xy(p);if(x<0||x>W||y<0||y>H)return;
 o.strokeStyle=col;o.fillStyle=col;o.lineWidth=2;o.beginPath();
 if(cross){o.moveTo(x-5,y);o.lineTo(x+5,y);o.moveTo(x,y-5);o.lineTo(x,y+5);}else{o.arc(x,y,6,0,Math.PI*2);}
 o.stroke();
 o.font='bold 16px monospace';o.textAlign='left';const tw=o.measureText(label).width;
 const tx=Math.max(3,Math.min(W-tw-4,x+dx)),ty=Math.max(18,Math.min(H-5,y+dy));o.strokeStyle='#0b1422';o.lineWidth=4;o.strokeText(label,tx,ty);o.fillText(label,tx,ty);
 }
 if(mode)marker(point(F.limit(mode)),'#ffffff','limit',10,30,true);
 marker(root(F.add(...pair)),'#8befbc',F.text(F.add(...pair)),10,-10);
 marker(root(pair[1]),'#72bcff','B '+F.text(pair[1]),10,16);
 marker(root(pair[0]),'#ffbf62','A '+F.text(pair[0]),10,-20);
}
function pause(){if(timer!==null)clearInterval(timer);timer=null;$('play').textContent='Play';}
function reset(){pause();mode=+$('mode').value;pair=mode?F.seed(mode):F.initial();history=[{pair,op:'Start'}];$('camera').value=mode?'follow':parent.period===1?'all':'parent';update();}
function push(next,op){if(!next){pause();return false;}pair=next;history.push({pair,op});update();return true;}
function manual(op){pause();push(F.apply(pair,op),op);}
function next(){return push(F.generation(pair,mode),'S → '+('T'.repeat(mode)));}
function update(){
 const [a,b]=pair,m=F.add(a,b),d=sep(root(a),root(b));
 $('a').textContent=F.text(a);$('b').textContent=F.text(b);$('med').textContent=F.text(m);
 $('parent').textContent=parent.period===1?'Main cardioid · P = 1':parent.period===2?'Basilica · P = 2':'Period '+parent.period+' · P = '+parent.period;
 $('path').textContent='1'+(parent.path.length?' → '+parent.path.join(' → '):'')+' · center '+fmt(parent.center[0])+' , '+fmt(parent.center[1]);
 for(const [id,r] of [['a',a],['b',b],['med',m]])$(id+'-period').textContent=r[1]===1?'Parent cusp':'Period '+(parent.period*r[1]);
 parentControls();
 $('det').textContent=F.det(pair)+' (|det| = 1)';$('gap').textContent=fmt(F.gap(pair));$('distance').textContent=fmt(d);$('ratio').textContent=fmt(a[1]/b[1]);
 $('limit').textContent=mode?fmt(F.limit(mode))+' / '+fmt(1/F.limit(mode)):'Manual';
 const prev=history.length>1?history.at(-2).pair:null;
 $('contraction').textContent=prev&&d>1e-15?fmt(sep(root(prev[0]),root(prev[1]))/d):'—';
 const op=history.at(-1).op,missing=[root(a),root(b),root(m)].some(p=>!p);
 $('status').textContent=op+' · step '+(history.length-1)+' · '+(missing?'Some attachment coordinates could not be resolved numerically.':op==='S'?'same two physical roots; labels exchanged.':op.startsWith('U')?'New parent clock; the relative angles are unchanged.':'Farey neighbors; green mediant lies between their lifted angles.');
 $('replay').style.display=mode?'flex':'none';$('replay').hidden=!mode;
 $('undo').disabled=history.length<2;$('T').disabled=!!mode||!F.apply(pair,'T');$('S').disabled=!!mode;$('next').disabled=!mode||!F.generation(pair,mode);$('play').disabled=$('next').disabled;
 if($('play').disabled)pause();
 const location=root(a);
 if(location){const [x,y]=location;$('native').href='./#f=mandelbrot&x='+x+'&y='+y+'&w='+Math.max(.000001,Math.min(.12,camera().w))+'&m=escape&it=1400&pc='+x+','+y;}else $('native').removeAttribute('href');
 $('history').replaceChildren(...history.map((h,i)=>{const tr=document.createElement('tr');for(const v of [i,F.text(h.pair[0]),F.text(h.pair[1]),h.op]){const td=document.createElement('td');td.textContent=v;tr.append(td);}return tr;}).reverse());
 draw();
}
$('target').onchange=parentControls;$('U').onclick=enter;$('up').onclick=ascend;$('T').onclick=()=>manual('T');$('S').onclick=()=>manual('S');$('undo').onclick=()=>{pause();if(history.length>1){history.pop();pair=history.at(-1).pair;update();}};
$('mode').onchange=reset;$('reset').onclick=reset;$('camera').onchange=update;
$('next').onclick=()=>{pause();next();};$('play').onclick=()=>{if(timer!==null){pause();return;}if(next()&&!$('next').disabled){timer=setInterval(()=>{if(!next())pause();},1100);$('play').textContent='Pause';}};
reset();
})();
