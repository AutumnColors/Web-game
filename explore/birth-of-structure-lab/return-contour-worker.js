'use strict';
importScripts('return-contour-math.js?v=1');
self.onmessage=({data})=>{const result=ReturnContourMath.contours(data);self.postMessage(result,[result.real.buffer,result.imag.buffer]);};
