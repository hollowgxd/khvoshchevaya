// Authored room plans. Grid coordinates here become metres in world.js.
// Furnishings face their work area; rotations never depend on coordinate parity.
const N=0,E=Math.PI/2,S=Math.PI,W=-Math.PI/2;
export const FLOOR_ROOMS=[
 [{name:'ПРИЁМКА / СКЛАД',x:4,z:7},{name:'ПРОИЗВОДСТВО / ОТК',x:16,z:7},{name:'УПАКОВКА',x:9,z:13},{name:'КОМПЛЕКТУЮЩИЕ',x:16,z:13}],
 [{name:'БУХГАЛТЕРИЯ',x:4,z:7},{name:'ПЕРЕГОВОРНАЯ',x:16,z:7},{name:'АРХИВ / ДОГОВОРЫ',x:9,z:13},{name:'ПРИЁМНАЯ / МЕРЧ',x:16,z:13}],
 [{name:'РАЗРАБОТКА',x:4,z:7},{name:'СЕРВЕРНАЯ',x:16,z:7},{name:'ЛАБОРАТОРИЯ',x:9,z:13},{name:'ТЕСТИРОВАНИЕ',x:16,z:13}],
 [{name:'ФОТОСТУДИЯ',x:4,z:7},{name:'ПАЯЛЬНАЯ / САША',x:15,z:6},{name:'РЕКВИЗИТ / АРХИВ',x:9,z:13},{name:'БУЗОВАЯ',x:16,z:13}]
];
export function roomPlan(f,wall,door){
 // Two continuous corridor boundaries, with wide openings at the lift axis.
 wall(1,8,19,'x',[3,8,9,10,15]);wall(1,12,19,'x',[3,8,9,10,15]);
 door(4,8);door(16,8);door(4,12);door(16,12);
 // Central north passage reaches the lift without punching holes in rooms.
 wall(8,1,7,'z',[4]);wall(12,1,7,'z',[4]);door(8,5);door(12,5);
 // South service room, long open work rooms and one communicating doorway.
 wall(6,13,7,'z',[3]);door(6,16);
 wall(13,13,7,'z',[2]);door(13,15);
 // Enclosed WC in the service wing; no detached wall fragments.
 wall(1,15,5,'x',[1]);door(2,15);
 if(f===3){wall(16,1,4,'z',[2]);wall(17,4,3,'x');door(16,3);}
}
// All objects fit their own work zone, keeping central corridors clear.
export const ROOM_PROPS=[
 [
 [2,2,'pallet',N],[3,2,'pallet',N],[4,2,'pallet',N],[6,2,'shelf',W],
 [2,4,'pallet',N],[3,4,'pallet',N],[4,4,'pallet',N],[5,4,'palletjack',E],[6,4,'shelf',W],
 [2,5,'pallet',N],[3,5,'pallet',N],[4,5,'pallet',N],[6,6,'shelf',W],
 [5,6,'towerstack',N],[7,6,'shelf',W],[7,2,'chair',N],
 [14,2,'machine',S],[16,2,'machine',S],[18,2,'machine',S],[19,3,'panel',W],
 [14,4,'microscope',N],[15,4,'microscope',N],[16,4,'microscope',N],[17,4,'microscope',N],
 [14,6,'workbench',N],[15,6,'workbench',N],[16,6,'workbench',N],[17,6,'workbench',N],
 [19,6,'trolley',W],[7,11,'reception',N],[12,11,'water',N],
 [2,13,'locker',S],[4,13,'bench',S],
 [7,14,'packing',N],[10,14,'packing',N],[7,17,'pallet',E],[9,19,'pallet',N],[12,18,'shelf',W],
 [15,14,'towerstack',N],[17,14,'towerstack',N],[19,14,'shelf',W],
 [15,17,'pallet',N],[17,16,'palletjack',N],[15,19,'shelf',N],[19,19,'crate',N]
 ],
 [
 [2,2,'cabinet',S],[4,2,'cabinet',S],[6,2,'printer',S],
 [3,4,'accountdesk',N],[4,4,'accountdesk',N],[6,4,'accountdesk',N],[7,4,'accountdesk',N],
 [3,6,'accountdesk',N],[4,6,'accountdesk',N],[6,6,'accountdesk',N],[7,6,'accountdesk',N],
 [14,2,'whiteboard',S],[19,3,'plant',W],[16,4,'meeting',N],[16,6,'meeting',N],[19,6,'water',W],
 [7,11,'reception',S],[12,11,'merch',N],
 [2,13,'locker',S],[4,13,'bench',S],
 [7,14,'cabinet',S],[10,14,'cabinet',S],[12,16,'cabinet',W],[7,18,'shelf',N],[11,18,'packing',N],
 [15,14,'reception',S],[18,14,'merch',S],[15,17,'sofa',N],[18,17,'sofa',W],
 [15,19,'plant',N],[18,19,'vending',N]
 ],
 [
 [2,2,'shelf',S],[5,2,'whiteboard',S],
 [3,4,'devdesk',N],[4,4,'devdesk',N],[6,4,'devdesk',N],[7,4,'devdesk',N],
 [3,6,'devdesk',S],[4,6,'devdesk',S],[6,6,'devdesk',S],[7,6,'devdesk',S],
 [14,2,'rack',S],[16,2,'rack',S],[18,2,'rack',S],
 [14,5,'rack',N],[16,5,'rack',N],[18,4,'rack',N],[19,7,'ups',W],
 [7,11,'water',N],[12,11,'bench',N],
 [2,13,'locker',S],[4,13,'bench',S],
 [7,14,'microscope',S],[10,14,'workbench',S],[7,17,'console',N],[12,18,'shelf',W],
 [15,14,'devdesk',N],[18,14,'devdesk',N],[15,17,'devdesk',S],[18,17,'devdesk',S],
 [15,19,'towerstack',N],[18,19,'shelf',N]
 ],
 [
 [4,2,'backdrop',N],[3,4,'softbox',-Math.PI/6],[4,5,'camera',N],[2,5,'sofa',N],[5,4,'softbox',Math.PI/6],
 [13,2,'shelf',S],[14,4,'workbench',N],[14,6,'trolley',N],
 [7,11,'bench',N],[12,11,'crate',N],
 [2,13,'locker',S],[4,13,'bench',S],
 [7,14,'merch',N],[10,14,'pallet',N],[7,17,'crate',.18],[9,18,'backdrop',S],[12,18,'shelf',W],
 [15,14,'console',N],[18,14,'television',-.2],[15,17,'workbench',N],[18,17,'camera',.4],
 [15,19,'towerstack',N],[17,19,'pallet',N],[19,19,'softbox',W]
 ]
];
