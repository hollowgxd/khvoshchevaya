import {WORLD,CELL_X,CELL,FLOOR_HEIGHT} from '../../shared/world.js';
import {writeFileSync} from 'node:fs';
const boxes=[];
for(const [f,floor] of WORLD.floors.entries()){
 boxes.push([3000,2400,f*500-10,21*CELL_X*100,21*CELL*100,20]);
 for(const [z,row] of floor.entries())for(const [x,c] of row.entries())if(c==='#')
 boxes.push([x*CELL_X*100,z*CELL*100,(f+.5)*FLOOR_HEIGHT*100,CELL_X*100,CELL*100,FLOOR_HEIGHT*100]);
}
writeFileSync(new URL('./layout.json',import.meta.url),JSON.stringify({boxes,start:[WORLD.start.x*100,WORLD.start.z*100,105]}));
