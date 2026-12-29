const test=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs');
const source=fs.readFileSync(process.env.LAB_ENGINE||__dirname+'/engine.js','utf8');
const part=source.slice(source.indexOf('const OVERSCAN=1.3;'),source.indexOf('function renderHome()'));
function harness(){
 const context={OrbitHistory:require('./orbit-history.js'),window:{LabTimeClock:require('./time-clock.js'),LabTimeMeasurement:require('./time-measurement.js')},performance:{now:()=>0}};
 vm.createContext(context);
 vm.runInContext(`
 let cfg={fractal:'mandelbrot',mode:'escape',stopMode:'outward',iter:0},eng={kind:0,pw:2},view={w:3},Wd=16,Hd=16,back=false;
 let cur={id:1,maxIt:64,passes:[{}]},base={job:1,pass:0},under=null,job=1,queue=[],dirty=false,needDraw=false,lastStart=0,lastMin=8,boost=2,roughMs=150;
 let ridgePlaybackRange=null,lastRidgeRange=null,stats=null,infoOpen=false,dispatch=[],writes=0;
 const PASSES=[8,3,1],CAP=40000;
 const needD=()=>false,settled=()=>!dirty,engMsg=()=>({}),itFor=()=>400,cmp=()=>false,distanceActive=()=>false;
 function newLayer(v,W,H,maxIt){return {W,H,maxIt,left:H,rng:{}}}
 function strips(L,v,tag,extra,e){queue.push({tag,...extra,W:L.W,rows:L.H,y0row:0,maxIt:L.maxIt,kind:0,R2:4,or:0,oi:0,exr:0,exi:0,eyr:0,eyi:0})}
 function fill(L,m){L.left-=m.rows;L.minN=m.minN;L.T=m.T}
 function pump(){dispatch.push(...queue);queue=[]}
 function paintLayer(){} function measure(){return {}} function writeHash(){writes++}
 `+part,context);
 return {run:s=>vm.runInContext(s,context),api:context.window.labTime};
}
test('live job path dispatches exact nonzero horizon and bypasses worker at zero',()=>{
 const {run,api}=harness();assert.equal(api.begin(),true);
 api.request(2);run('startJob()');assert.equal(run('dispatch.every(m=>m.maxIt===2)'),true);
 const stale=run('dispatch[2]');api.request(0);run('startJob()');
 assert.equal(api.state().rendered,0);assert.equal(run('dispatch.length'),3);
 assert.equal(run('base.T.every(t=>t===65535)'),true);
 run('mainStrip('+JSON.stringify(stale)+')');assert.equal(api.state().rendered,0);
 assert.equal(run('lastMin'),8);assert.equal(run('boost'),2);assert.equal(run('writes'),0);
 api.end();run('startJob()');assert.equal(run('cur.maxIt'),400);assert.equal(run('cfg.iter'),0);
});
test('camera change exits clock rather than mutating legacy configuration',()=>{
 const {run,api}=harness();api.begin();api.request(5);run('view.w=2; timeCheck()');
 assert.equal(api.state(),null);assert.equal(run('cfg.iter'),0);assert.equal(run('dirty'),true);
});

test('orbit decision time is a base layer, not a native-time clock session',()=>{
 const {run,api}=harness();
 for(const mode of ['orbitDestination','orbitJourney','orbitTime']){
   run('cfg={...cfg,fractal:"julia",mode:'+JSON.stringify(mode)+'};eng={kind:1,pw:2}');
   assert.equal(api.supported(),false);assert.equal(api.begin(),false);
 }
 run('cfg.mode="escape"');
 assert.equal(api.supported(),true);assert.equal(api.begin(),true);
 run('cfg.mode="orbitTime";timeCheck()');assert.equal(api.state(),null);
 assert.equal(run('dirty'),true);assert.equal(run('cfg.iter'),0);
});
