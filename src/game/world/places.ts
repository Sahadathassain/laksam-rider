/**
 * Named places outside the municipality's centre, one block per union.
 * `osm`: position of that OpenStreetMap object. `ov`: position of that record in the Overture Maps places data,
 * which comes from public listings and can be some tens of metres out. Neither: approximate, and the map says so.
 */
export type PlaceKind = 'transport' | 'market' | 'landmark' | 'public' | 'school' | 'worship' | 'village';
export interface Place { id: string; name: string; bn: string; x: number; z: number; r: number; osm?: string; ov?: string; note: string; kind: PlaceKind; union?: string }

type Row = [id: string, name: string, bn: string, x: number, z: number, r: number, kind: PlaceKind, src: string, note: string];
const rows: Record<string, Row[]> = {
  municipality: [
    ['daulatganj', 'Daulatganj Railway Station', 'দৌলতগঞ্জ রেলস্টেশন', -91, 639, 60, 'transport', 'ov:9e66f432', 'Station on the Noakhali line, south of the bazaar.'],
    ['thana', 'Laksam Police Station', 'লাকসাম থানা', -122, 192, 50, 'public', 'ov:aaeb92f7', 'The town police station.'],
    ['fire', 'Laksam Fire Station', 'লাকসাম ফায়ার সার্ভিস', 669, 368, 60, 'public', 'ov:64bc28f2', 'Fire service and civil defence, east of the bypass.'],
    ['pilot', 'Laksam Govt. Pilot High School', 'লাকসাম সরকারি পাইলট উচ্চ বিদ্যালয়', 200, 379, 60, 'school', 'ov:8fd8b722', 'High school between the dighi and the bypass.'],
    ['mandir', 'Laksam Jagannath Temple', 'লাকসাম জগন্নাথ মন্দির', 180, 462, 50, 'worship', 'ov:425654fe', 'Hindu temple beside Jagannath Dighi.'],
    ['general', 'Laksam General Hospital', 'লাকসাম জেনারেল হাসপাতাল', 418, 659, 60, 'public', 'ov:c14d32d5', 'Private hospital on the highway.'],
    ['rajghat', 'Rajghat Bridge', 'রাজঘাট সংযোগ সেতু', -295, 229, 60, 'landmark', 'ov:5b948ef3', 'Bridge linking Rajghat with the bazaar.'],
    ['gazimura', 'Gazimura Kamil Madrasah', 'গাজীমুড়া কামিল মাদ্রাসা', -79, 1446, 70, 'school', 'ov:5e24c317', 'Senior madrasah in the south of town.'],
    ['kanakshree', 'Kanakshree Govt. Primary School', 'কনকশ্রী সরকারি প্রাথমিক বিদ্যালয়', 1778, -1109, 80, 'school', 'ov:f0370790', 'Primary school in the north-east of the municipality.'],
    ['kundra', 'Kundra Govt. Primary School', 'কুন্দ্রা সরকারি প্রাথমিক বিদ্যালয়', 1833, -1810, 80, 'school', 'ov:8fabd858', 'Primary school near the eastern edge of the municipality.'],
    ['batakhali', 'Batakhali Eidgah', 'বাতাখালী কেন্দ্রীয় ঈদগাহ', -1955, 1402, 80, 'worship', 'ov:abc14177', 'Eid prayer ground west of Paschimgaon.'],
    ['muddabridge', 'Mudaffarganj Road Bridge', 'মুদাফফরগঞ্জ সড়ক সেতু', -414, -2483, 60, 'landmark', 'osm:way 549530718', 'Where the Mudaffarganj road crosses the Dakatia.'],
  ],
  bakoi: [
    ['bizra', 'Bizra Bazar', 'বিজরা বাজার', -3607, -7706, 90, 'market', 'ov:6ca38847', 'The main market of the north. Bakoi North, now part of Lalmai Upazila, begins around here.'],
    ['rahmania', 'Rahmania Chira Sabuj School and College', 'রহমানিয়া চির সবুজ স্কুল অ্যান্ড কলেজ', -3667, -7780, 90, 'school', 'osm:way 336060326', 'School and college next to Bizra Bazar.'],
    ['bizraprimary', 'Bizra Govt. Primary School', 'বিজরা সরকারি প্রাথমিক বিদ্যালয়', -3666, -7736, 45, 'school', 'osm:way 336061031', 'Primary school at Bizra.'],
    ['poranpur', 'Poranpur Bazar', 'পরানপুর বাজার', -5506, -5195, 90, 'market', 'osm:node 12169803398', 'Bus stop and market on the Mudaffarganj road.'],
    ['kapastala', 'Kapastala', 'কাপসতলা', -2394, -9033, 90, 'village', 'osm:node 12169803400', 'Bus stop near the northern boundary.'],
    ['bhabokpara', 'Bhabokpara Bazar', 'ভাবকপাড়া বাজার', -314, -7935, 90, 'market', 'ov:83f54d7e', 'Village market by the Dakatia in the north-east.'],
  ],
  mudaffarganj: [
    ['mudaffarganj', 'Mudaffarganj', 'মুদাফফরগঞ্জ', -7582, -3138, 110, 'market', 'osm:node 2451682843', 'The largest market in the west, on the Chandpur highway.'],
    ['mudastand', 'Mudaffarganj Bus Stand', 'মুদাফফরগঞ্জ বাস স্ট্যান্ড', -7689, -3130, 50, 'transport', 'ov:b7cee9b5', 'Buses for Cumilla, Chandpur and Lakshmipur.'],
    ['mudahospital', 'Mudaffarganj Hospital', 'মুদাফফরগঞ্জ হাসপাতাল', -7265, -3398, 70, 'public', 'osm:way 337159943', 'Hospital east of the market.'],
    ['alinowab', 'Ali Nowab School and College', 'আলী নওয়াব স্কুল অ্যান্ড কলেজ', -7805, -3274, 70, 'school', 'ov:b2490e5b', 'High school and college at Mudaffarganj.'],
    ['mudabridge', 'Chandpur Highway Bridge', 'চাঁদপুর মহাসড়ক সেতু', -7906, -3062, 50, 'landmark', 'osm:way 1243452700', 'Highway bridge west of Mudaffarganj.'],
    ['bamonda', 'Bamonda Govt. Primary School', 'বামন্ডা সরকারি প্রাথমিক বিদ্যালয়', -5204, -1985, 80, 'school', 'osm:way 1355127240', 'Village primary school.'],
    ['aushpara', 'Aushpara Govt. Primary School', 'আউশপাড়া সরকারি প্রাথমিক বিদ্যালয়', -5960, 158, 260, 'school', 'ov:197918d9', 'Village primary school north of the Chandpur railway.'],
    ['torabali', 'Torab Ali High School', 'তোরাব আলী হাই স্কুল', -6461, 1071, 80, 'school', 'osm:way 1306721402', 'High school close to the Chandpur railway.'],
    ['railwest', 'Chandpur Railway Bridge', 'চাঁদপুর রেল সেতু', -7694, 842, 100, 'landmark', 'osm:way 355217662', 'Railway bridge on the Chandpur line.'],
    ['chitoshi', 'Chitoshi Station', 'চিতোষী স্টেশন', -9283, 640, 90, 'transport', 'osm:node 2571319154', 'Station on the Chandpur line at the western boundary.'],
    ['jalal', 'Jalal Memorial High School', 'জালাল মেমোরিয়াল হাই স্কুল', -9061, 589, 80, 'school', 'ov:417b57e0', 'High school near Chitoshi station.'],
    ['nurulamin', 'Nurul Amin Mazumder Degree College', 'নুরুল আমিন মজুমদার ডিগ্রি কলেজ', -9237, 1481, 100, 'school', 'ov:1e409d82', 'Degree college in the far west.'],
    ['noapara', 'Noapara', 'নোয়াপাড়া', -8410, 2289, 330, 'village', 'osm:node 10229673289', 'Village in the south-west.'],
    ['razapur', 'Razapur', 'রাজাপুর', -8588, 2891, 120, 'village', 'osm:node 10229661641', 'Village in the south-west.'],
    ['razapurschool', 'Razapur High School', 'রাজাপুর উচ্চ বিদ্যালয়', -8716, 2975, 60, 'school', 'osm:node 11340735578', 'High school at Razapur.'],
    ['sreeyang', 'Sreeyang Bazar', 'শ্রীয়াং বাজার', -7096, 2761, 90, 'market', 'osm:way 1118498178', 'Market town of the south-west.'],
    ['sreeyangschool', 'Sreeyang ASR High School', 'শ্রীয়াং এএসআর উচ্চ বিদ্যালয়', -7000, 2775, 50, 'school', 'osm:node 10229640990', 'High school at Sreeyang.'],
    ['kaliapur', 'Kaliapur', 'কালিয়াপুর', -6301, 3550, 110, 'village', 'osm:node 10229661041', 'Village south-east of Sreeyang.'],
    ['chatitala', 'Chatitala', 'চাটিতলা', -5705, 3303, 100, 'village', 'osm:node 10229687720', 'Hamlet on the Islampur road.'],
  ],
  kandirpar: [
    ['bhakadda', 'Bhakadda High School', 'ভাকড্যা উচ্চ বিদ্যালয়', -3678, -407, 80, 'school', 'osm:way 1243452669', 'High school at Bhakadda.'],
    ['bhakaddaprimary', 'Bhakadda Govt. Primary School', 'ভাকড্যা সরকারি প্রাথমিক বিদ্যালয়', -3740, -421, 45, 'school', 'osm:way 1243452671', 'Primary school at Bhakadda.'],
    ['bhakaddamosque', 'Bainnapara Jame Masjid', 'ভাকড্যা বাইন্নাপাড়া জামে মসজিদ', -3762, -398, 45, 'worship', 'osm:way 1243452676', 'Village mosque at Bhakadda.'],
    ['kamodda', 'Kamodda', 'কামড্ডা', -4124, -1111, 120, 'village', 'osm:way 1443205611', 'Village north-west of Bhakadda.'],
    ['choto', 'Purna-Jyoti Buddhist Temple', 'পূর্ণজ্যোতি বৌদ্ধ বিহার', -932, -1550, 90, 'worship', 'ov:a0ad9801', 'Buddhist temple at Choto Chandpur.'],
    ['anowara', 'Anowara Momin Dakhil Madrasah', 'আনোয়ারা মোমিন দাখিল মাদ্রাসা', -2961, 917, 90, 'school', 'ov:10675019', 'Madrasah on the way to Keshtola.'],
    ['keshtola', 'Bara Keshtola High School', 'বড় কেশতলা বহুমুখী উচ্চ বিদ্যালয়', -3110, 1640, 90, 'school', 'ov:99be38c7', 'High school at Bara Keshtola.'],
    ['railkandir', 'Kandirpar Railway Bridge', 'কান্দিরপাড় রেল সেতু', -4874, 1157, 190, 'landmark', 'osm:way 1315056007', 'Chandpur line bridge in the south-west of the union.'],
  ],
  gobindapur: [
    ['gobindapur', 'Gobindapur', 'গোবিন্দপুর', -1283, 3073, 120, 'village', 'osm:node 12167826809', 'The village the union is named after.'],
    ['mohammadpur', 'Mohammadpur', 'মোহাম্মদপুর', -1735, 2221, 120, 'village', 'osm:node 12167826807', 'Village on the Monohorganj road.'],
    ['ichapura', 'Ichapura Bazar', 'ইছাপুরা বাজার', -4002, 2762, 90, 'market', 'osm:node 12101758547', 'Market in the west of the union.'],
    ['ichapuraschool', 'Ichapura Govt. Primary School', 'ইছাপুরা সরকারি প্রাথমিক বিদ্যালয়', -3865, 2780, 50, 'school', 'osm:way 1306721398', 'Primary school at Ichapura.'],
    ['shatghor', 'Shatghor', 'সাতঘর', -4347, 2881, 240, 'village', 'osm:node 12650354999', 'Village west of Ichapura.'],
    ['polkot', 'Polkot', 'পলকোট', -1459, 5799, 120, 'village', 'osm:node 11363584039', 'Village in the south of the union.'],
    ['angaria', 'Angaria', 'আঙ্গারিয়া', -1744, 6562, 120, 'village', 'osm:node 11363583670', 'Village on the Ashirpar road.'],
    ['chandpuri', 'Chandpuri Shah Darbar Sharif', 'চাঁদপুরীশাহ্ দরবার শরীফ', -2694, 6656, 100, 'worship', 'ov:81311242', 'Shrine in the far south.'],
    ['mella', 'Mella', 'মেল্লা', -2518, 7795, 120, 'village', 'osm:node 10032776204', 'The southernmost village of the upazila on our map.'],
  ],
  uttarda: [
    ['uttarda', 'Uttarda Union Parishad', 'উত্তরদা ইউনিয়ন পরিষদ', 1411, 4666, 70, 'public', 'osm:node 11283006201', 'Union council office on the Noakhali highway.'],
    ['uttardaschool', 'Uttarda High School', 'উত্তরদা উচ্চ বিদ্যালয়', 1418, 4833, 60, 'school', 'osm:way 1217710221', 'High school beside the union council.'],
    ['ramarbag', 'Ramarbag', 'রামারবাগ', -550, 4493, 120, 'village', 'osm:node 11363583936', 'Village in the west of the union.'],
    ['mamishwar', 'Mamishwar Baitun Noor Mosque', 'মামিশ্বর বাইতুন নূর জামে মসজিদ', -514, 5181, 80, 'worship', 'osm:node 11363583883', 'Central mosque of Mamishwar.'],
    ['atakora', 'Atakora', 'আতাকরা', -1235, 5212, 120, 'village', 'osm:node 11363583820', 'Village in the south-west of the union.'],
    ['atakoraschool', 'Atakora High School and College', 'আতাকরা স্কুল অ্যান্ড কলেজ', -999, 5050, 70, 'school', 'osm:node 11363583957', 'School and college at Atakora.'],
    ['barakatbag', 'Barakatbag Bus Stop', 'বরকতবাগ বাস স্টপ', 1502, 6056, 70, 'transport', 'osm:node 11283006240', 'Bus stop on the Noakhali highway.'],
    ['dighdair', 'Dighdair', 'দিগধাইর', -1033, 6491, 120, 'village', 'osm:node 11363583671', 'Village in the south.'],
    ['khila', 'Khila Bazar and Station', 'খিলা বাজার ও স্টেশন', 929, 7868, 130, 'market', 'osm:node 6226494132', 'Market and railway station just over the southern boundary.'],
  ],
  azgara: [
    ['azgara', 'Azgara Bazar', 'আজগরা বাজার', 3190, 4067, 150, 'market', 'ov:95bff614', 'The market the union is named after.'],
    ['krishnapur', 'Krishnapur Ashrayan', 'কৃষ্ণপুর আশ্রয়ণ প্রকল্প', 1386, 5961, 130, 'village', 'osm:way 1217710228', 'Government housing settlement.'],
    ['naoti', 'Naoti', 'নাওটি', 4034, 4470, 170, 'village', '', 'Village on the Chattogram railway. Position taken from a public listing and only approximate.'],
    ['tulagaon', 'Tulagaon', 'তুলাগাঁও', 5819, 4575, 480, 'village', '', 'Village near the eastern boundary. Position from GeoNames, good to a few hundred metres.'],
  ],
  east: [
    ['fulgaon', 'Fulgaon Bazar', 'ফুলগাঁও বাজার', 5902, 1699, 110, 'market', 'osm:node 12192559852', 'Market in the far east.'],
    ['pechra', 'Pechra Madrasah Field', 'পেঁচরা মাদ্রাসা মাঠ', 5283, 994, 140, 'public', 'ov:7be6d3c2', 'School field at Pechra.'],
    ['shakera', 'Shakera Rajab Ali High School', 'শাকেরা রজব আলী উচ্চ বিদ্যালয়', 4390, -1076, 215, 'school', 'ov:7c5932bc', 'High school on the northern boundary of the union.'],
  ],
};
export const UNION_PLACES: Place[] = Object.entries(rows).flatMap(([union, list]) =>
  list.map(([id, name, bn, x, z, r, kind, src, note]) => ({ id, name, bn, x, z, r, kind, note, union, ...(src ? { [src.split(':')[0]]: src.slice(src.indexOf(':') + 1) } : {}) }) as Place),
);
