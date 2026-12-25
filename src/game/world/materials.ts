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

/**
 * Weather on everything that stands outdoors. Damp and algae run down in streaks, dust and sun fade it in broad patches,
 * all placed by world position so no two walls carry the same marks. One texture read.
 */
function weathered<M extends THREE.MeshLambertMaterial>(m: M, noise: THREE.Texture, damp: number, fade: number): M {
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uNoise = { value: noise };
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWp;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvWp = (modelMatrix * vec4(transformed, 1.0)).xyz;');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vWp; uniform sampler2D uNoise;')
      .replace('#include <color_fragment>', `#include <color_fragment>
        float hz = vWp.x + vWp.z * 0.83;
        float run = texture2D(uNoise, vec2(hz * 0.21, vWp.y * 0.017 + hz * 0.003)).r;
        float broad = texture2D(uNoise, vWp.xz * 0.011 + vWp.y * 0.023).r;
        float wetness = smoothstep(0.52, 0.86, run * 0.62 + broad * 0.5) * ${damp.toFixed(2)};
        diffuseColor.rgb *= mix(vec3(1.0), vec3(0.42, 0.44, 0.38), wetness);
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(dot(diffuseColor.rgb, vec3(0.33))) * vec3(1.05, 1.0, 0.92), ${fade.toFixed(2)} * broad);`);
  };
  return m;
}
/** The earth beside a road: solid at the tarmac, breaking up into the grass. */
function fraying<M extends THREE.MeshLambertMaterial>(m: M, noise: THREE.Texture): M {
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uNoise = { value: noise };
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vWp; varying float vOut;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvWp = position.xz; vOut = uv.x;');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec2 vWp; varying float vOut; uniform sampler2D uNoise;')
      .replace('#include <map_fragment>', `
        vec3 soilC = texture2D(map, vWp * 0.31).rgb;
        float n1 = texture2D(uNoise, vWp * 0.043).r;
        float n2 = texture2D(uNoise, vWp * 0.39).r;
        diffuseColor.rgb *= soilC * (0.82 + 0.3 * n1);
        diffuseColor.a = 1.0 - smoothstep(-0.12, 0.16, vOut - 0.72 + (n1 - 0.5) * 1.1 + (n2 - 0.5) * 0.5);`);
  };
  return m;
}

/** Lamps glow in the colour they are painted, so festival strings stay red and green at night. */
function ownGlow(m: THREE.MeshLambertMaterial, pale = false) {
  m.onBeforeCompile = (s) => {
    s.fragmentShader = s.fragmentShader.replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n  totalEmissiveRadiance *= vColor.rgb;');
    if (pale) s.fragmentShader = s.fragmentShader.replace('#include <color_fragment>', 'diffuseColor.rgb = vec3(0.62, 0.62, 0.58);');
  };
  m.customProgramCacheKey = () => (pale ? 'glow-pale' : 'glow');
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
    road_brick: puddles(new THREE.MeshStandardMaterial({ map: t.brickLane, roughness: 0.96, metalness: 0, envMapIntensity: 0.4 })),
    road_earth: puddles(new THREE.MeshStandardMaterial({ map: t.earthLane, color: 0xb59f86, roughness: 0.98, metalness: 0, envMapIntensity: 0.3 })),
    verge: fraying(L({ map: t.soil, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 }), t.ground),
    dirt: L({ map: t.dirt }),
    track: L({ map: t.track }),
    paving: L({ map: t.paving }),
    plaster: weathered(L({ map: t.plaster }), t.ground, 0.55, 0.12),
    brick: weathered(L({ map: t.brick }), t.ground, 0.6, 0.12),
    tin: weathered(L({ map: t.tin, side: THREE.DoubleSide }), t.ground, 0.4, 0.15),
    plain: L({}),
    /** Glazed and polished things: tiles, glass, polished steel. */
    glaze: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.22, metalness: 0.05, envMapIntensity: 1.1 }),
    chrome: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.28, metalness: 0.85, envMapIntensity: 1.3 }),
    dark: L({}),
    steel: L({ emissive: 0x1a1a1a }),
    /** Signs, shutters, doors. */
    atlas: L({ map: atlas.texture }),
    names: L({ map: atlas.names, emissiveMap: atlas.names, emissive: 0xffe0b8, emissiveIntensity: 0 }),
    /** Signs and shop fronts that are lit after dusk. */
    lit: L({ map: atlas.texture, emissiveMap: atlas.texture, emissive: 0xffd9a0, emissiveIntensity: 0 }),
    windowLit: L({ map: atlas.texture, emissive: 0xffb45e, emissiveIntensity: 0 }),
    lamp: ownGlow(L({ emissive: 0xffe0a8, emissiveIntensity: 0 })),
    /** Festival strings: pale bulbs by day, their own colour after dusk. */
    festoon: ownGlow(L({ emissive: 0xffffff, emissiveIntensity: 0 }), true),
  };
}
/** Surface relief costs a second texture read per pixel, so the lowest quality goes without. */
export function setRelief(m: Mats, t: Textures, on: boolean) {
  for (const [k, map, s] of [['brick', t.brickN, 1], ['tin', t.tinN, 0.8], ['paving', t.pavingN, 0.8], ['plaster', t.plasterN, 0.55]] as const) {
    const want = on ? map : null;
    if (m[k].normalMap === want) continue;
    m[k].normalMap = want;
    m[k].normalScale.set(s, s);
    m[k].needsUpdate = true;
  }
}
export const NO_SHADOW = new Set(['road_brick', 'road_earth', 'verge', 'road_highway', 'road_town', 'road_rural', 'asphalt', 'paint', 'dirt', 'track', 'paving', 'steel', 'atlas', 'names', 'lit', 'windowLit', 'lamp', 'festoon']);
