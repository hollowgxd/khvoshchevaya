import {chromium} from '@playwright/test';
import {readFile} from 'node:fs/promises';
// Dump raw pixels at sample points from a PNG.
const browser=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM_PATH||undefined,args:['--enable-unsafe-swiftshader','--use-angle=swiftshader','--disable-dev-shm-usage']});
const page=await browser.newPage();
for(const path of process.argv.slice(2)){
 const bytes=await readFile(path);
 await page.goto('data:text/html,<canvas></canvas>');
 const samples=await page.evaluate(async b64=>{
  const img=new Image();
  await new Promise((ok,bad)=>{img.onload=ok;img.onerror=bad;img.src='data:image/png;base64,'+b64;});
  const c=document.createElement('canvas');c.width=img.width;c.height=img.height;
  const g=c.getContext('2d');g.drawImage(img,0,0);
  const d=g.getImageData(0,0,img.width,img.height).data;
  const at=(x,y)=>{const o=(y*img.width+x)*4;return [d[o],d[o+1],d[o+2]].join(',');};
  const pts=[];
  for(const y of [5,30,120,200,235,240,245,250,300,400,470])for(const x of [160,320,480])pts.push(`${x},${y}:${at(x,y)}`);
  return pts;
 },bytes.toString('base64'));
 console.log(path);
 console.log(' ',samples.join('  '));
}
await browser.close();
