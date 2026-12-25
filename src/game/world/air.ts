import * as THREE from 'three';

/**
 * The air between the rider and the horizon, for every lit surface at once: haze that thickens smoothly with distance, turns
 * blue in the middle distance, glows towards a low sun, and lies as thin mist over the fields when the sun is low.
 * Must be imported before any material is first drawn.
 */
const chunk = THREE.ShaderChunk as Record<string, string>;
if (!chunk.lights_pars_begin.includes('HAS_SUN')) {
  chunk.lights_pars_begin += '\n#if NUM_DIR_LIGHTS > 0\n  #define HAS_SUN\n#endif\n';
  chunk.fog_fragment = /* glsl */ `
#ifdef USE_FOG
  #ifdef FOG_EXP2
    float fogFactor = 1.0 - exp(-fogDensity * fogDensity * vFogDepth * vFogDepth);
    vec3 airC = fogColor;
  #else
    float airD = max(vFogDepth - fogNear * 0.4, 0.0) / fogFar;
    float fogFactor = max(1.0 - exp(-pow(airD * 1.62, 1.7)), smoothstep(0.72, 1.0, vFogDepth / fogFar));
    vec3 airC = fogColor * mix(vec3(0.84, 0.94, 1.08), vec3(1.0), smoothstep(0.15, 0.75, fogFactor));
    #ifdef HAS_SUN
      vec3 airL = directionalLights[0].direction, airS = directionalLights[0].color;
      float airP = max(airS.r, max(airS.g, airS.b));
      float airUp = (vec4(airL, 0.0) * viewMatrix).y;
      float airLow = 1.0 - smoothstep(0.12, 0.6, airUp);
      float airOn = smoothstep(0.3, 1.6, airP);
      float airY = cameraPosition.y - (vec4(vViewPosition, 0.0) * viewMatrix).y;
      fogFactor += (1.0 - fogFactor) * airLow * airOn * 0.34 * (1.0 - smoothstep(0.0, 5.0, airY)) * smoothstep(0.05, 0.4, airD);
      float airV = max(dot(-normalize(vViewPosition), airL), 0.0);
      airC = mix(airC, airS / max(airP, 0.001), airOn * mix(0.10, 0.5, airLow) * pow(airV, 6.0));
    #endif
  #endif
  gl_FragColor.rgb = mix(gl_FragColor.rgb, airC, fogFactor);
#endif
`;
}
