// Engine-neutral raster renderer. No dependency on Maxwell, orbit iteration or model configuration.
(function(root){'use strict';
function color(value,style,gain=1){if(!Number.isFinite(value))return [5,8,15,255];if(style==='contour-pair')return [[8,12,24,255],[80,223,204,255],[243,170,87,255],[255,255,255,255]][value]||[5,8,15,255];let v=Math.min(1,Math.sqrt(Math.abs(value)*gain)),r=8,g=12,b=24;
 if(style==='signed'){r+=(value>=0?247:25)*v;g+=115*v;b+=(value>=0?30:230)*v}
 else if(style==='gray'){r+=235*v;g+=235*v;b+=225*v}
 else if(style==='cyan'){r+=25*v;g+=220*v;b+=205*v}
 else if(style==='phase'){let a=value;r+=120*(1+Math.cos(a));g+=115*(1+Math.cos(a-2.094));b+=115*(1+Math.cos(a+2.094))}
 else{r+=247*v;g+=190*v;b+=50*v}return [r,g,b,255]}
function paint(canvas,values,{style='gold',gain=1}={}){let ctx=canvas.getContext('2d'),im=ctx.createImageData(canvas.width,canvas.height);for(let i=0;i<values.length;i++)im.data.set(color(values[i],style,gain),i*4);ctx.putImageData(im,0,0)}
function coordinates(camera,w,h,i,j,kind='cartesian'){let x=(i+.5-w/2)*camera.w/w,y=(h/2-j-.5)*camera.w/w;if(kind==='polar'){let angle=(i+.5)/w*2*Math.PI,r=(h-j-.5)/h*camera.w/2;return [camera.cx+r*Math.cos(angle),camera.cy+r*Math.sin(angle)]}if(kind==='logpolar'){let angle=(i+.5)/w*2*Math.PI,r=camera.w/2*Math.exp(-8*(j+.5)/h);return [camera.cx+r*Math.cos(angle),camera.cy+r*Math.sin(angle)]}return [camera.cx+x,camera.cy+y]}
root.FieldRaster={paint,coordinates,color};
})(globalThis);
