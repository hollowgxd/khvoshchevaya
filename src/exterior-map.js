import {EXTERIOR,STREET_PROPS} from '../shared/exterior.js';

// The same coordinates as server collision and visible street furniture.
export function drawExteriorMap(canvas,player,fire){
 const c=canvas.getContext('2d'),s=3.9,ox=35,oz=65;
 const x=n=>ox+n*s,z=n=>oz+n*s,b=EXTERIOR.building;
 c.fillStyle='#142720';c.fillRect(0,0,420,420);
 c.fillStyle='#253a31';c.fillRect(x(EXTERIOR.minX),z(EXTERIOR.minZ),(EXTERIOR.maxX-EXTERIOR.minX)*s,(EXTERIOR.maxZ-EXTERIOR.minZ)*s);
 c.fillStyle='#647465';c.fillRect(x(b.minX),z(b.minZ),(b.maxX-b.minX)*s,(b.maxZ-b.minZ)*s);c.fillRect(x(70),z(1),12*s,10*s);
 c.fillStyle='#83927c';for(const p of STREET_PROPS)c.fillRect(x(p.x-p.w/2),z(p.z-p.d/2),p.w*s,p.d*s);
 c.textAlign='center';c.fillStyle='#15271f';c.font='bold 16px monospace';c.fillText('ХВОЩЕВАЯ',x(30),z(22));
 c.strokeStyle='#c8b272';c.lineWidth=2;c.setLineDash([5,4]);c.beginPath();c.moveTo(x(EXTERIOR.exit.x),z(EXTERIOR.exit.z));c.lineTo(x(64),z(51));c.lineTo(x(EXTERIOR.anchor.x),z(EXTERIOR.anchor.z));c.lineTo(x(EXTERIOR.block.x),z(EXTERIOR.block.z));c.stroke();c.setLineDash([]);
 c.font='10px monospace';c.fillStyle='#e7c180';
 for(const [p,label] of [[EXTERIOR.exit,'ВЫХОД'],[EXTERIOR.anchor,fire.anchored?'ЛИНК ✓':'ОПТИКА'],[EXTERIOR.block,'БЛОК']]){c.beginPath();c.arc(x(p.x),z(p.z),3,0,Math.PI*2);c.fill();c.fillText(label,x(p.x),z(p.z)-9);}
 c.fillStyle='#f0e8c8';c.beginPath();c.arc(x(player.x),z(player.z),5,0,Math.PI*2);c.fill();c.strokeStyle='#f0e8c8';c.beginPath();c.moveTo(x(player.x),z(player.z));c.lineTo(x(player.x)-Math.sin(player.yaw||0)*12,z(player.z)-Math.cos(player.yaw||0)*12);c.stroke();
 c.textAlign='left';c.font='11px monospace';c.fillText('Обход здания → окно GPON → трансформатор',12,360);c.fillStyle='#a1ae96';c.fillText('● Вы    - - - Служебный проход',12,382);
}
