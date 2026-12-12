'use strict';
(()=>{
const F=window.FareyArithmetic,$=id=>document.getElementById(id);
let pair=F.initial(),history=[],timer=null,fieldKey='',mode=0;
const field=$('field'),overlay=$('markers'),ctx=field.getContext('2d'),o=overlay.getContext('2d'),W=field.width,H=field.height;
const fmt=x=>x.toPrecision(7),root=F.rootOf;
function camera(){
 if($('camera').value==='all')return {x:-.65,y:0,w:3.3};
 const points=[root(pair[0]),root(pair[1]),root(F.add(...pair))];
 if(mode)points.push(F.point(F.limit(mode)));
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
 else{const v=Math.max(0,n+1-Math.log2(Math.log(Math.sqrt(aa+bb)))),t=Math.min(1,Math.log1p(v)/Math.log1p(max));d[ix]=25+160*t*t;d[ix+1]=40+137*t;d[ix+2]=65+105*t;}
 d[ix+3]=255;
 }}
 ctx.putImageData(image,0,0);
}
function draw(){
 const c=camera();drawField(c);o.clearRect(0,0,W,H);
 const xy=([x,y])=>[W/2+(x-c.x)*W/c.w,H/2-(y-c.y)*W/c.w];
 const angles=pair.map(F.fraction).sort((a,b)=>a-b);
 o.beginPath();for(let i=0;i<=120;i++){const p=xy(F.point(angles[0]+(angles[1]-angles[0])*i/120));if(i)o.lineTo(...p);else o.moveTo(...p);}
 o.strokeStyle='#e7eefcaa';o.setLineDash([5,5]);o.lineWidth=1.5;o.stroke();o.setLineDash([]);
 function marker(p,col,label,dx,dy,cross=false){
 const [x,y]=xy(p);if(x<0||x>W||y<0||y>H)return;
 o.strokeStyle=col;o.fillStyle=col;o.lineWidth=2;o.beginPath();
 if(cross){o.moveTo(x-5,y);o.lineTo(x+5,y);o.moveTo(x,y-5);o.lineTo(x,y+5);}else{o.arc(x,y,6,0,Math.PI*2);}
 o.stroke();
 o.font='bold 16px monospace';o.textAlign='left';const tw=o.measureText(label).width;
 const tx=Math.max(3,Math.min(W-tw-4,x+dx)),ty=Math.max(18,Math.min(H-5,y+dy));o.strokeStyle='#0b1422';o.lineWidth=4;o.strokeText(label,tx,ty);o.fillText(label,tx,ty);
 }
 if(mode)marker(F.point(F.limit(mode)),'#ffffff','limit',10,30,true);
 marker(root(F.add(...pair)),'#8befbc',F.text(F.add(...pair)),10,-10);
 marker(root(pair[1]),'#72bcff','B '+F.text(pair[1]),10,16);
 marker(root(pair[0]),'#ffbf62','A '+F.text(pair[0]),10,-20);
}
function pause(){if(timer!==null)clearInterval(timer);timer=null;$('play').textContent='Play';}
function reset(){pause();mode=+$('mode').value;pair=mode?F.seed(mode):F.initial();history=[{pair,op:'Start'}];$('camera').value=mode?'follow':'all';update();}
function push(next,op){if(!next){pause();return false;}pair=next;history.push({pair,op});update();return true;}
function manual(op){pause();push(F.apply(pair,op),op);}
function next(){return push(F.generation(pair,mode),'S → '+('T'.repeat(mode)));}
function update(){
 const [a,b]=pair,m=F.add(a,b),d=F.distance(root(a),root(b));
 $('a').textContent=F.text(a);$('b').textContent=F.text(b);$('med').textContent=F.text(m);
 $('det').textContent=F.det(pair)+' (|det| = 1)';$('gap').textContent=fmt(F.gap(pair));$('distance').textContent=fmt(d);$('ratio').textContent=fmt(a[1]/b[1]);
 $('limit').textContent=mode?fmt(F.limit(mode))+' / '+fmt(1/F.limit(mode)):'Manual';
 const prev=history.length>1?history.at(-2).pair:null;
 $('contraction').textContent=prev&&d>1e-15?fmt(F.distance(root(prev[0]),root(prev[1]))/d):'—';
 $('status').textContent=history.at(-1).op+' · step '+(history.length-1)+' · '+(history.at(-1).op==='S'?'same two physical roots; labels exchanged.':'Farey neighbors; green mediant lies between their lifted angles.');
 $('replay').style.display=mode?'flex':'none';$('replay').hidden=!mode;
 $('undo').disabled=history.length<2;$('T').disabled=!!mode||!F.apply(pair,'T');$('S').disabled=!!mode;$('next').disabled=!mode||!F.generation(pair,mode);$('play').disabled=$('next').disabled;
 if($('play').disabled)pause();
 const [x,y]=root(a);$('native').href='./#f=mandelbrot&x='+x+'&y='+y+'&w='+Math.max(.000001,Math.min(.12,camera().w))+'&m=escape&it=1400&pc='+x+','+y;
 $('history').replaceChildren(...history.map((h,i)=>{const tr=document.createElement('tr');for(const v of [i,F.text(h.pair[0]),F.text(h.pair[1]),h.op]){const td=document.createElement('td');td.textContent=v;tr.append(td);}return tr;}).reverse());
 draw();
}
$('T').onclick=()=>manual('T');$('S').onclick=()=>manual('S');$('undo').onclick=()=>{pause();if(history.length>1){history.pop();pair=history.at(-1).pair;update();}};
$('mode').onchange=reset;$('reset').onclick=reset;$('camera').onchange=update;
$('next').onclick=()=>{pause();next();};$('play').onclick=()=>{if(timer!==null){pause();return;}if(next()&&!$('next').disabled){timer=setInterval(()=>{if(!next())pause();},1100);$('play').textContent='Pause';}};
reset();
})();
