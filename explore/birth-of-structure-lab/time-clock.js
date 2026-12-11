/* Native integer observation clock. Deliberately independent of viewer config. */
(function(root,factory){
  const api=factory();
  if(typeof module==='object'&&module.exports)module.exports=api;
  else root.LabTimeClock=api;
})(typeof globalThis!=='undefined'?globalThis:this,function(){
  'use strict';
  const integer=(n,label)=>{
    if(!Number.isSafeInteger(n)||n<0)throw new RangeError(label+' must be a nonnegative safe integer');
    return n;
  };
  function schedule(N,kind=N<=256?'linear':'logarithmic'){
    integer(N,'budget');
    if(kind!=='linear'&&kind!=='logarithmic')throw new RangeError('unsupported schedule');
    const times=[0];
    if(kind==='linear'){for(let t=1;t<N;t++)times.push(t);}
    else for(let t=1;t<N;t*=2)times.push(t);
    if(N>0)times.push(N);
    return times;
  }
  function create(N){
    integer(N,'budget');
    let requested=N, rendered=N, revision=0, pending=false, closed=false;
    const times=Object.freeze(schedule(N));
    function snapshot(){return Object.freeze({budget:N,requested,rendered,revision,pending,closed,times});}
    function request(t){
      if(closed)throw new Error('clock closed');
      integer(t,'time');
      requested=Math.min(N,t); revision++; pending=true;
      return snapshot();
    }
    function settle(id){
      if(closed||!pending||id!==revision)return false;
      rendered=requested;pending=false;return true;
    }
    function step(delta){
      if(delta!==1&&delta!==-1)throw new RangeError('native step must be ±1');
      return request(Math.max(0,Math.min(N,requested+delta)));
    }
    function close(){closed=true;revision++;pending=false;}
    return Object.freeze({snapshot,request,settle,step,close});
  }
  return Object.freeze({schedule,create});
});
