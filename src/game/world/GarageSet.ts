import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import type { World } from './World.ts';

/** Workshop interior used by the garage screen. */
export class GarageSet {
  scene = new THREE.Scene();
  stand = new THREE.Group();
  constructor(w: World, renderer: THREE.WebGLRenderer) {
    const { scene } = this;
    const pm = new THREE.PMREMGenerator(renderer);
    scene.environment = pm.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environmentIntensity = 0.55;
    pm.dispose();
    scene.background = new THREE.Color(0x14100c);
    scene.fog = new THREE.Fog(0x14100c, 9, 19);
    const L = (o: THREE.MeshLambertMaterialParameters) => new THREE.MeshLambertMaterial(o);
    const add = (g: THREE.BufferGeometry, m: THREE.Material, x: number, y: number, z: number, ry = 0) => {
      const k = new THREE.Mesh(g, m);
      k.position.set(x, y, z);
      k.rotation.y = ry;
      k.receiveShadow = true;
      scene.add(k);
      return k;
    };
    const tile = (t: THREE.Texture, x: number, y: number) => {
      const c = t.clone();
      c.repeat.set(x, y);
      c.needsUpdate = true;
      return c;
    };
    add(new THREE.PlaneGeometry(16, 14).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ map: tile(w.tex.asphalt, 4, 4), color: 0xb9ab98, roughness: 0.62 }), 0, 0, 0);
    add(new THREE.PlaneGeometry(16, 4.6), L({ map: tile(w.tex.brick, 12, 3.6), color: 0xd8b8a4 }), 0, 2.3, -4);
    add(new THREE.PlaneGeometry(14, 4.6), L({ map: tile(w.tex.tin, 8, 3), color: 0x8fa5a0 }), -5.6, 2.3, 0, Math.PI / 2);
    add(new THREE.PlaneGeometry(14, 4.6), L({ map: tile(w.tex.plaster, 3, 1), color: 0xc9b98f }), 5.8, 2.3, 0, -Math.PI / 2);
    const uv = w.mats.atlas.map!;
    const img = (name: string, x: number, y: number, z: number, iw: number, ih: number, ry = 0, glow = 0.1) => {
      const g = new THREE.PlaneGeometry(iw, ih);
      const u = w.atlasUV[name];
      const a = g.getAttribute('uv');
      for (let i = 0; i < 4; i++) a.setXY(i, a.getX(i) ? u[2] : u[0], a.getY(i) ? u[3] : u[1]);
      return add(g, L({ map: uv, emissiveMap: uv, emissive: 0xffffff, emissiveIntensity: glow }), x, y, z, ry);
    };
    img('shop7', 0, 3.4, -3.93, 5, 1.02, 0, 0.55);
    img('goods_hardware', -3.6, 1.4, -3.92, 2.4, 2.1);
    img('goods_phone', 3.7, 1.4, -3.92, 2.4, 2.1);
    img('window', 5.74, 2, -1, 1.6, 1.8, -Math.PI / 2, 0.5);
    img('name_nawabbari', -5.54, 2.4, -1.2, 1.9, 0.7, Math.PI / 2, 0.2);
    img('speed40', -5.54, 1.3, 1, 0.8, 0.8, Math.PI / 2, 0.2);
    const wood = L({ color: 0x7a5534 });
    const bench = add(new THREE.BoxGeometry(3, 0.1, 0.8), wood, 0, 0.92, -3.5);
    bench.castShadow = true;
    for (const x of [-1.4, 1.4]) add(new THREE.BoxGeometry(0.1, 0.9, 0.7), wood, x, 0.45, -3.5);
    const tyre = new THREE.MeshStandardMaterial({ color: 0x161616, roughness: 0.9 });
    for (let i = 0; i < 5; i++) add(new THREE.TorusGeometry(0.27, 0.065, 8, 22).rotateX(Math.PI / 2), tyre, 4.7 + Math.sin(i) * 0.04, 0.07 + i * 0.13, -2.9).castShadow = true;
    for (let i = 0; i < 3; i++) add(new THREE.TorusGeometry(0.27, 0.06, 8, 22), tyre, -1.6 + i * 0.75, 2.35, -3.86);
    const drum = new THREE.MeshStandardMaterial({ color: 0x1f5f8c, roughness: 0.5, metalness: 0.4 });
    add(new THREE.CylinderGeometry(0.3, 0.3, 0.88, 18), drum, -4.8, 0.44, -3.2).castShadow = true;
    add(new THREE.CylinderGeometry(0.3, 0.3, 0.88, 18), new THREE.MeshStandardMaterial({ color: 0xb03a2a, roughness: 0.5, metalness: 0.4 }), -4.1, 0.44, -3.35).castShadow = true;
    const tube = new THREE.MeshBasicMaterial({ color: 0xfff6df });
    for (const z of [-1.4, 1.6]) add(new THREE.BoxGeometry(2.6, 0.05, 0.08), tube, 0, 3.9, z);
    const key = new THREE.SpotLight(0xfff0d8, 70, 14, 0.75, 0.7);
    key.position.set(2.2, 4.2, 2.6);
    key.castShadow = true;
    key.shadow.mapSize.set(1024, 1024);
    key.shadow.bias = -0.0008;
    const rim = new THREE.SpotLight(0xffb35c, 60, 14, 0.8, 0.8);
    rim.position.set(-3.4, 3.4, -2.6);
    scene.add(key, key.target, rim, rim.target, new THREE.HemisphereLight(0xfff2dc, 0x5a4632, 0.9), this.stand);
  }
}
