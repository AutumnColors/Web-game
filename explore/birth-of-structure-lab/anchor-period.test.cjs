'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const s=fs.readFileSync(path.join(__dirname,'birth.js'),'utf8');
const F={cfg:{juliaPower:2}};
const a=new Function('F',s.slice(s.indexOf('function powerXY'),s.indexOf(' const F=window.FractalLab'))+'\n'+s.slice(s.indexOf('function orbit(a,c,p)'),s.indexOf('function advanceAnchor'))+';return {root,findAnchor}')(F);
test('repelling anchor reports the primitive period, not the requested multiple',()=>{
 const c={re:-1,im:0},x=(1+Math.sqrt(5))/2;
 assert.equal(a.root({x,y:0},c,4).p,1);
 assert.equal(a.root({x:-.5,y:Math.sqrt(3)/2},{re:0,im:0},4).p,2);
 assert.equal(a.findAnchor({cx:1,cy:0,w:.1},{re:0,im:0}).p,1);
});
