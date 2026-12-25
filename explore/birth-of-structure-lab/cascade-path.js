// Paths for the Path Finder: saved cascades (δ seeds the center search) and cascades discovered by the Attachment Finder.
// α sets the Julia lens scale.
(function(root,factory){
 if(typeof module==='object')module.exports=factory(require('../../shared/universality/return-field.js'),require('../../shared/universality/attachment-finder.js'));
 else root.CascadePath=factory(root.UniversalityReturnField,root.AttachmentFinder);
})(globalThis,function(F,A){
'use strict';
const {C,add,sub,scale,abs,div,mul,powInt,isFinite:finite}=F.complex;
const mix=(a,b,t)=>add(a,scale(sub(b,a),t));
function choices(saved,d,extra=[]){
 const estimates=extra.filter(p=>p.d===d).map(p=>({
  id:'estimated-'+d+'-'+p.m,criticalDegree:d,repetition:p.m,
  levels:{max:5},specimens:[{c:{value:p.limit}}],alpha:{value:p.alpha},delta:{value:p.delta},
  centers:p.centers.slice(0,6)
 }));
 return F.buildRegistry(saved).classes.filter(k=>k.criticalDegree===d&&k.basePeriod===1&&
  [k.alpha.value,k.delta.value].every(x=>finite(x)&&abs(x)>1)&&finite(k.specimens[0].c.value)).concat(estimates);
}
// Attachment between two known centers, by the shared joint solver. side = ±1 picks the rotation number ±1/m.
function attachment(a,b,d,m,side){
 const target=m===2?C(-1):C(Math.cos(2*Math.PI/m),side*Math.sin(2*Math.PI/m));
 const gap=abs(sub(b.c,a.c)),inside=c=>!(abs(sub(c,a.c))>gap),accept=c=>abs(sub(c,a.c))<gap&&abs(sub(c,b.c))<gap;
 for(const fraction of [.55,.35,.7]){
  const c=mix(a.c,b.c,fraction);let z=C(0);
  for(let j=0;j<a.N;j++)z=add(powInt(z,d),c);
  const s=A.solveMultiplier(z,c,d,a.N,target,{inside,accept});
  if(s)return s.c;
 }
 return null;
}
function build(cls,start=0){
 const limit=cls.specimens[0].c.value,d=cls.criticalDegree,m=cls.repetition;
 const {rows,failure}=cls.centers?{rows:cls.centers.map((c,n)=>({c,n,N:m**n}))}:F.cascadeCenters(cls,limit,{levels:cls.levels.max});
 if(failure)throw Error(failure);
 const points=[],side=cls.centers?1:Math.sign(limit.im);
 function push(c,kind,label,n){
  const last=points.at(-1);
  points.push({c,kind,label,n,length:last?last.length+abs(sub(c,last.c)):0});
 }
 for(const a of rows.slice(start)){
  push(a.c,'center','Period '+a.N+' center',a.n);
  const b=rows[a.n+1];
  if(b){
   const c=attachment(a,b,d,m,side);
   if(c)push(c,'fork',a.N+' → '+b.N+' bifurcation',a.n+.5);
  }
 }
 const last=points.at(-1),tail=sub(limit,last.c);
 push(limit,'limit','Accumulation · library estimate',last.n+1);
 push(add(limit,scale(tail,4)),'beyond','Straight extension',last.n+2);
 return {points,cls,rows,limit:points.length-2,stop:points.length-2,source:'library',
  constants:{classId:cls.id,evidence:'route',alpha:{value:cls.alpha.value,source:'library'},delta:{value:cls.delta.value,source:'library'}}};
}
// The saved route with multiplier m that starts at this component, if there is one: {cls, start}.
function savedRoute(options,component,m){
 for(const cls of options){
  if(cls.repetition!==m||cls.criticalDegree!==component.degree)continue;
  for(let n=0,N=1;n<cls.levels.max;n++,N*=m){
   if(N!==component.period)continue;
   const rows=cls.centers?cls.centers.map(c=>({c})):F.cascadeCenters(cls,cls.specimens[0].c.value,{levels:n}).rows;
   if(rows[n]&&abs(sub(rows[n].c,component.center))<1e-9)return {cls,start:n};
  }
 }
 return null;
}
// Is a discovered path the continuation of a saved route? True when its first center is a saved center reached with the same
// multiplier and the path keeps the branch that created it, or when its first two centers are both on the route; and every
// further center the two have in common agrees. This compares components, not scaling constants. Returns {cls, level} or null.
function routeIdentity(options,result){
 const {degree:d,multiplier:m,centers,periods,steps}=result;
 for(const cls of options){
  if(cls.criticalDegree!==d||cls.repetition!==m)continue;
  for(let n=0,N=1;n<=cls.levels.max;n++,N*=m){
   if(N!==periods[0])continue;
   const rows=cls.centers?cls.centers.map(c=>({c,valid:true})):F.cascadeCenters(cls,cls.specimens[0].c.value,{levels:Math.max(n+1,cls.levels.max)}).rows;
   const saved=i=>rows[n+i]?.valid?rows[n+i].c:null,on=i=>!!centers[i]&&!!saved(i)&&abs(sub(saved(i),centers[i]))<1e-9;
   if(!centers.every((c,i)=>!saved(i)||on(i)))continue;
   if(on(0)&&(on(1)||n>0&&!saved(1)&&steps[0]?.selection?.rule==='incoming'))return {cls,level:n};
  }
 }
 return null;
}
/* α and δ of a discovered path, each with its own source: 'library', 'measured' or 'unavailable'.
   Library values need the class to be established: by route identity, or by a reliable measured α and δ that both agree with
   it. δ alone never decides, and a reliable measured α that disagrees overrules route identity. */
function scalingConstants(result,options){
 const {degree:d,multiplier:m,accumulation:e}=result,stable=e?.status==='estimated',near=(x,y,t)=>abs(sub(x,y))<t*abs(y);
 const measured={alpha:stable&&e.alpha?e.alpha:null,delta:stable?e.delta:null};
 const identity=routeIdentity(options,result);
 let cls=null,evidence=null;
 if(identity&&(!measured.alpha||near(identity.cls.alpha.value,measured.alpha,.02))){cls=identity.cls;evidence='route';}
 else if(measured.alpha){cls=options.find(k=>k.criticalDegree===d&&k.repetition===m&&near(k.delta.value,measured.delta,.01)&&near(k.alpha.value,measured.alpha,.02))||null;evidence=cls&&'measured';}
 const pick=(name,reason)=>cls?{value:cls[name].value,source:'library'}:measured[name]?{value:measured[name],source:'measured'}:{value:null,source:'unavailable',reason};
 return {classId:cls?.id||null,evidence,level:evidence==='route'?identity.level:null,
  alpha:pick('alpha',stable?'its measured ratios did not settle':'no stable accumulation estimate'),delta:pick('delta',e?.reason||'no stable accumulation estimate')};
}
// A discovered cascade as a path. Segments follow the computed internal rays: out of the parent to the attachment, then into
// the child.
function fromDiscovery(result,options=[]){
 const {degree:d,multiplier:m,centers,periods,steps,accumulation:e}=result,points=[];
 function push(c,kind,label,n,via){
  const last=points.at(-1),line=via?.length>1?via:last?[last.c,c]:[c];
  let length=last?last.length:0;const track=line.map((q,i)=>({c:q,length:i?length+=abs(sub(q,line[i-1])):length}));
  points.push({c,kind,label,n,length,...(last?{track}:{})});
 }
 push(centers[0],'center','Period '+periods[0]+' center',0);
 steps.forEach((s,i)=>{
  push(s.attachment,'fork',periods[i]+' → '+periods[i+1]+' attachment · '+s.rotation.k+'/'+m,i+.5,[...s.ray.slice(0,-1),s.attachment]);
  push(centers[i+1],'center','Period '+periods[i+1]+' center',i+1,[s.attachment,...s.childRay.slice(1,-1),centers[i+1]]);
 });
 const stable=e?.status==='estimated';
 const constants=scalingConstants(result,options),alpha=constants.alpha.value;
 const g=centers.length,ratio=g>2?abs(sub(centers[g-2],centers[g-3]))/abs(sub(centers[g-1],centers[g-2])):0;
 // without a δ the camera still needs a step: the last gap ratio. It is not reported as δ.
 const delta=constants.delta.value||C(ratio>1.2?ratio:m*m);
 const unit=!alpha||periods[0]===1?C(1):stable?div(e.returnScale,e.limit):powInt(alpha,-constants.level);
 const cls={criticalDegree:d,repetition:m,levels:{max:Math.max(1,steps.length)},alpha:{value:alpha},delta:{value:delta}};
 const path={points,cls,rows:centers.map((c,n)=>({c,n,N:periods[n]})),limit:null,stop:points.length-1,source:'discovered',constants,
  width:g>1?Math.min(3.2,6*abs(sub(centers[1],centers[0]))):3.2,juliaUnit:unit};
 if(stable){
  const tail=sub(e.limit,centers[g-1]);
  push(e.limit,'limit','Accumulation · numerical estimate',steps.length+1);path.limit=path.stop=points.length-1;
  push(add(e.limit,scale(tail,4)),'beyond','Straight extension',steps.length+2);
 }
 return path;
}
function sample(path,t){
 const p=path.points,i=Math.floor(t),a=p[i],b=p[i+1];
 if(i===t)return a;
 const f=t-i,length=a.length+f*(b.length-a.length);
 let c=mix(a.c,b.c,f);
 if(b.track?.length>2){
  let k=1;while(k<b.track.length-1&&b.track[k].length<length)k++;
  const q=b.track[k-1],r=b.track[k];c=r.length>q.length?mix(q.c,r.c,(length-q.length)/(r.length-q.length)):r.c;
 }
 return {c,length,n:a.n+f*(b.n-a.n),label:i===path.limit?'Straight extension':'Between landmarks'};
}
function position(path,key,x){
 const pts=path.points,i=pts.findIndex(p=>p[key]>=x);
 if(i<0)return pts.length-1;
 if(!i)return 0;
 const a=pts[i-1][key];
 return i-1+(x-a)/(pts[i][key]-a);
}
return {attachment,choices,build,savedRoute,routeIdentity,scalingConstants,fromDiscovery,sample,position};
});
