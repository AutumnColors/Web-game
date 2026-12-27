'use strict';
importScripts('family-kernels.js?v=poly-1','return-contour-math.js?v=2');
self.onmessage=({data})=>{const result=ReturnContourMath.contours(data,FamilyKernels.kernel.familyIterate);self.postMessage(result,[result.real.buffer,result.imag.buffer]);};
