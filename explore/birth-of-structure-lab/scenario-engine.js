(function(root){
'use strict';
const lerp=(a,b,t)=>a+(b-a)*t, mix=(a,b,t)=>a.map((v,i)=>lerp(v,b[i],t));
const card=(r,a)=>[r*Math.cos(a)/2-r*r*Math.cos(2*a)/4,r*Math.sin(a)/2-r*r*Math.sin(2*a)/4];
const A=[-1.401155189092,0],B=[-.0236411685377,.7836606508052];
const make=(id,title,r)=>({schemaVersion:1,id,title,family:'quadratic',initialState:{iterations:96,zoom:1},segments:r===null?[{type:'linear',from:A,to:B,duration:32}]:[
{type:'linear',from:A,to:card(1,Math.PI),duration:8},
{type:'cardioid-radial',angle:Math.PI,radius:[1,r],duration:1.6},
{type:'cardioid-arc',radius:r,angle:[Math.PI,2*Math.PI/3],duration:12.8},
{type:'cardioid-radial',angle:2*Math.PI/3,radius:[r,1],duration:1.6},
{type:'linear',from:card(1,2*Math.PI/3),to:B,duration:8}]});
// Rational approximants to 1/phi, followed by the irrational limit.
// Each checkpoint is an actual quadratic parameter, not an interpolated fraction.
function fibonacciFrames(){
 const frames=[];let p=1,q=2;
 const golden=(Math.sqrt(5)-1)/2, distance=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
 const neutral=t=>card(1,2*Math.PI*t);
 while(q<=987){const rotation=p/q,d=distance(neutral(rotation),neutral(q/(p+q)));frames.push(fibonacciFrame(rotation,p,q,localRadius(rotation,d),d));[p,q]=[q,p+q];}
 const d=distance(neutral(golden),neutral(frames.at(-1).rotation));
 frames.push(fibonacciFrame(golden,null,null,localRadius(golden,d),d));frames.push(fibonacciFrame(golden,null,null,1,d));return frames;
}
// Match a Euclidean parameter-space offset to 5% of the local root spacing.
// Cap the outward multiplier at the original 1.001 so early flowers do not become more disturbed.
function localRadius(rotation,spacing){
 const a=2*Math.PI*rotation,c=card(1,a),target=.05*spacing;
 const distance=r=>{const p=card(r,a);return Math.hypot(p[0]-c[0],p[1]-c[1]);};
 let lo=1,hi=1.001;if(distance(hi)<=target)return hi;
 for(let i=0;i<48;i++){const mid=(lo+hi)/2;if(distance(mid)<target)lo=mid;else hi=mid;}
 return (lo+hi)/2;
}
function fibonacciFrame(rotation,p,q,r=1.001,spacing=null){
 const a=2*Math.PI*rotation,at=card(r,a),fixed=[r*Math.cos(a)/2,r*Math.sin(a)/2];
 return {p,q,rotation,r,at,fixed,spacing,disturbance:Math.hypot(...at.map((v,i)=>v-card(1,a)[i])),width:1.25*Math.min(1,Math.sqrt(34/(q||987))),iterations:r===1||q&&q<13?4000:40000};
}
const fibFrames=fibonacciFrames();
const fibonacci={schemaVersion:1,id:'fibonacci-flowers',title:'Fibonacci · Birth of the Golden Flower',family:'quadratic',initialState:{iterations:4000,zoom:1},frames:fibFrames,segments:fibFrames.slice(1).map(f=>({type:'hold',at:f.at,duration:3}))};
const scenarios=[make('inside','Through cardioid',.92),make('boundary','Cardioid boundary',1),make('direct','Straight line',null),{schemaVersion:1,id:'survival',title:'Survival of Dynamics',family:'composition',initialState:{iterations:1,zoom:1},segments:[{type:'orbit-time',from:0,to:16,duration:32}]},fibonacci];
function duration(s){return s.segments.reduce((sum,x)=>sum+x.duration,0)}
function sampleSegment(s,t){switch(s.type){
case 'orbit-time':return [Math.round(lerp(s.from,s.to,t)),0];
case 'linear':return mix(s.from,s.to,t);
case 'cardioid-radial':return card(lerp(...s.radius,t),s.angle);
case 'cardioid-arc':return card(s.radius,lerp(...s.angle,t));
case 'hold':return s.at.slice();
default:throw Error('Unsupported transformation: '+s.type)}}
function sample(s,t){if(s.frames)return s.frames[Math.round(Math.max(0,Math.min(1,t))*(s.frames.length-1))].at.slice();let left=Math.max(0,Math.min(1,t))*duration(s);for(const x of s.segments){if(left<=x.duration)return sampleSegment(x,left/x.duration);left-=x.duration}return sampleSegment(s.segments.at(-1),1)}
const api={scenarios,sample,duration,card,sampleSegment};if(typeof module!=='undefined')module.exports=api;else root.ScenarioEngine=api;
})(typeof globalThis!=='undefined'?globalThis:this);
