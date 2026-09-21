// Экспорт настоящего Дона из донатского don-model.js (three.js) в GLB.
// Полифиллы браузерных API (canvas, TextureLoader) для работы в Node.

import * as THREE from '/scripts/khvoshchevaya/node_modules/three/build/three.module.js';
import { GLTFExporter } from '/scripts/khvoshchevaya/node_modules/three/examples/jsm/exporters/GLTFExporter.js';
import { createDon, animateDon } from './src/don-model.js';

// --- Полифилл canvas ---
function makeCtx() {
  const ctx = {
    fillStyle: '#000',
    set fillStyle(v) { this._fs = v; },
    get fillStyle() { return this._fs; },
    fillRect() {}, beginPath() {}, ellipse() {}, arc() {}, fill() {}, moveTo() {}, lineTo() {}, stroke() {},
    createLinearGradient() { return { addColorStop(){} }; },
  };
  return ctx;
}
globalThis.document = {
  createElement(tag) {
    if (tag === 'canvas') {
      return { width: 256, height: 256, getContext: () => makeCtx() };
    }
    return {};
  },
};

// --- Полноценные полифиллы Blob/FileReader для Node (GLTFExporter без них виснет) ---
globalThis.Blob = globalThis.Blob || class Blob {
  constructor(parts = [], opts = {}) {
    this._chunks = parts;
    this.size = parts.reduce((s, p) => s + (p.byteLength || p.length || 0), 0);
    this.type = (opts && opts.type) || '';
  }
  async arrayBuffer() {
    const total = this._chunks.reduce((s, p) => s + (p.byteLength || p.length || 0), 0);
    const buf = new Uint8Array(total);
    let off = 0;
    for (const p of this._chunks) {
      if (p instanceof ArrayBuffer) { buf.set(new Uint8Array(p), off); off += p.byteLength; }
      else if (ArrayBuffer.isView(p)) { buf.set(new Uint8Array(p.buffer, p.byteOffset, p.byteLength), off); off += p.byteLength; }
      else { const s = String(p); for (let i = 0; i < s.length; i++) buf[off+i] = s.charCodeAt(i) & 0xff; off += s.length; }
    }
    return buf.buffer;
  }
};
globalThis.FileReader = class FileReader {
  readAsArrayBuffer(blob) {
    if (!blob || typeof blob.arrayBuffer !== 'function') {
      if (this.onloadend) this.onloadend({ target: this });
      return;
    }
    blob.arrayBuffer().then((ab) => {
      this.result = ab;
      if (this.onload) this.onload({ target: this });
      if (this.onloadend) this.onloadend({ target: this });
    });
  }
  readAsDataURL(blob) {
    if (!blob || typeof blob.arrayBuffer !== 'function') {
      if (this.onloadend) this.onloadend({ target: this });
      return;
    }
    blob.arrayBuffer().then((ab) => {
      const bytes = new Uint8Array(ab);
      let bin = '';
      for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
      this.result = 'data:application/octet-stream;base64,' + Buffer.from(bin, 'binary').toString('base64');
      if (this.onload) this.onload({ target: this });
      if (this.onloadend) this.onloadend({ target: this });
    });
  }
};

// --- Полифилл TextureLoader.prototype.load: не тянем картинки (лицо наложим в Blender) ---
THREE.TextureLoader.prototype.load = function (url, onLoad) {
  const t = new THREE.Texture();
  t.image = { width: 1, height: 1 };
  t.needsUpdate = true;
  if (typeof onLoad === 'function') onLoad(t);
  return t;
};

// --- Собираем Дона ---
const root = createDon();
animateDon(root, { state: 'PATROL' }, 0, 0.016);

// --- Убираем текстуры (map/bumpMap) — оставляем только цвета, чтобы GLTF-экспорт был чистым ---
root.traverse((o) => {
  if (!o.isMesh) return;
  const mats = Array.isArray(o.material) ? o.material : [o.material];
  for (const m of mats) {
    if (m.map) { m.map.dispose(); m.map = null; }
    if (m.bumpMap) { m.bumpMap.dispose(); m.bumpMap = null; }
    if (m.normalMap) { m.normalMap.dispose(); m.normalMap = null; }
    m.needsUpdate = true;
  }
});

// --- Сцена + экспорт ---
const scene = new THREE.Scene();
scene.add(root);

const exporter = new GLTFExporter();
const options = { binary: true };
const fs = await import('node:fs');

await new Promise((resolve, reject) => {
  exporter.parse(
    scene,
    (result) => {
      if (result instanceof ArrayBuffer) {
        fs.writeFileSync('/scripts/khvoshchevaya/don_export_tmp/don.glb', Buffer.from(result));
      } else {
        fs.writeFileSync('/scripts/khvoshchevaya/don_export_tmp/don.gltf', JSON.stringify(result, null, 2));
      }
      console.log('EXPORT OK');
      resolve();
    },
    (err) => { console.error('EXPORT FAIL', err); reject(err); },
    options
  );
});

const st = fs.statSync('/scripts/khvoshchevaya/don_export_tmp/don.glb');
console.log('don.glb bytes:', st.size);
