'use strict';
/* The way back. Opening another plane from the current one (map → Julia set, Julia set → map, Path Finder's Julia player)
   remembers the place that was left; the back arrow and the browser's back button return to it, one place at a time.
   A map reopens at the zoom it was left with, centred on the parameter whose plane was opened.
   In the top window every place is also a browser history entry ({labPlace:n}), so places survive a reload. */
(()=>{
const KEY='lab-places',MAX=50,top=window.parent===window;
let places=[],busy=false,skip=false;
const depth=()=>history.state?.labPlace|0;
function save(){if(top)try{sessionStorage.setItem(KEY,JSON.stringify(places));}catch(e){}}
function mark(n,push){if(top)try{history[push?'pushState':'replaceState']({...history.state,labPlace:n},'');}catch(e){}}
if(top&&depth())try{const old=JSON.parse(sessionStorage.getItem(KEY)||'[]');if(old.length>=depth())places=old.slice(0,depth());}catch(e){}
const changed=()=>window.LabPlaces.onchange?.();

/* Call before the other plane is applied. `point` is the parameter it belongs to, when leaving a parameter plane. */
function leave(point){
 if(busy||!started||places.length>=MAX)return;
 places.push({config:clone(cfg),camera:{...view},pin:pin?{re:pin.re,im:pin.im}:null,point:point?{re:point.re,im:point.im}:null,lens:!!window.JuliaLens?.open});
 save();mark(places.length,true);changed();
}
/* The newest place is on screen again: forget it, and its history entry. */
function drop(){
 const n=places.length,place=places.pop();save();
 if(top&&depth()===n){skip=true;history.back();}
 changed();return place;
}
/* A control of its own already went back (Path Finder's "Return to parameter map"). */
function returned(){if(!busy&&places.length)drop();}
function show(place){
 busy=true;
 try{
  window.birthStopExpedition?.();window.birthResetNavigation?.();window.labTime?.end?.();cancelSpatialCameraMotion();
  // an open Path Finder stays open, back at the landmark its Julia player started from
  const path=window.PathViewer?.leaveJulia();
  if(!path){window.closeViewerPanel?.();window.JuliaLens?.clear();}
  const c=clone(place.config),p=place.point,camera={...place.camera};
  if(p&&coordOf(c)==='cartesian'){camera.cx=p.re;camera.cy=p.im;}
  applyConfig(c,camera);
  const q=place.pin;
  if(q){
   pin={re:q.re,im:q.im,d:15,stored:!!ImportantParameters.at(cfg,q),r:classify(q.re,q.im,eng)};
   if(cfg.fractal==='expparam')window.ExponentialUI?.placeAt(q.re,q.im);
   if(place.lens&&!path&&window.JuliaLens?.available())window.JuliaLens.show(pin);
  }
  needDraw=true;writeHash();
 }finally{busy=false;}
}
function back(){if(!places.length)return false;show(drop());return true;}
function reset(){places=[];save();if(depth())mark(0);changed();}
if(top)addEventListener('popstate',e=>{
 if(skip){skip=false;writeHash();return;}
 const n=e.state?.labPlace|0;if(n>=places.length)return;
 const place=places[n];places.length=n;save();changed();show(place);
});
window.LabPlaces={leave,returned,back,reset,get depth(){return places.length;},get first(){return places[0]||null;},onchange:null};
})();
