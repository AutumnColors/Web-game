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
const scenarios=[make('inside','Through cardioid',.92),make('boundary','Cardioid boundary',1),make('direct','Straight line',null),{schemaVersion:1,id:'survival',title:'Survival of Dynamics',family:'composition',initialState:{iterations:1,zoom:1},segments:[{type:'orbit-time',from:0,to:16,duration:32}]}];
function duration(s){return s.segments.reduce((sum,x)=>sum+x.duration,0)}
function sampleSegment(s,t){switch(s.type){
case 'orbit-time':return [Math.round(lerp(s.from,s.to,t)),0];
case 'linear':return mix(s.from,s.to,t);
case 'cardioid-radial':return card(lerp(...s.radius,t),s.angle);
case 'cardioid-arc':return card(s.radius,lerp(...s.angle,t));
case 'hold':return s.at.slice();
default:throw Error('Unsupported transformation: '+s.type)}}
function sample(s,t){let left=Math.max(0,Math.min(1,t))*duration(s);for(const x of s.segments){if(left<=x.duration)return sampleSegment(x,left/x.duration);left-=x.duration}return sampleSegment(s.segments.at(-1),1)}
const api={scenarios,sample,duration,card,sampleSegment};if(typeof module!=='undefined')module.exports=api;else root.ScenarioEngine=api;
})(typeof globalThis!=='undefined'?globalThis:this);
