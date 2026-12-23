/** Paddy plot pattern shared by the terrain (fragment) and the rice tufts (vertex). */
export const PLOT_GLSL = /* glsl */ `
float h21(vec2 p){ p = fract(p * vec2(123.34, 345.45)); p += dot(p, p + 34.345); return fract(p.x * p.y); }
// returns: x = plot random, y = bund mask, z = across-row coordinate, w = second random
vec4 plotInfo(vec2 w){
  vec2 p = mat2(0.9553, -0.2955, 0.2955, 0.9553) * w;
  vec2 size = vec2(44.0, 27.0);
  float row = floor(p.y / size.y);
  p.x += h21(vec2(row, 7.0)) * size.x;
  vec2 id = vec2(floor(p.x / size.x), row);
  vec2 f = vec2(fract(p.x / size.x), fract(p.y / size.y)) * size;
  float e = min(min(f.x, size.x - f.x), min(f.y, size.y - f.y));
  return vec4(h21(id + 0.5), 1.0 - smoothstep(0.45, 0.95, e), p.y, h21(id + 9.3));
}
vec3 plotColor(vec4 q){
  float r = q.x;
  vec3 c = r < 0.34 ? vec3(0.150, 0.330, 0.035)   // tillering rice
         : r < 0.62 ? vec3(0.215, 0.400, 0.055)   // young, bright
         : r < 0.76 ? vec3(0.090, 0.235, 0.040)   // deep green
         : r < 0.88 ? vec3(0.480, 0.390, 0.080)   // ripening gold
         : r < 0.94 ? vec3(0.560, 0.500, 0.050)   // mustard
                    : vec3(0.220, 0.160, 0.100);  // ploughed
  return c * (0.86 + 0.28 * q.w);
}`;
