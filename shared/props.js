// Simple footprints in local X/Z, matching the boxes drawn in View.prop().
// Desk and accompanying chair are separate so empty space stays walkable.
const desk=[{x:0,z:0,w:1.7,d:.85},{x:0,z:-.85,w:.6,d:.55},{x:0,z:-1.1,w:.6,d:.09}];
export function propFootprints(kind){
 if(['desk','table','tools','workbench'].includes(kind))return desk;
 if(kind==='reception')return [{x:0,z:0,w:2.2,d:.85},...desk.slice(1)];
 if(['rack','shelf','cabinet','ups','panel'].includes(kind))return [{x:0,z:0,w:1.2,d:.9}];
 if(kind==='chair')return [{x:0,z:0,w:.65,d:.6},{x:0,z:.27,w:.65,d:.1}];
 if(kind==='plant')return [{x:0,z:0,w:.5,d:.5}];
 if(kind==='vending')return [{x:0,z:0,w:1.3,d:.8}];
 if(kind==='sofa')return [{x:0,z:0,w:1.9,d:.82}];
 if(kind==='bench')return [{x:0,z:0,w:1.55,d:.58}];
 if(kind==='locker')return [{x:0,z:0,w:1.45,d:.58}];
 if(kind==='trolley')return [{x:0,z:0,w:1.1,d:.65}];
 if(kind==='water')return [{x:0,z:0,w:.58,d:.58}];
 if(kind==='console')return [{x:0,z:0,w:1.45,d:.7}];
 if(kind==='toilet')return [{x:0,z:0,w:.6,d:.8},{x:0,z:.28,w:.65,d:.2}];
 if(kind==='basin')return [{x:0,z:0,w:.8,d:.6}];
 if(kind==='printer')return [{x:0,z:0,w:.9,d:.85}];
 return [{x:0,z:0,w:1,d:1}];
}
