'use strict';
/* The resolver as the Lab builds it (lab.js), for Node tests. The three rules that live in browser-only files are read from their source,
   so a change there is tested and not copied. */
const fs=require('node:fs'), path=require('node:path'), read=f=>fs.readFileSync(path.join(__dirname,f),'utf8');
const G=require('./geometry.js'), families=require('./family-kernels.js'), orbitHistory=require('./orbit-history.js'), fibonacciReturn=require('./return-map-fibonacci.js'), {MAX_DEGREE}=require('./periodic-cycles-math.js');
const line=(file,start)=>{ const t=read(file), i=t.indexOf(start); if(i<0||t.indexOf(start,i+1)>=0)throw Error(file+': '+start); return t.slice(i,t.indexOf('\n',i)); };
const value=(file,name)=>new Function(line(file,'const '+name+'=')+';return '+name+';')();
const deps=()=>({layerAllowed:G.layerAllowed,isGeometry:f=>Object.hasOwn(G.GEOMETRIC,f),coordinateMode:value('engine.js','coordinateMode'),coordinateSpaceSupported:value('engine.js','coordinateSpaceSupported'),orbitHistory,fibonacciReturn,families,returnMapLayers:value('lab.js','RETURN_MAP_LAYERS'),maxCycleDegree:()=>MAX_DEGREE,renormalization:require('./renormalization-adapters.js').capability,feigenbaumCenter:require('./feigenbaum-directions.js').center});
// every layer the viewer can name: engine.js, the exponential and the family kernels, and orbit history
const modes=()=>[...new Set([...read('engine.js').matchAll(/\{\s*v:'(\w+)',\s*t:/g)].map(m=>m[1]).concat(families.MODES.map(m=>m.v),orbitHistory.MODES.map(m=>m.v),['none','firstReturn','construction','sgrad','sdiv','scurl','shess']))];
module.exports={deps,modes,create:()=>require('./capabilities.js').create(deps())};
