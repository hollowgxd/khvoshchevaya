import {chromium} from '@playwright/test';
import {readFile} from 'node:fs/promises';
// Region pixel statistics for lift-shaft screenshots (void detector).
// Usage: CHROMIUM_PATH=... node tests/shot-stats.mjs <png> [x0,y0,x1,y1=<label>] ...
// With no region args, prints a fixed grid (center / bands).
const args=process.argv.slice(2);
const regions=[];
for(const a of args){
 const m=a.match(/^(\d+),(\d+),(\d+),(\d+)=(.+)$/);
 if(m)regions.push({x0:+m[1],y0:+m[2],x1:+m[3],y1:+m[4],label:m[5]});
}
const files=args.filter(a=>!a.match(/^(\d+),(\d+),(\d+),(\d+)=/));
const browser=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM_PATH||undefined,args:['--enable-unsafe-swiftshader','--use-angle=swiftshader','--disable-dev-shm-usage']});
const page=await browser.newPage();
for(const path of files){
 const bytes=await readFile(path);
 await page.goto('data:text/html,<canvas></canvas>');
 const result=await page.evaluate(async ({b64,regions})=>{
  const img=new Image();
  await new Promise((ok,bad)=>{img.onload=ok;img.onerror=bad;img.src='data:image/png;base64,'+b64;});
  const c=document.createElement('canvas');c.width=img.width;c.height=img.height;
  const g=c.getContext('2d');g.drawImage(img,0,0);
  const d=g.getImageData(0,0,img.width,img.height).data;
  const w=img.width,h=img.height;
  const region=(x0,y0,x1,y1)=>{
   x0=Math.max(0,x0|0);y0=Math.max(0,y0|0);x1=Math.min(w,x1|0);y1=Math.min(h,y1|0);
   let n=0,sum=0,dark=0,lit=0,magenta=0;
   for(let y=y0;y<y1;y++)for(let x=x0;x<x1;x++){
    const o=(y*w+x)*4,v=(d[o]+d[o+1]+d[o+2])/3;
    n++;sum+=v;if(v<16)dark++;if(v>48)lit++;if(d[o]>150&&d[o+2]>150&&d[o+1]<100)magenta++;
   }
   const mean=n?sum/n:0;
   return {mean:+mean.toFixed(1),voidPct:+(n?100*dark/n:0).toFixed(1),litPct:+(n?100*lit/n:0).toFixed(1),magentaPct:+(n?100*magenta/n:0).toFixed(2)};
  };
  const out={size:`${w}x${h}`};
  if(regions.length){for(const r of regions)out[r.label]=region(r.x0,r.y0,r.x1,r.y1);}
  else{
   out.center=region(w/3,h/3,2*w/3,2*h/3);
   out.upperBand=region(0,h/3,w,h/2);
   out.midBand=region(0,h/2,w,3*h/4);
   out.topStrip=region(0,0,w,h/6);
  }
  return out;
 },{b64:bytes.toString('base64'),regions});
 console.log(path);
 for(const [k,v] of Object.entries(result))console.log(' ',k,k==='size'?v:JSON.stringify(v));
}
await browser.close();
