'use strict';
/* Precompute the landing-page and configuration-screen thumbnails of the kernel families.
   Same sampler and colours as the Lab (family-kernels.js), default parameters and default layers.
   Usage: node explore/birth-of-structure-lab/family-thumbs/generate.cjs [--check]
   --check recomputes every picture and fails if a stored PNG differs (thumbnails must follow the mathematics). */
const fs=require('fs'), path=require('path'), zlib=require('zlib');
const FK=require('../family-kernels.js');
const W=320, H=240;
function crc32(buf){ let crc=0xffffffff; for(let n=0;n<buf.length;n++){ let c=(crc^buf[n])&0xff; for(let k=0;k<8;k++) c=c&1?0xedb88320^(c>>>1):c>>>1; crc=(crc>>>8)^c; } return (crc^0xffffffff)>>>0; }
function chunk(type,data){ const len=Buffer.alloc(4); len.writeUInt32BE(data.length); const td=Buffer.concat([Buffer.from(type),data]); const crc=Buffer.alloc(4); crc.writeUInt32BE(crc32(td)); return Buffer.concat([len,td,crc]); }
function png(w,h,u32){
  const raw=Buffer.alloc((w*3+1)*h);
  for(let y=0;y<h;y++){ raw[y*(w*3+1)]=0; for(let x=0;x<w;x++){ const v=u32[y*w+x], o=y*(w*3+1)+1+x*3; raw[o]=v&255; raw[o+1]=(v>>>8)&255; raw[o+2]=(v>>>16)&255; } }
  const ihdr=Buffer.alloc(13); ihdr.writeUInt32BE(w,0); ihdr.writeUInt32BE(h,4); ihdr[8]=8; ihdr[9]=2;
  return Buffer.concat([Buffer.from([137,80,78,71,13,10,26,10]),chunk('IHDR',ihdr),chunk('IDAT',zlib.deflateSync(raw,{level:9})),chunk('IEND',Buffer.alloc(0))]);
}
// fraction of differing pixels between two PNGs written by png() (8-bit RGB, filter 0): last-bit differences of Math
// functions between JavaScript engines may flip a few boundary pixels, so the check allows 0.5 %
function pixels(buf){ let o=8, idat=[]; while(o<buf.length){ const len=buf.readUInt32BE(o), type=buf.toString('ascii',o+4,o+8); if(type==='IDAT') idat.push(buf.subarray(o+8,o+8+len)); o+=12+len; } return zlib.inflateSync(Buffer.concat(idat)); }
function differing(a,b){ const p=pixels(a), q=pixels(b); if(p.length!==q.length) return 1; let n=0; for(let y=0;y<H;y++) for(let x=0;x<W;x++){ const i=y*(W*3+1)+1+x*3; if(p[i]!==q[i]||p[i+1]!==q[i+1]||p[i+2]!==q[i+2]) n++; } return n/(W*H); }
function picture(id){
  const fk=FK.defaults(), home=FK.homeView(id,fk), view={cx:home.cx,cy:home.cy,w:home.w*4/3,a:0};
  return png(W,H,FK.renderTile(id,fk,view,W,H,FK.SPACES[id].defaultLayer,FK.iterations(id,1,1,fk)).colors.o);
}
if(require.main===module){
  const check=process.argv.includes('--check'); let bad=0;
  for(const id of Object.keys(FK.SPACES)){
    const t=Date.now(), file=path.join(__dirname,id+'.png'), buf=picture(id);
    if(check){ const diff=fs.existsSync(file)?differing(fs.readFileSync(file),buf):1; if(diff>0.005) bad++; console.log(id,diff>0.005?'DIFFERS ('+(100*diff).toFixed(2)+'% of pixels)':'up to date'+(diff?' ('+(100*diff).toFixed(3)+'% pixels differ in rounding)':''),Date.now()-t+' ms'); }
    else { fs.writeFileSync(file,buf); console.log(id,buf.length+' bytes',Date.now()-t+' ms'); }
  }
  if(bad) process.exit(1);
}
module.exports={picture,png,W,H};
