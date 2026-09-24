import {createServer} from 'vite';
import {chromium} from '@playwright/test';
import {mkdir,writeFile} from 'node:fs/promises';
const server=await createServer({server:{host:'127.0.0.1',port:0,hmr:false}});await server.listen();
let browser;
try{
 browser=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM_PATH||undefined,args:['--enable-unsafe-swiftshader','--use-angle=swiftshader','--disable-dev-shm-usage']});
 const errors=[],page=await browser.newPage({viewport:{width:640,height:480}});page.setDefaultTimeout(120000);page.on('pageerror',e=>errors.push(e.message));page.on('console',m=>{if(m.type()==='error'){console.error(m.text());if(/THREE.WebGLProgram|GL_INVALID/.test(m.text()))errors.push(m.text());}});
 await page.goto(`http://127.0.0.1:${server.httpServer.address().port}/?test&bake`);await page.waitForFunction(()=>window.__kh?.view);
 await page.evaluate(async()=>{window.__kh.view.update=()=>{};await window.__kh.view.lightmapReady;});
 await mkdir('public/lightmaps',{recursive:true});
 for(let f=0;f<4;f++){
  const result=await page.evaluate(async f=>{const {bakeLightmap}=await import('/src/lightmaps.js'),v=window.__kh.view;return {image:await bakeLightmap(v.renderer,v.lightmapLayouts[f],v.ceilingLamps.filter(l=>l.f===f)),charts:v.lightmapLayouts[f].charts.length,height:v.lightmapLayouts[f].height};},f);
  if(errors.length)throw new Error(errors.join('\n'));
  const bytes=Buffer.from(result.image.split(',')[1],'base64');await writeFile(`public/lightmaps/floor-${f}.png`,bytes);console.log(`Floor ${f+1}: ${result.charts} charts, ${result.height}/2048 atlas rows, ${Math.round(bytes.length/1024)} KiB`);
 }
}finally{await browser?.close();await server.close();}
