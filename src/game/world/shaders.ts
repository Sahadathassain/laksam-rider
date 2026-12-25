/**
 * Paddy plot pattern shared by the terrain (fragment) and the rice tufts (vertex). Small plots with low earth bunds that
 * change direction from one block of land to the next, in the mixture photographs of the area show: bright young rice,
 * older rice, brown stubble and bare fallow side by side.
 */
export const PLOT_GLSL = /* glsl */ `
float h21(vec2 p){ p = fract(p * vec2(123.34, 345.45)); p += dot(p, p + 34.345); return fract(p.x * p.y); }
// returns: x = plot random, y = bund mask, z = across-row coordinate, w = second random
vec4 plotInfo(vec2 w){
  vec2 bw = w + vec2(sin(w.y * 0.021) * 14.0, sin(w.x * 0.017 + 1.3) * 14.0);
  vec2 blk = floor(bw / 190.0);
  vec2 bf = fract(bw / 190.0) * 190.0;
  float be = min(min(bf.x, 190.0 - bf.x), min(bf.y, 190.0 - bf.y));
  float an = h21(blk + 3.7) * 1.5708;
  float ca = cos(an), sa = sin(an);
  vec2 p = mat2(ca, -sa, sa, ca) * w;
  vec2 size = mix(vec2(26.0, 13.0), vec2(38.0, 21.0), h21(blk + 8.1));
  float row = floor(p.y / size.y);
  p.x += h21(vec2(row, 7.0) + blk) * size.x;
  vec2 id = vec2(floor(p.x / size.x), row) + blk * 17.0;
  vec2 f = vec2(fract(p.x / size.x), fract(p.y / size.y)) * size;
  float e = min(min(min(f.x, size.x - f.x), min(f.y, size.y - f.y)), be * 0.7);
  return vec4(h21(id + 0.5), 1.0 - smoothstep(0.28, 0.75, e), p.y, h21(id + 9.3));
}
vec3 plotColor(vec4 q){
  float r = q.x;
  vec3 c = r < 0.34 ? vec3(0.150, 0.270, 0.040)   // young rice, bright
         : r < 0.58 ? vec3(0.125, 0.205, 0.045)   // standing rice
         : r < 0.70 ? vec3(0.075, 0.145, 0.035)   // deep green
         : r < 0.80 ? vec3(0.270, 0.215, 0.115)   // stubble
         : r < 0.90 ? vec3(0.345, 0.285, 0.052)   // ripe, golden as photographed at Mudaffarganj
         : r < 0.94 ? vec3(0.420, 0.390, 0.050)   // mustard
                    : vec3(0.210, 0.165, 0.110);  // ploughed
  return c * (0.82 + 0.36 * q.w);
}`;
