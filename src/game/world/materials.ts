import * as THREE from 'three';
import type { Atlas } from './atlas.ts';
import type { Textures } from './textures.ts';

export type Mats = ReturnType<typeof createMaterials>;

/** 0 dry, 1 raining. Puddles gather in the low patches of every road. */
export const wetUniform = { value: 0 };
function puddles<M extends THREE.MeshStandardMaterial>(m: M): M {
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uWet = wetUniform;
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vPud;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvPud = (modelMatrix * vec4(transformed, 1.0)).xz;');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', `#include <common>
        varying vec2 vPud; uniform float uWet;
        float ph(vec2 p){ p = fract(p * vec2(123.34, 345.45)); p += dot(p, p + 34.345); return fract(p.x * p.y); }
        float pn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(ph(i), ph(i + vec2(1, 0)), f.x), mix(ph(i + vec2(0, 1)), ph(i + 1.0), f.x), f.y); }`)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
        if (uWet > 0.01) {
          float pud = smoothstep(0.58, 0.72, pn(vPud * 0.33) * 0.7 + pn(vPud * 1.3) * 0.3) * uWet;
          roughnessFactor = mix(roughnessFactor, 0.07, pud);
          diffuseColor.rgb *= 1.0 - 0.45 * pud;
        }`);
  };
  return m;
}

/** Shared material kit. Lambert wherever possible: it is the big win on integrated GPUs. */
export function createMaterials(t: Textures, atlas: Atlas) {
  const L = (o: THREE.MeshLambertMaterialParameters) => new THREE.MeshLambertMaterial({ vertexColors: true, ...o });
  const road = (map: THREE.Texture) => puddles(new THREE.MeshStandardMaterial({ map, roughness: 0.93, metalness: 0, envMapIntensity: 0.5 }));
  return {
    road_highway: road(t.highway),
    road_town: road(t.town),
    road_rural: road(t.rural),
    asphalt: puddles(new THREE.MeshStandardMaterial({ map: t.asphalt, vertexColors: true, roughness: 0.93, metalness: 0, envMapIntensity: 0.5 })),
    paint: L({ polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 }),
    dirt: L({ map: t.dirt }),
    track: L({ map: t.track }),
    paving: L({ map: t.paving }),
    plaster: L({ map: t.plaster }),
    brick: L({ map: t.brick }),
    tin: L({ map: t.tin, side: THREE.DoubleSide }),
    plain: L({}),
    dark: L({}),
    steel: L({ emissive: 0x1a1a1a }),
    /** Signs, shutters, doors. */
    atlas: L({ map: atlas.texture }),
    names: L({ map: atlas.names, emissiveMap: atlas.names, emissive: 0xffe0b8, emissiveIntensity: 0 }),
    /** Signs and shop fronts that are lit after dusk. */
    lit: L({ map: atlas.texture, emissiveMap: atlas.texture, emissive: 0xffd9a0, emissiveIntensity: 0 }),
    windowLit: L({ map: atlas.texture, emissive: 0xffb45e, emissiveIntensity: 0 }),
    lamp: L({ emissive: 0xffe0a8, emissiveIntensity: 0 }),
  };
}
export const NO_SHADOW = new Set(['road_highway', 'road_town', 'road_rural', 'asphalt', 'paint', 'dirt', 'track', 'paving', 'steel', 'atlas', 'names', 'lit', 'windowLit', 'lamp']);
