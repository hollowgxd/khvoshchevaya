import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {prepareLightmap,attachLightmap,LIGHTMAP_SIZE,LIGHTMAP_INTENSITY} from '../src/lightmaps.js';

test('static boxes receive non-overlapping face charts; moving doors are excluded',()=>{
 const floor=new THREE.Group(),material=new THREE.MeshStandardMaterial(),unit=new THREE.BoxGeometry();
 const desk=new THREE.Mesh(unit,material);desk.scale.set(1.7,.13,.85);floor.add(desk);
 const door=new THREE.Group(),panel=new THREE.Mesh(unit,material);door.add(panel);floor.add(door);
 const layout=prepareLightmap(floor,new Set([door]));assert.deepEqual(layout.meshes,[desk]);assert.equal(layout.charts.length,6);assert.equal(panel.geometry.getAttribute('uv1'),undefined);
 for(const c of layout.charts){assert.ok(c.x>=3&&c.y>=3&&c.x+c.w+3<=LIGHTMAP_SIZE&&c.y+c.h+3<=LIGHTMAP_SIZE);for(const d of layout.charts)if(c!==d)assert.ok(c.x+c.w<=d.x||d.x+d.w<=c.x||c.y+c.h<=d.y||d.y+d.h<=c.y);}
});
test('lightmap material is isolated from dynamic objects sharing its original material',()=>{
 const floor=new THREE.Group(),original=new THREE.MeshStandardMaterial({color:0x778899}),mesh=new THREE.Mesh(new THREE.BoxGeometry(),original);floor.add(mesh);
 const layout=prepareLightmap(floor,new Set()),texture=new THREE.Texture();const materials=attachLightmap(layout,texture);
 assert.equal(original.lightMap,null);assert.notEqual(mesh.material,original);assert.equal(mesh.material.lightMap,texture);assert.equal(texture.channel,1);assert.equal(texture.generateMipmaps,false);assert.equal(materials[0].lightMapIntensity,LIGHTMAP_INTENSITY);
});
