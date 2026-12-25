// Further open references for places that no survey and no OpenStreetMap object covers. Read on 2026-12-26.
/** Coordinates on Wikidata (CC0), set against a public listing of the same place, in game metres. `track`: metres from the point to the mapped railway. */
export const WIKIDATA = {
  daulatganj: { q: 'Q60454838', at: [23.2354705, 91.1195648], listing: [-91, 639], track: 0 },
  naoti: { q: 'Q60474077', at: [23.2006773, 91.1591569], listing: [4034, 4470], track: 13 },
  pilot: { q: 'Q57633413', at: [23.2382, 91.1221], listing: [200, 379] },
};
/** Positions recorded by the cameras in photographs of the place itself, Wikimedia Commons, CC BY-SA 4.0. */
export const CAMERAS = {
  kaliapurdarbar: [[23.209333, 91.060857], [23.20932, 91.060804], [23.209358, 91.06059], [23.209337, 91.060504]],
};
/** Doubts found while checking. None was settled by guessing; the markers were left as they are. */
export const DOUBTS = {
  azgara: 'The listing stands 700 m from the Ajgara village label of the BBS atlas, and just inside Uttarda on our union outline.',
  circle: 'Two listings of the same office lie 750 m apart.',
  chandpuri: 'Two listings agree within 40 m; a third stands about 1 km away.',
  malek: 'Two unrelated shops share this listing point, so it may be a street address.',
  mohara: 'The listing shares its point with several others, so it is a rounded coordinate.',
  hedayah: 'The listing calls it Al-Hedayah Islamia Mohila Madrasah and has a low confidence of 0.50.',
};
