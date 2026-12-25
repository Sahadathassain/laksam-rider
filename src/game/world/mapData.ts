/**
 * The game map. Roads, railway, river, canals and ponds come from OpenStreetMap
 * (see osmData.ts and tools/map). This file adds what the game needs on top:
 * lane sizes, places to find, built-up zones and mission routes.
 */
import { SHORT_WATER } from './crossings.ts';
import { GEO, OSM_EDGES, OSM_NODES, OSM_RAILS, OSM_TRAINS, OSM_UNIONS, OSM_WATER, type Union } from './osmData.ts';
import { UNION_PLACES, type Place } from './places.ts';

export { GEO };
export type { Place };
/** The mapped rectangle: west, east, north and south edges in metres. */
export const { x0: X0, x1: X1, z0: Z0, z1: Z1 } = GEO;
/** The world is built and streamed in squares of this size. */
export const CHUNK = 250;
/** How far past the upazila boundary the player may ride; roads carry on a little further into the haze. */
export const RIDE_OUT = GEO.buffer - 60;
export const UNIONS: Union[] = OSM_UNIONS;
export type { Union };
const inRing = (x: number, z: number, r: number[][]) => {
  let c = false;
  for (let i = 0, k = r.length - 1; i < r.length; k = i++) if (r[i][1] > z !== r[k][1] > z && x < ((r[k][0] - r[i][0]) * (z - r[i][1])) / (r[k][1] - r[i][1]) + r[i][0]) c = !c;
  return c;
};
export const unionAt = (x: number, z: number) => UNIONS.find((u) => inRing(x, z, u.ring)) ?? null;
/** Metres outside the upazila (0 inside). The square of the first town map counts as inside. */
export function outsideBy(x: number, z: number) {
  let d = Math.hypot(Math.max(0, Math.abs(x) - 1200), Math.max(0, Math.abs(z) - 1900));
  if (!d || unionAt(x, z)) return 0;
  for (const u of UNIONS) for (let i = 0, k = u.ring.length - 1; i < u.ring.length; k = i++) {
    const [ax, az] = u.ring[k];
    const dx = u.ring[i][0] - ax;
    const dz = u.ring[i][1] - az;
    const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1)));
    d = Math.min(d, Math.hypot(ax + dx * t - x, az + dz * t - z));
  }
  return d;
}
export const WATER_LEVEL = -2.0;

/** World metres from latitude and longitude, and back. */
export const fromGeo = (lat: number, lon: number): [number, number] => [(lon - GEO.lon) * GEO.kx, (GEO.lat - lat) * GEO.kz];
export const toGeo = (x: number, z: number): [number, number] => [GEO.lat - z / GEO.kz, GEO.lon + x / GEO.kx];

export const NODES = OSM_NODES;
export type RoadType = 'highway' | 'town' | 'rural' | 'lane';
export const ROAD_TYPES: Record<RoadType, { hw: number; fast: number; slow: number; speed: number; label: number }> = {
  highway: { hw: 5.5, fast: 2.0, slow: 2.6, speed: 16, label: 80 },
  town: { hw: 4.2, fast: 1.65, slow: 1.95, speed: 10, label: 40 },
  rural: { hw: 3.2, fast: 1.3, slow: 1.74, speed: 8.5, label: 40 },
  /** Cul-de-sacs and footpath-wide lanes: rideable, but no through traffic. */
  lane: { hw: 2.3, fast: 0.8, slow: 0.9, speed: 5, label: 20 },
};
export const RAILS = OSM_RAILS;
export const TRAINS = OSM_TRAINS;
export const WATERWAYS = [...OSM_WATER, ...SHORT_WATER];

/**
 * Built-up areas. The outlines are our approximation: OpenStreetMap has few
 * individual buildings here, so most houses and shops are modelled, not surveyed.
 */
export interface Zone { id: string; name: string; x: number; z: number; r: number; kind: 'town' | 'village' | 'bazaar' }
export const SETTLEMENTS: Zone[] = [
  { id: 'town', name: 'Laksam bazaar', x: -40, z: 60, r: 215, kind: 'town' },
  { id: 'dighi', name: 'Jagannath Dighi', x: 80, z: 460, r: 235, kind: 'town' },
  { id: 'bypass', name: 'Laksam bypass', x: 370, z: 330, r: 165, kind: 'town' },
  { id: 'station', name: 'Station area', x: 235, z: -1400, r: 190, kind: 'town' },
  { id: 'fatehpur', name: 'Fatehpur', x: 150, z: 1240, r: 185, kind: 'town' },
  { id: 'paschimgaon', name: 'Paschimgaon', x: -690, z: 1260, r: 260, kind: 'village' },
  { id: 'stadium', name: 'Stadium area', x: 110, z: -720, r: 170, kind: 'village' },
  { id: 'gondamara', name: 'Gondamara', x: 800, z: -330, r: 170, kind: 'village' },
  { id: 'hospital', name: 'Hospital Road', x: -270, z: 830, r: 180, kind: 'village' },
  { id: 'westbank', name: 'West bank', x: -480, z: 330, r: 170, kind: 'village' },
  { id: 'northwest', name: 'North-west villages', x: -560, z: -900, r: 170, kind: 'village' },
  { id: 'northeast', name: 'North-east villages', x: 830, z: -1330, r: 170, kind: 'village' },
  { id: 'farwest', name: 'Western villages', x: -860, z: -300, r: 150, kind: 'village' },
  { id: 'southeast', name: 'Southern villages', x: 860, z: 1050, r: 160, kind: 'village' },
  // Every named village and market in the unions. The circles only say "this is still the same place" on the display.
  ...UNION_PLACES.filter((p) => p.kind === 'village' || p.kind === 'market').map((p) => ({ id: p.id, name: p.name, x: p.x, z: p.z, r: Math.max(p.r, p.id === 'mudaffarganj' ? 210 : p.kind === 'market' ? 130 : 200), kind: p.kind === 'market' ? ('bazaar' as const) : ('village' as const) })),
];
/** Collector roads are full streets in town and narrower country roads elsewhere. */
export const EDGES = OSM_EDGES.map(([a, b, type, ...rest]) => {
  const m = rest.length > 1 ? (rest[1 + Math.floor((rest.length - 1) / 2)] as number[]) : NODES[a].map((v, i) => (v + NODES[b][i]) / 2);
  const t: RoadType = type === 'collector' ? (SETTLEMENTS.some((s) => s.kind === 'town' && Math.hypot(s.x - m[0], s.z - m[1]) < s.r) ? 'town' : 'rural') : type;
  return [a, b, t, ...rest] as [string, string, RoadType, string, ...number[][]];
});
const CELL = 250;
const zones = new Map<number, Zone[]>();
for (const s of SETTLEMENTS) for (let i = Math.floor((s.x - s.r - 20) / CELL); i <= Math.floor((s.x + s.r + 20) / CELL); i++) for (let j = Math.floor((s.z - s.r - 20) / CELL); j <= Math.floor((s.z + s.r + 20) / CELL); j++) {
  const k = i * 4096 + j;
  zones.set(k, [...(zones.get(k) ?? []), s]);
}
/** The settlement here, if any. `pad` widens it by up to 20 m. */
export const zoneAt = (x: number, z: number, pad = 0) => zones.get(Math.floor(x / CELL) * 4096 + Math.floor(z / CELL))?.find((s) => Math.hypot(s.x - x, s.z - z) < s.r + pad);

/**
 * Discoverable places in the town; places.ts adds those in the unions. `osm` names the OpenStreetMap object a position was taken
 * from; places without it are approximate, and the map screen says so.
 */
export const PLACES: Place[] = [
  { id: 'station', name: 'Laksam Junction', bn: 'লাকসাম জংশন', x: 330, z: -1479, r: 60, osm: 'way 1205403453', kind: 'railway', note: 'Railway station where the Chandpur and Noakhali lines leave the main line.' },
  { id: 'stadium', name: 'Laksam Stadium', bn: 'লাকসাম স্টেডিয়াম', x: 122, z: -660, r: 75, osm: 'way 315571214', kind: 'public', note: 'The town sports ground.' },
  { id: 'dakatia', name: 'North Laksam Dakatia Bridge', bn: 'উত্তর লাকসাম ডাকাতিয়া ব্রিজ', x: -215, z: -218, r: 45, osm: 'way 1303824855', kind: 'landmark', note: 'Road bridge beside the Chandpur railway bridge.' },
  { id: 'bazar', name: 'Laksam Bazaar', bn: 'লাকসাম বাজার', x: -45, z: 10, r: 55, kind: 'market', note: 'Shopping streets west of the Noakhali line. Extent is approximate.' },
  { id: 'bypass', name: 'Laksam Bus Stop, Bypass', bn: 'লাকসাম বাস স্টপ', x: 371, z: 364, r: 45, osm: 'node 11282998667', kind: 'transport', note: 'Where the Chauddagram road meets the Cumilla-Noakhali highway.' },
  { id: 'terminal', name: 'Laksam Bus Terminal', bn: 'লাকসাম বাস টার্মিনাল', x: 354, z: 474, r: 45, osm: 'way 1217710217', kind: 'transport', note: 'Bus terminal on the highway.' },
  { id: 'dighi', name: 'Jagannath Dighi', bn: 'জগন্নাথ দীঘি', x: 88, z: 418, r: 85, osm: 'way 361659749', kind: 'landmark', note: 'The large historic tank in the middle of town.' },
  { id: 'health', name: 'Upazila Health Complex', bn: 'উপজেলা স্বাস্থ্য কমপ্লেক্স', x: -271, z: 827, r: 85, osm: 'way 660867780', kind: 'government', note: 'The government hospital.' },
  { id: 'parishad', name: 'Upazila Parishad', bn: 'উপজেলা পরিষদ', x: -497, z: 1034, r: 70, osm: 'relation 18521559', kind: 'government', note: 'Seat of the upazila administration.' },
  { id: 'fatehpur', name: 'Fatehpur', bn: 'ফতেপুর', x: 268, z: 1138, r: 90, osm: 'node 12167685612', kind: 'market', note: 'South side of town, on Fatehpur Road.' },
  { id: 'nawabbari', name: 'Nawab Faizunnesa House', bn: 'নবাব ফয়জুন্নেছার বাড়ি', x: -681, z: 1297, r: 75, osm: 'way 404534372', kind: 'landmark', note: 'Home of Nawab Faizunnesa, on the Dakatia at Paschimgaon.' },
  { id: 'college', name: 'Nawab Faizunnesa Govt. College', bn: 'নওয়াব ফয়জুন্নেছা সরকারি কলেজ', x: -792, z: 1409, r: 80, osm: 'node 12167685538', kind: 'college', note: 'Government college beside the river.' },
  { id: 'jamemasjid', name: 'Nawab Faizunnesa Jame Masjid', bn: 'নবাব ফয়জুন্নেছা জামে মসজিদ', x: -712, z: 1317, r: 45, osm: 'way 956367932', kind: 'landmark', note: 'Mosque next to the Nawab house, on College Road.' },
  { id: 'playground', name: 'N.F.G. College Playground', bn: 'কলেজ খেলার মাঠ', x: -776, z: 1419, r: 62, osm: 'way 432344873', kind: 'public', note: 'The open field in front of the government college.' },
  { id: 'gondamara', name: 'Gondamara Mosque', bn: 'গন্ডামারা মসজিদ', x: 881, z: -344, r: 50, osm: 'way 315573030', kind: 'landmark', note: 'Village mosque on Atim Khana Road, east of the main line.' },
  { id: 'cinema', name: 'Palash Cinema Hall', bn: 'পলাশ সিনেমা হল', x: 183, z: -777, r: 45, osm: 'way 960722299', kind: 'public', note: 'Cinema hall beside the highway, north of the stadium.' },
  { id: 'fatehpurbridge', name: 'Fatehpur Road Bridge', bn: 'ফতেপুর সড়ক সেতু', x: 513, z: 1196, r: 40, osm: 'way 1193711829', kind: 'landmark', note: 'Road bridge east of Fatehpur.' },
  { id: 'railbridge', name: 'Dhaka-Chittagong Railway Bridge', bn: 'ঢাকা-চট্টগ্রাম রেল সেতু', x: 785, z: 347, r: 70, osm: 'way 1205403438', kind: 'landmark', note: 'Where the main line crosses the water, south-east of town.' },
  ...UNION_PLACES,
];
export const placeById = (id: string) => PLACES.find((p) => p.id === id)!;

/** Progress saved on the earlier invented map can name places that are not here; only real ones count. */
export const countFound = (found: string[]) => PLACES.filter((p) => found.includes(p.id)).length;

/** Junctions with traffic lights. Their positions are real junctions; the lights are a game feature. */
export const SIGNALS: number[][] = [[381, 341], [36, 295]];

/** Mission routes: points the route passes through, snapped to the nearest junction and joined by road. */
export const ROUTES: Record<string, number[][]> = {
  checkpoint: [[381, 341], [36, 295], [37, 1133], [-580, 1466], [36, 295], [381, 341]],
  traffic: [[381, 341], [260, 480], [0, 766], [36, 295], [381, 341]],
  trial: [[401, 1854], [381, 341], [122, -380], [150, -1700]],
};
