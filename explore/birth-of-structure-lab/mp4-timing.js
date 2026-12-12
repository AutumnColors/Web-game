(function(root){
'use strict';
// Export on an artificial constant-rate clock, independent of capture/render time.
function plan(imageCount,intervalMs){
 if(!Number.isSafeInteger(imageCount)||imageCount<1||!Number.isFinite(intervalMs)||intervalMs<=0)throw Error('Invalid image timing');
 const fps=24,framesPerImage=Math.max(1,Math.round(intervalMs*fps/1000)),frameCount=imageCount*framesPerImage;
 const time=i=>Math.round(i*1000000/fps);
 function frame(i){if(!Number.isSafeInteger(i)||i<0||i>=frameCount)throw Error('Invalid frame index');return {image:Math.floor(i/framesPerImage),timestamp:time(i),duration:time(i+1)-time(i)};}
 return {fps,framesPerImage,frameCount,durationUs:time(frameCount),frame};
}
const api={plan};if(typeof module!=='undefined')module.exports=api;else root.Mp4Timing=api;
})(typeof globalThis!=='undefined'?globalThis:this);
