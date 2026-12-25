# Laksam Rider: location verification report

Written by `node tools/map/location-report.mjs` from the map the game really uses. Every location was compared by itself; the full list, with each pond, is in `data/laksam-location-audit.csv` (1010 rows).

## Google Maps was not used

The request was to check against Google Maps. Its terms do not allow copying positions from it, or building a map product on it, so no position here was read from it, checked against it or corrected to it. These open references were used instead: OpenStreetMap (extract of 2026-12-23, compared again on 2026-12-26 without a difference), the government GPS survey of schools (LGED 2006), Wikidata, the GPS tags of licensed photographs, and public listings (Overture Maps). Nobody checked anything on the ground.

**Verified** means that a mapped object, a government survey point, or two sources that agree confirm the position. The roads, water, bridges and most places of the game were built from OpenStreetMap, so for those it means the game agrees with that map; an error in OpenStreetMap itself would not show here. **Not verified** means what it says: the location may be right, but no reliable open reference proves it. Those positions were left alone, not adjusted by guess.

## Result

| Group | Total | Verified | Not verified | Position verified, bridge not mapped | Position verified, crossing not mapped |
| --- | --- | --- | --- | --- | --- |
| Named places | 221 | 150 | 71 | 0 | 0 |
| Road bridges | 89 | 80 | 0 | 9 | 0 |
| Culverts | 19 | 19 | 0 | 0 | 0 |
| Railway bridges | 7 | 7 | 0 | 0 | 0 |
| Level crossings | 33 | 28 | 0 | 0 | 5 |
| Rivers, canals and khals | 87 | 87 | 0 | 0 | 0 |
| Ponds | 520 | 520 | 0 | 0 | 0 |
| Mosque buildings without a marker | 34 | 1 | 33 | 0 | 0 |

Also mapped and drawn: 70 high-voltage towers inside the boundary, each at its mapped point.

## Corrected positions

"Before" is the version of commit `f9eb96e`, before the checks began. 72 markers moved.

| Location | Previous position | Corrected position | Moved | Source |
| --- | --- | --- | --- | --- |
| Dombaria Govt. Primary School | 23.22858, 91.15742 | 23.24108, 91.15218 | 1484 m | government GPS survey at the school, 2006 |
| Paschimgaon Model Govt. Primary School | 23.23378, 91.10415 | 23.23055, 91.11753 | 1415 m | government GPS survey at the school, 2006 |
| Kagoiya Govt. Primary School | 23.23545, 91.05449 | 23.23432, 91.04600 | 878 m | government GPS survey at the school, 2006 |
| North Paschimgaon Govt. Primary School | 23.24061, 91.10499 | 23.24320, 91.11257 | 827 m | government GPS survey at the school, 2006 |
| Chengachal Govt. Primary School | 23.26555, 91.08064 | 23.25908, 91.08445 | 815 m | government GPS survey at the school, 2006 |
| Kandirpar Govt. Primary School | 23.24369, 91.09740 | 23.23648, 91.09865 | 808 m | government GPS survey at the school, 2006 |
| M.A. Bari Dakhil Madrasah | 23.24052, 91.08706 | 23.24583, 91.09222 | 790 m | government GPS survey at the school, 2006 |
| Polaiya Govt. Primary School | 23.17896, 91.12588 | 23.17713, 91.13287 | 743 m | government GPS survey at the school, 2006 |
| Hamirabag Govt. Primary School | 23.22255, 91.06983 | 23.21632, 91.06920 | 693 m | government GPS survey at the school, 2006 |
| Khila Aziz Ullah High School | 23.17365, 91.12545 | 23.16899, 91.12931 | 651 m | on OpenStreetMap |
| Daulatganj Govt. Primary School | 23.23729, 91.12007 | 23.23817, 91.12540 | 554 m | government GPS survey at the school, 2006 |
| Koitra Hamidia Govt. Primary School | 23.28713, 91.07952 | 23.28312, 91.07643 | 545 m | not verified |
| North Gazipur Govt. Primary School | 23.30054, 91.07124 | 23.29625, 91.07142 | 475 m | not verified |
| Gobindapur Govt. Primary School | 23.21387, 91.11188 | 23.21267, 91.10780 | 437 m | not verified |
| Iruain Govt. Primary School | 23.23758, 91.08891 | 23.23740, 91.09283 | 401 m | not verified |
| Uttarda Govt. Primary School | 23.19806, 91.13784 | 23.19747, 91.13463 | 334 m | not verified |
| Aushpara Govt. Primary School | 23.24008, 91.06185 | 23.24197, 91.06374 | 286 m | government GPS survey at the school, 2006 |
| Narpati Govt. Primary School | 23.22858, 91.15742 | 23.22607, 91.15767 | 279 m | government GPS survey at the school, 2006 |
| Dhamoicha Govt. Primary School | 23.23156, 91.12955 | 23.22908, 91.12918 | 276 m | not verified |
| Rajapur North Govt. Primary School | 23.17896, 91.12588 | 23.17863, 91.12350 | 246 m | government GPS survey at the school, 2006 |
| Mishri Govt. Primary School | 23.26322, 91.12033 | 23.26402, 91.11812 | 243 m | not verified |
| Salepur Govt. Primary School | 23.22835, 91.07688 | 23.22942, 91.07693 | 118 m | not verified |
| Fulgaon Govt. Primary School | 23.22721, 91.17865 | 23.22640, 91.17827 | 97 m | government GPS survey at the school, 2006 |
| Ashkamta Govt. Primary School | 23.19536, 91.16437 | 23.19468, 91.16378 | 96 m | government GPS survey at the school, 2006 |
| Charbaria Govt. Primary School | 23.18740, 91.15640 | 23.18678, 91.15575 | 96 m | government GPS survey at the school, 2006 |
| Harakhal Govt. Primary School | 23.18000, 91.14536 | 23.17947, 91.14465 | 93 m | government GPS survey at the school, 2006 |
| Borobam Govt. Primary School | 23.20850, 91.16749 | 23.20783, 91.16700 | 89 m | government GPS survey at the school, 2006 |
| Mohammadpur Govt. Primary School | 23.22628, 91.10747 | 23.22658, 91.10670 | 86 m | government GPS survey at the school, 2006 |
| Kapastala Govt. Primary School | 23.31890, 91.09750 | 23.31882, 91.09832 | 84 m | government GPS survey at the school, 2006 |
| Krishnapur Govt. Primary School | 23.19261, 91.14401 | 23.19210, 91.14342 | 83 m | government GPS survey at the school, 2006 |
| Shuktala Govt. Primary School | 23.21313, 91.15684 | 23.21253, 91.15640 | 81 m | government GPS survey at the school, 2006 |
| Elaich Govt. Primary School | 23.24028, 91.16650 | 23.23960, 91.16628 | 79 m | government GPS survey at the school, 2006 |
| Kamodda | 23.25154, 91.07980 | 23.25104, 91.07928 | 76 m | on OpenStreetMap |
| Gazimura Govt. Primary School | 23.22800, 91.11677 | 23.22850, 91.11627 | 75 m | government GPS survey at the school, 2006 |
| Azgara Govt. Primary School | 23.20817, 91.15024 | 23.20762, 91.14982 | 74 m | government GPS survey at the school, 2006 |
| Bhabokpara Govt. Primary School | 23.31180, 91.11067 | 23.31163, 91.11133 | 71 m | government GPS survey at the school, 2006 |
| Naoti Railway Station | 23.20113, 91.15955 | 23.20068, 91.15915 | 65 m | Wikidata Q60474077 and a public listing lie 64 m apart; 13 m from the mapped railway |
| Naridia Govt. Primary School | 23.17233, 91.10929 | 23.17212, 91.10870 | 64 m | government GPS survey at the school, 2006 |
| Nurpur Govt. Primary School | 23.30136, 91.10361 | 23.30123, 91.10420 | 62 m | government GPS survey at the school, 2006 |
| Koitra Govt. Primary School | 23.28735, 91.07774 | 23.28740, 91.07833 | 60 m | government GPS survey at the school, 2006 |
| Rampur Govt. Primary School | 23.19600, 91.12251 | 23.19567, 91.12205 | 60 m | government GPS survey at the school, 2006 |
| Ashwadia Govt. Primary School | 23.29308, 91.08704 | 23.29308, 91.08762 | 59 m | government GPS survey at the school, 2006 |
| Mella Govt. Primary School | 23.17094, 91.09745 | 23.17082, 91.09688 | 59 m | government GPS survey at the school, 2006 |
| Chikonia Govt. Primary School | 23.26391, 91.04808 | 23.26417, 91.04857 | 58 m | government GPS survey at the school, 2006 |
| Uttarkul Govt. Primary School | 23.22405, 91.13721 | 23.22362, 91.13698 | 54 m | government GPS survey at the school, 2006 |
| Baurtala Govt. Primary School | 23.27136, 91.06024 | 23.27152, 91.06072 | 52 m | government GPS survey at the school, 2006 |
| Gunti Govt. Primary School | 23.23672, 91.13975 | 23.23628, 91.13960 | 51 m | government GPS survey at the school, 2006 |
| Pashapur Govt. Primary School | 23.26080, 91.05868 | 23.26102, 91.05910 | 49 m | government GPS survey at the school, 2006 |
| Dogaiya Ashrafia Dakhil Madrasah | 23.18196, 91.09340 | 23.18183, 91.09295 | 48 m | government GPS survey at the school, 2006 |
| Bakoi Govt. Primary School | 23.28427, 91.10288 | 23.28415, 91.10332 | 47 m | government GPS survey at the school, 2006 |
| Batiabhita Govt. Primary School | 23.21676, 91.12760 | 23.21643, 91.12732 | 47 m | government GPS survey at the school, 2006 |
| Daulatganj Railway Station | 23.23573, 91.11922 | 23.23548, 91.11957 | 46 m | Wikidata Q60454838 and a public listing lie 45 m apart; on the mapped railway |
| Poranpur Govt. Primary School | 23.23287, 91.03687 | 23.23322, 91.03710 | 46 m | government GPS survey at the school, 2006 |
| Atakara Govt. Primary School | 23.19605, 91.11036 | 23.19585, 91.10997 | 45 m | government GPS survey at the school, 2006 |
| Komardoga Govt. Primary School | 23.24881, 91.13583 | 23.24840, 91.13582 | 45 m | government GPS survey at the school, 2006 |
| Kadra Govt. Primary School | 23.23448, 91.13445 | 23.23410, 91.13435 | 43 m | government GPS survey at the school, 2006 |
| Kowar Govt. Primary School | 23.27416, 91.08019 | 23.27422, 91.08060 | 42 m | government GPS survey at the school, 2006 |
| Fulhara Govt. Primary School | 23.24155, 91.04403 | 23.24183, 91.04430 | 41 m | government GPS survey at the school, 2006 |
| Boroi Govt. Primary School | 23.27572, 91.10680 | 23.27552, 91.10713 | 40 m | government GPS survey at the school, 2006 |
| Gazirpar Govt. Primary School | 23.19383, 91.09519 | 23.19373, 91.09483 | 39 m | government GPS survey at the school, 2006 |
| Dhankuia Govt. Primary School | 23.25168, 91.05538 | 23.25190, 91.05568 | 38 m | government GPS survey at the school, 2006 |
| Chandgaon Govt. Primary School | 23.26867, 91.09159 | 23.26863, 91.09195 | 37 m | government GPS survey at the school, 2006 |
| Nosratpur Govt. Primary School | 23.25302, 91.11963 | 23.25270, 91.11973 | 36 m | government GPS survey at the school, 2006 |
| West Jagatpur Govt. Primary School | 23.22594, 91.04240 | 23.22623, 91.04255 | 35 m | government GPS survey at the school, 2006 |
| Monohorpur Govt. Primary School | 23.25741, 91.10548 | 23.25723, 91.10568 | 29 m | government GPS survey at the school, 2006 |
| Kamodda Govt. Primary School | 23.25433, 91.08013 | 23.25433, 91.08037 | 25 m | government GPS survey at the school, 2006 |
| Ashwatala Govt. Primary School | 23.25081, 91.11067 | 23.25062, 91.11077 | 24 m | government GPS survey at the school, 2006 |
| Kaliapur Alim Madrasah | 23.20731, 91.05699 | 23.20747, 91.05690 | 20 m | government GPS survey at the school, 2006 |
| Chhongaon Govt. Primary School | 23.25122, 91.10057 | 23.25112, 91.10072 | 19 m | government GPS survey at the school, 2006 |
| Batakhali Govt. Primary School | 23.22893, 91.10106 | 23.22878, 91.10102 | 17 m | government GPS survey at the school, 2006 |
| Ichapura East Govt. Primary School | 23.21676, 91.09065 | 23.21668, 91.09052 | 16 m | government GPS survey at the school, 2006 |
| Singjor Govt. Primary School | 23.22067, 91.08592 | 23.22062, 91.08585 | 9 m | government GPS survey at the school, 2006 |

### Buildings corrected under an unchanged marker

| Building | Before | Now | Reference |
| --- | --- | --- | --- |
| Nawab Faizunnesa's house | one front of 40 by 13 m at the middle of the compound | its own outline, 19.7 by 26.3 m, facing south to the lawn, at 23.23000, 91.11381 | way 1217743332 and 24 photographs of 2017 |
| Kachari of the Nawab's house | missing | its own outline, facing east, at 23.22977, 91.11354 | way 1217743329; which outline is which is read from the photographs |
| East range of the compound | missing | 23.22990, 91.11399 | way 1217743331 |
| Nawab mosque: veranda, gatehouse, graves | in front of the south wall, graves in the wrong place | veranda and gatehouse on the east, a row of four graves under the south wall | way 956367932 and photographs of 2017 |
| School buildings beside mapped schools | many drawn as shops or houses | drawn as schools | buildings tagged as schools |
| Mosque on the college road | drawn as a house | drawn as a mosque, at 23.23084, 91.11587 | way 432343755 |

## Added locations

| Location | Type | Coordinates | Source | Status |
| --- | --- | --- | --- | --- |
| AG Tower | landmark | 23.23805, 91.12492 | approximate | Not verified |
| Pilot School Market | landmark | 23.23866, 91.12163 | approximate | Not verified |
| Amana Medical Center | public | 23.24200, 91.11998 | OpenStreetMap [way 315702331](https://www.openstreetmap.org/way/315702331) | Verified |
| Nawab Faizunnesa Girls' Hostel | public | 23.23069, 91.11477 | OpenStreetMap [way 432343103](https://www.openstreetmap.org/way/432343103) | Verified |
| Mudaffarganj Brickfield | landmark | 23.27343, 91.04940 | OpenStreetMap [way 337160177](https://www.openstreetmap.org/way/337160177) | Verified |
| Brickfields on the Mudaffarganj Road | landmark | 23.26250, 91.10348 | OpenStreetMap [way 337160976](https://www.openstreetmap.org/way/337160976) | Verified |
| Laksam Grid Substation | landmark | 23.20166, 91.13336 | OpenStreetMap [way 1429610303](https://www.openstreetmap.org/way/1429610303) | Verified |
| Uttarda Brickfield | landmark | 23.20513, 91.12968 | OpenStreetMap [way 1204927316](https://www.openstreetmap.org/way/1204927316) | Verified |
| Shikaripara Govt. Primary School | primary | 23.30357, 91.11872 | surveyed | Verified |
| South Chandpur Govt. Primary School | primary | 23.18590, 91.09993 | surveyed | Verified |
| Railway Govt. Primary School | primary | 23.25815, 91.12663 | approximate | Not verified |
| Laksam Pilot Girls' High School | high | 23.24153, 91.12115 | surveyed | Verified |
| Abed Nagar Dakhil Madrasah | madrasa | 23.26590, 91.09028 | surveyed | Verified |

## Duplicates and wrong names

No two markers have the same name. These pairs stand less than 25 m apart. Each pair is two different things, not one thing entered twice: a village and its school, two offices in one compound, a school and its field. The veterinary hospital has only a public listing beside the bus terminal, so its spot is not proved.

| Location | Location | Apart |
| --- | --- | --- |
| Mella | Mella J.C.C.K. High School | 0 m |
| Upazila Parishad | UNO Office | 0 m |
| Batakhali Eidgah | Batakhali Govt. Primary School | 7 m |
| Sreeyang Bazar | Sreeyang Govt. Primary School | 13 m |
| Laksam Bus Terminal | Govt. Veterinary Hospital | 17 m |
| Nawab Faizunnesa Govt. College | N.F.G. College Playground | 19 m |

## Conflicts that no open source settles

- **Azgara Bazar**: The listing stands 700 m from the Ajgara village label of the BBS atlas, and just inside Uttarda on our union outline.
- **Laksam Circle Police Office**: Two listings of the same office lie 750 m apart.
- **Chandpuri Shah Darbar Sharif**: Two listings agree within 40 m; a third stands about 1 km away.
- **A. Malek Institution (Railway High School)**: Two unrelated shops share this listing point, so it may be a street address.
- **Mohara Ideal School and College**: The listing shares its point with several others, so it is a rounded coordinate.
- **Al-Hedayah Women's Dakhil Madrasah**: The listing calls it Al-Hedayah Islamia Mohila Madrasah and has a low confidence of 0.50.

## Known by name only, not on the map

- Shahid Abul Khayer High School (শহীদ আবুল খায়ের উচ্চ বিদ্যালয়), Kandirpar: Only the name is known.
- Upazila Education Office (উপজেলা শিক্ষা অফিস), Laksam Municipality: It is listed on the upazila portal without an address.
- Upazila Land Office (উপজেলা ভূমি অফিস), Laksam Municipality: No open source gives its position.
- Municipality Auditorium (পৌর কমিউনিটি সেন্টার কাম অডিটোরিয়াম), Laksam Municipality: Work was inaugurated on 6 December 2019 (press photo, public domain). No open source gives its position.

## Mapped, but without a marker

Small named entries on OpenStreetMap that the game does not mark:

- Nabab's Dine (restaurant), 23.22983, 91.11604, [node 8399182639](https://www.openstreetmap.org/node/8399182639)

## Every named place

### Laksam Municipality

| Location | Bengali name | Type | Verified coordinates | Source | Previous position | Corrected position | Status | Why |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Laksam Junction | লাকসাম জংশন | railway | 23.25486, 91.12334 | OpenStreetMap [way 1205403453](https://www.openstreetmap.org/way/1205403453) | 23.25486, 91.12334 | unchanged | Verified | on OpenStreetMap |
| Laksam Stadium | লাকসাম স্টেডিয়াম | public | 23.24746, 91.12130 | OpenStreetMap [way 315571214](https://www.openstreetmap.org/way/315571214) | 23.24746, 91.12130 | unchanged | Verified | on OpenStreetMap |
| North Laksam Dakatia Bridge | উত্তর লাকসাম ডাকাতিয়া ব্রিজ | landmark | 23.24347, 91.11801 | OpenStreetMap [way 1303824855](https://www.openstreetmap.org/way/1303824855) | 23.24347, 91.11801 | unchanged | Verified | on OpenStreetMap |
| Laksam Bazaar | লাকসাম বাজার | market | 23.24141, 91.11967 | published address, photograph or estimate | 23.24141, 91.11967 | unchanged | Not verified: approximate | - |
| Laksam Bus Stop, Bypass | লাকসাম বাস স্টপ | transport | 23.23822, 91.12374 | OpenStreetMap [node 11282998667](https://www.openstreetmap.org/node/11282998667) | 23.23822, 91.12374 | unchanged | Verified | on OpenStreetMap |
| Laksam Bus Terminal | লাকসাম বাস টার্মিনাল | transport | 23.23722, 91.12357 | OpenStreetMap [way 1217710217](https://www.openstreetmap.org/way/1217710217) | 23.23722, 91.12357 | unchanged | Verified | on OpenStreetMap |
| Jagannath Dighi | জগন্নাথ দীঘি | landmark | 23.23773, 91.12097 | OpenStreetMap [way 361659749](https://www.openstreetmap.org/way/361659749) | 23.23773, 91.12097 | unchanged | Verified | on OpenStreetMap |
| Upazila Health Complex | উপজেলা স্বাস্থ্য কমপ্লেক্স | government | 23.23403, 91.11746 | OpenStreetMap [way 660867780](https://www.openstreetmap.org/way/660867780) | 23.23403, 91.11746 | unchanged | Verified | on OpenStreetMap |
| Upazila Parishad | উপজেলা পরিষদ | government | 23.23216, 91.11525 | OpenStreetMap [relation 18521559](https://www.openstreetmap.org/relation/18521559) | 23.23216, 91.11525 | unchanged | Verified | on OpenStreetMap |
| Fatehpur | ফতেপুর | market | 23.23122, 91.12273 | OpenStreetMap [node 12167685612](https://www.openstreetmap.org/node/12167685612) | 23.23122, 91.12273 | unchanged | Verified | on OpenStreetMap |
| Nawab Faizunnesa House | নবাব ফয়জুন্নেছার বাড়ি | landmark | 23.22979, 91.11345 | OpenStreetMap [way 404534372](https://www.openstreetmap.org/way/404534372) | 23.22979, 91.11345 | unchanged | Verified | on OpenStreetMap |
| Nawab Faizunnesa Govt. College | নওয়াব ফয়জুন্নেছা সরকারি কলেজ | college | 23.22878, 91.11237 | OpenStreetMap [node 12167685538](https://www.openstreetmap.org/node/12167685538) | 23.22878, 91.11237 | unchanged | Verified | on OpenStreetMap |
| Nawab Faizunnesa Jame Masjid | নবাব ফয়জুন্নেছা জামে মসজিদ | landmark | 23.22961, 91.11315 | OpenStreetMap [way 956367932](https://www.openstreetmap.org/way/956367932) | 23.22961, 91.11315 | unchanged | Verified | on OpenStreetMap |
| N.F.G. College Playground | কলেজ খেলার মাঠ | public | 23.22869, 91.11253 | OpenStreetMap [way 432344873](https://www.openstreetmap.org/way/432344873) | 23.22869, 91.11253 | unchanged | Verified | on OpenStreetMap |
| Gondamara Mosque | গন্ডামারা মসজিদ | landmark | 23.24461, 91.12872 | OpenStreetMap [way 315573030](https://www.openstreetmap.org/way/315573030) | 23.24461, 91.12872 | unchanged | Verified | on OpenStreetMap |
| Palash Cinema Hall | পলাশ সিনেমা হল | public | 23.24852, 91.12190 | OpenStreetMap [way 960722299](https://www.openstreetmap.org/way/960722299) | 23.24852, 91.12190 | unchanged | Verified | on OpenStreetMap |
| Fatehpur Road Bridge | ফতেপুর সড়ক সেতু | landmark | 23.23070, 91.12513 | OpenStreetMap [way 1193711829](https://www.openstreetmap.org/way/1193711829) | 23.23070, 91.12513 | unchanged | Verified | on OpenStreetMap |
| Dhaka-Chittagong Railway Bridge | ঢাকা-চট্টগ্রাম রেল সেতু | landmark | 23.23837, 91.12779 | OpenStreetMap [way 1205403438](https://www.openstreetmap.org/way/1205403438) | 23.23837, 91.12779 | unchanged | Verified | on OpenStreetMap |
| Daulatganj Railway Station | দৌলতগঞ্জ রেলস্টেশন | railway | 23.23548, 91.11957 | Wikidata Q60454838 | 23.23573, 91.11922 | 23.23548, 91.11957 (moved 46 m) | Verified | Wikidata Q60454838 and a public listing lie 45 m apart; on the mapped railway |
| AG Tower | এ জি টাওয়ার | landmark | 23.23805, 91.12492 | published address, photograph or estimate | not on the map | added | Not verified: approximate | - |
| Pilot School Market | পাইলট স্কুল মার্কেট | landmark | 23.23866, 91.12163 | published address, photograph or estimate | not on the map | added | Not verified: approximate | - |
| Laksam Police Station | লাকসাম থানা | government | 23.23977, 91.11892 | Overture listing aaeb92f7 | 23.23977, 91.11892 | unchanged | Not verified: one public listing | - |
| Laksam Fire Station | লাকসাম ফায়ার সার্ভিস | government | 23.23818, 91.12665 | Overture listing 64bc28f2 | 23.23818, 91.12665 | unchanged | Not verified: one public listing | - |
| Laksam Govt. Pilot High School | লাকসাম সরকারি পাইলট উচ্চ বিদ্যালয় | high | 23.23808, 91.12207 | Overture listing 8fd8b722 | 23.23808, 91.12207 | unchanged | Verified | Wikidata Q57633413 and a public listing lie 14 m apart |
| Laksam Jagannath Temple | লাকসাম জগন্নাথ মন্দির | worship | 23.23733, 91.12187 | Overture listing 425654fe | 23.23733, 91.12187 | unchanged | Not verified: one public listing | - |
| Laksam General Hospital | লাকসাম জেনারেল হাসপাতাল | public | 23.23555, 91.12420 | Overture listing c14d32d5 | 23.23555, 91.12420 | unchanged | Not verified: one public listing | - |
| Rajghat Bridge | রাজঘাট সংযোগ সেতু | landmark | 23.23943, 91.11723 | Overture listing 5b948ef3 | 23.23943, 91.11723 | unchanged | Not verified: one public listing | - |
| Gazimura Kamil Madrasah | গাজীমুড়া কামিল মাদ্রাসা | madrasa | 23.22844, 91.11934 | Overture listing 5e24c317 | 23.22844, 91.11934 | unchanged | Verified | a public listing and the government GPS survey agree within 37 m |
| Kanakshree Govt. Primary School | কনকশ্রী সরকারি প্রাথমিক বিদ্যালয় | primary | 23.25152, 91.13749 | Overture listing f0370790 | 23.25152, 91.13749 | unchanged | Not verified: one public listing | - |
| Kundra Govt. Primary School | কুন্দ্রা সরকারি প্রাথমিক বিদ্যালয় | primary | 23.25785, 91.13803 | Overture listing 8fabd858 | 23.25785, 91.13803 | unchanged | Verified | a public listing and the government GPS survey agree within 19 m |
| Batakhali Eidgah | বাতাখালী কেন্দ্রীয় ঈদগাহ | worship | 23.22884, 91.10100 | Overture listing abc14177 | 23.22884, 91.10100 | unchanged | Not verified: one public listing | - |
| Mudaffarganj Road Bridge | মুদাফফরগঞ্জ সড়ক সেতু | landmark | 23.26393, 91.11606 | OpenStreetMap [way 549530718](https://www.openstreetmap.org/way/549530718) | 23.26393, 91.11606 | unchanged | Verified | on OpenStreetMap |
| Amana Medical Center | আমানা মেডিকেল সেন্টার | public | 23.24200, 91.11998 | OpenStreetMap [way 315702331](https://www.openstreetmap.org/way/315702331) | not on the map | added | Verified | on OpenStreetMap |
| Nawab Faizunnesa Girls' Hostel | নবাব ফয়জুন্নেছা মহিলা হোস্টেল | public | 23.23069, 91.11477 | OpenStreetMap [way 432343103](https://www.openstreetmap.org/way/432343103) | not on the map | added | Verified | on OpenStreetMap |
| Cambrian School Laksam | ক্যামব্রিয়ান স্কুল লাকসাম | high | 23.24415, 91.12791 | OpenStreetMap [way 315572958](https://www.openstreetmap.org/way/315572958) | 23.24415, 91.12791 | unchanged | Verified | on OpenStreetMap |
| Laksam Atim Khana | লাকসাম এতিমখানা | public | 23.24466, 91.12799 | OpenStreetMap [way 315574093](https://www.openstreetmap.org/way/315574093) | 23.24466, 91.12799 | unchanged | Verified | on OpenStreetMap |
| Nosratpur Govt. Primary School | নসরতপুর সরকারি প্রাথমিক বিদ্যালয় | primary | 23.25270, 91.11973 | Government GPS survey 2006 | 23.25302, 91.11963 | 23.25270, 91.11973 (moved 36 m) | Verified | government GPS survey at the school, 2006 |
| Railway Govt. Primary School | রেলওয়ে সরকারি প্রাথমিক বিদ্যালয় | primary | 23.25815, 91.12663 | published address, photograph or estimate | not on the map | added | Not verified: approximate | - |
| Komardoga Govt. Primary School | কোমারডোগা সরকারি প্রাথমিক বিদ্যালয় | primary | 23.24840, 91.13582 | Government GPS survey 2006 | 23.24881, 91.13583 | 23.24840, 91.13582 (moved 45 m) | Verified | government GPS survey at the school, 2006 |
| Paschimgaon Model Govt. Primary School | পশ্চিমগাঁও মডেল সরকারি প্রাথমিক বিদ্যালয় | primary | 23.23055, 91.11753 | Government GPS survey 2006 | 23.23378, 91.10415 | 23.23055, 91.11753 (moved 1415 m) | Verified | government GPS survey at the school, 2006 |
| Gazimura Govt. Primary School | গাজীমুড়া সরকারি প্রাথমিক বিদ্যালয় | primary | 23.22850, 91.11627 | Government GPS survey 2006 | 23.22800, 91.11677 | 23.22850, 91.11627 (moved 75 m) | Verified | government GPS survey at the school, 2006 |
| Batakhali Govt. Primary School | বাতাখালী সরকারি প্রাথমিক বিদ্যালয় | primary | 23.22878, 91.10102 | Government GPS survey 2006 | 23.22893, 91.10106 | 23.22878, 91.10102 (moved 17 m) | Verified | government GPS survey at the school, 2006 |
| Daulatganj Govt. Primary School | দৌলতগঞ্জ সরকারি প্রাথমিক বিদ্যালয় | primary | 23.23817, 91.12540 | Government GPS survey 2006 | 23.23729, 91.12007 | 23.23817, 91.12540 (moved 554 m) | Verified | government GPS survey at the school, 2006 |
| Gunti Govt. Primary School | গুনতি সরকারি প্রাথমিক বিদ্যালয় | primary | 23.23628, 91.13960 | Government GPS survey 2006 | 23.23672, 91.13975 | 23.23628, 91.13960 (moved 51 m) | Verified | government GPS survey at the school, 2006 |
| Uttarkul Govt. Primary School | উত্তরকুল সরকারি প্রাথমিক বিদ্যালয় | primary | 23.22362, 91.13698 | Government GPS survey 2006 | 23.22405, 91.13721 | 23.22362, 91.13698 (moved 54 m) | Verified | government GPS survey at the school, 2006 |
| Kadra Govt. Primary School | কাদ্রা সরকারি প্রাথমিক বিদ্যালয় | primary | 23.23410, 91.13435 | Government GPS survey 2006 | 23.23448, 91.13445 | 23.23410, 91.13435 (moved 43 m) | Verified | government GPS survey at the school, 2006 |
| Dhamoicha Govt. Primary School | ধামৈচা সরকারি প্রাথমিক বিদ্যালয় | primary | 23.22908, 91.12918 | published address, photograph or estimate | 23.23156, 91.12955 | 23.22908, 91.12918 (moved 276 m) | Not verified: approximate | - |
| Mishri Govt. Primary School | মিশ্রি সরকারি প্রাথমিক বিদ্যালয় | primary | 23.26402, 91.11812 | published address, photograph or estimate | 23.26322, 91.12033 | 23.26402, 91.11812 (moved 243 m) | Not verified: approximate | - |
| North Paschimgaon Govt. Primary School | উত্তর পশ্চিমগাঁও সরকারি প্রাথমিক বিদ্যালয় | primary | 23.24320, 91.11257 | Government GPS survey 2006 | 23.24061, 91.10499 | 23.24320, 91.11257 (moved 827 m) | Verified | government GPS survey at the school, 2006 |
| Laksam Pilot Girls' High School | লাকসাম পাইলট বালিকা উচ্চ বিদ্যালয় | high | 23.24153, 91.12115 | Government GPS survey 2006 | not on the map | added | Verified | government GPS survey at the school, 2006 |
| Nawab Faizunnessa and Badrunnessa High School | নবাব ফয়জুন্নেছা ও বদরুন্নেছা উচ্চ বিদ্যালয় | high | 23.23097, 91.11573 | village position only | 23.23097, 91.11573 | unchanged | Not verified: village only | - |
| A. Malek Institution (Railway High School) | এ. মালেক ইনস্টিটিউশন (রেলওয়ে হাই স্কুল) | high | 23.23845, 91.12730 | Overture listing dd99687e | 23.23845, 91.12730 | unchanged | Not verified: one public listing | Two unrelated shops share this listing point, so it may be a street address. |
| Al-Amin Institute | আল-আমিন ইনস্টিটিউট | high | 23.23476, 91.11549 | Overture listing 9092b3bc | 23.23476, 91.11549 | unchanged | Verified | a public listing and the government GPS survey agree within 11 m |
| Laksam Model College | লাকসাম মডেল কলেজ | college | 23.25102, 91.12218 | village position only | 23.25102, 91.12218 | unchanged | Not verified: village only | - |
| Al-Hedayah Women's Dakhil Madrasah | আল-হেদায়াহ মহিলা দাখিল মাদ্রাসা | madrasa | 23.23468, 91.11584 | Overture listing 2a5b5a32 | 23.23468, 91.11584 | unchanged | Not verified: one public listing | The listing calls it Al-Hedayah Islamia Mohila Madrasah and has a low confidence of 0.50. |
| Gopalpur Dakhil Madrasah | গোপালপুর দাখিল মাদ্রাসা | madrasa | 23.25220, 91.14735 | village position only | 23.25220, 91.14735 | unchanged | Not verified: village only | - |
| Laksam Umm Al Qura Madrasah | লাকসাম উম্মুল কুরা মাদ্রাসা | madrasa | 23.23864, 91.12998 | Overture listing 381797cd | 23.23864, 91.12998 | unchanged | Not verified: one public listing | - |
| Laksam Modern Polytechnic Institute | লাকসাম মডার্ন পলিটেকনিক ইনস্টিটিউট | college | 23.23983, 91.12346 | Overture listing 7dbc9fba | 23.23983, 91.12346 | unchanged | Not verified: one public listing | - |
| Laksam Municipality Building | লাকসাম পৌরসভা কার্যালয় | government | 23.24150, 91.12070 | published address, photograph or estimate | 23.24150, 91.12070 | unchanged | Not verified: approximate | - |
| UNO Office | উপজেলা নির্বাহী অফিসারের কার্যালয় | government | 23.23216, 91.11525 | village position only | 23.23216, 91.11525 | unchanged | Not verified: village only | - |
| Laksam Circle Police Office | লাকসাম সার্কেল অফিস, জেলা পুলিশ | government | 23.25535, 91.12121 | Overture listing a8a78a9c | 23.25535, 91.12121 | unchanged | Not verified: one public listing | Two listings of the same office lie 750 m apart. |
| Laksam Post Office | লাকসাম পোস্ট অফিস | government | 23.24006, 91.11927 | Overture listing 8b9a1257 | 23.24006, 91.11927 | unchanged | Not verified: one public listing | - |
| Govt. Veterinary Hospital | সরকারি পশু হাসপাতাল | government | 23.23737, 91.12351 | Overture listing e9d63e65 | 23.23737, 91.12351 | unchanged | Not verified: one public listing | - |

### Bakoi

| Location | Bengali name | Type | Verified coordinates | Source | Previous position | Corrected position | Status | Why |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Bizra Bazar | বিজরা বাজার | market | 23.31110, 91.08485 | Overture listing 6ca38847 | 23.31110, 91.08485 | unchanged | Not verified: one public listing | - |
| Rahmania Chira Sabuj School and College | রহমানিয়া চির সবুজ স্কুল অ্যান্ড কলেজ | college | 23.31177, 91.08426 | OpenStreetMap [way 336060326](https://www.openstreetmap.org/way/336060326) | 23.31177, 91.08426 | unchanged | Verified | on OpenStreetMap |
| Bizra Govt. Primary School | বিজরা সরকারি প্রাথমিক বিদ্যালয় | primary | 23.31137, 91.08427 | OpenStreetMap [way 336061031](https://www.openstreetmap.org/way/336061031) | 23.31137, 91.08427 | unchanged | Verified | on OpenStreetMap, and 13 m from the government GPS survey |
| Poranpur Bazar | পরানপুর বাজার | market | 23.28842, 91.06628 | OpenStreetMap [node 12169803398](https://www.openstreetmap.org/node/12169803398) | 23.28842, 91.06628 | unchanged | Verified | on OpenStreetMap |
| Kapastala | কাপসতলা | village | 23.32309, 91.09671 | OpenStreetMap [node 12169803400](https://www.openstreetmap.org/node/12169803400) | 23.32309, 91.09671 | unchanged | Verified | on OpenStreetMap |
| Bhabokpara Bazar | ভাবকপাড়া বাজার | market | 23.31317, 91.11704 | Overture listing 83f54d7e | 23.31317, 91.11704 | unchanged | Not verified: one public listing | - |
| Mowlobi Bari Pond | মৌলভী বাড়ি পুকুর | landmark | 23.31569, 91.08316 | OpenStreetMap [way 337159769](https://www.openstreetmap.org/way/337159769) | 23.31569, 91.08316 | unchanged | Verified | on OpenStreetMap |
| Nurpur Govt. Primary School | নুরপুর সরকারি প্রাথমিক বিদ্যালয় | primary | 23.30123, 91.10420 | Government GPS survey 2006 | 23.30136, 91.10361 | 23.30123, 91.10420 (moved 62 m) | Verified | government GPS survey at the school, 2006 |
| Kowar Govt. Primary School | কোয়ার সরকারি প্রাথমিক বিদ্যালয় | primary | 23.27422, 91.08060 | Government GPS survey 2006 | 23.27416, 91.08019 | 23.27422, 91.08060 (moved 42 m) | Verified | government GPS survey at the school, 2006 |
| Boroi Govt. Primary School | বরই সরকারি প্রাথমিক বিদ্যালয় | primary | 23.27552, 91.10713 | Government GPS survey 2006 | 23.27572, 91.10680 | 23.27552, 91.10713 (moved 40 m) | Verified | government GPS survey at the school, 2006 |
| Bhabokpara Govt. Primary School | ভাবকপাড়া সরকারি প্রাথমিক বিদ্যালয় | primary | 23.31163, 91.11133 | Government GPS survey 2006 | 23.31180, 91.11067 | 23.31163, 91.11133 (moved 71 m) | Verified | government GPS survey at the school, 2006 |
| Bakoi Govt. Primary School | বাকই সরকারি প্রাথমিক বিদ্যালয় | primary | 23.28415, 91.10332 | Government GPS survey 2006 | 23.28427, 91.10288 | 23.28415, 91.10332 (moved 47 m) | Verified | government GPS survey at the school, 2006 |
| Koitra Govt. Primary School | কৈত্রা সরকারি প্রাথমিক বিদ্যালয় | primary | 23.28740, 91.07833 | Government GPS survey 2006 | 23.28735, 91.07774 | 23.28740, 91.07833 (moved 60 m) | Verified | government GPS survey at the school, 2006 |
| Kapastala Govt. Primary School | কাপাসতলা সরকারি প্রাথমিক বিদ্যালয় | primary | 23.31882, 91.09832 | Government GPS survey 2006 | 23.31890, 91.09750 | 23.31882, 91.09832 (moved 84 m) | Verified | government GPS survey at the school, 2006 |
| Ashwadia Govt. Primary School | অশ্বদিয়া সরকারি প্রাথমিক বিদ্যালয় | primary | 23.29308, 91.08762 | Government GPS survey 2006 | 23.29308, 91.08704 | 23.29308, 91.08762 (moved 59 m) | Verified | government GPS survey at the school, 2006 |
| North Gazipur Govt. Primary School | উত্তর গাজীপুর সরকারি প্রাথমিক বিদ্যালয় | primary | 23.29625, 91.07142 | published address, photograph or estimate | 23.30054, 91.07124 | 23.29625, 91.07142 (moved 475 m) | Not verified: approximate | - |
| Koitra Hamidia Govt. Primary School | কৈত্রা হামিদিয়া সরকারি প্রাথমিক বিদ্যালয় | primary | 23.28312, 91.07643 | published address, photograph or estimate | 23.28713, 91.07952 | 23.28312, 91.07643 (moved 545 m) | Not verified: approximate | - |
| Shikaripara Govt. Primary School | শিকারীপাড়া সরকারি প্রাথমিক বিদ্যালয় | primary | 23.30357, 91.11872 | Government GPS survey 2006 | not on the map | added | Verified | government GPS survey at the school, 2006 |
| Ashwadia Ideal High School | অশ্বদিয়া আদর্শ উচ্চ বিদ্যালয় | high | 23.29485, 91.08349 | village position only | 23.29485, 91.08349 | unchanged | Not verified: village only | - |
| Jyotipal Mahathero Buddhist Orphanage High School | জ্যোতিঃপাল মহাথেরো উচ্চ বিদ্যালয় | high | 23.27408, 91.11407 | village position only | 23.27408, 91.11407 | unchanged | Not verified: village only | - |
| Boroigaon Girls' High School | বরইগাঁও বালিকা উচ্চ বিদ্যালয় | high | 23.27647, 91.10123 | village position only | 23.27647, 91.10123 | unchanged | Not verified: village only | - |
| Bhabokpara Janata High School | ভাবকপাড়া জনতা উচ্চ বিদ্যালয় | high | 23.31220, 91.10915 | village position only | 23.31220, 91.10915 | unchanged | Not verified: village only | - |
| Hatilota Dakhil Madrasah | হাতিলোটা দাখিল মাদ্রাসা | madrasa | 23.32229, 91.11086 | village position only | 23.32229, 91.11086 | unchanged | Not verified: village only | - |
| Mohanpur Alim Madrasah | মোহনপুর আলিম মাদ্রাসা | madrasa | 23.29488, 91.10774 | village position only | 23.29488, 91.10774 | unchanged | Not verified: village only | - |
| Bizra Naziria Fazil Madrasah | বিজরা নাজিরিয়া ফাযিল মাদ্রাসা | madrasa | 23.31105, 91.08737 | village position only | 23.31105, 91.08737 | unchanged | Not verified: village only | - |

### Mudaffarganj North and South

| Location | Bengali name | Type | Verified coordinates | Source | Previous position | Corrected position | Status | Why |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Mudaffarganj | মুদাফফরগঞ্জ | market | 23.26985, 91.04599 | OpenStreetMap [node 2451682843](https://www.openstreetmap.org/node/2451682843) | 23.26985, 91.04599 | unchanged | Verified | on OpenStreetMap |
| Mudaffarganj Bus Stand | মুদাফফরগঞ্জ বাস স্ট্যান্ড | transport | 23.26977, 91.04494 | Overture listing b7cee9b5 | 23.26977, 91.04494 | unchanged | Not verified: one public listing | - |
| Mudaffarganj Hospital | মুদাফফরগঞ্জ হাসপাতাল | public | 23.27219, 91.04909 | OpenStreetMap [way 337159943](https://www.openstreetmap.org/way/337159943) | 23.27219, 91.04909 | unchanged | Verified | on OpenStreetMap |
| Ali Nowab School and College | আলী নওয়াব স্কুল অ্যান্ড কলেজ | college | 23.27107, 91.04381 | Overture listing b2490e5b | 23.27107, 91.04381 | unchanged | Not verified: one public listing | - |
| Chandpur Highway Bridge | চাঁদপুর মহাসড়ক সেতু | landmark | 23.26916, 91.04282 | OpenStreetMap [way 1243452700](https://www.openstreetmap.org/way/1243452700) | 23.26916, 91.04282 | unchanged | Verified | on OpenStreetMap |
| Mudaffarganj Brickfield | মুদাফফরগঞ্জ ইটভাটা | landmark | 23.27343, 91.04940 | OpenStreetMap [way 337160177](https://www.openstreetmap.org/way/337160177) | not on the map | added | Verified | on OpenStreetMap |
| Bamonda Govt. Primary School | বামন্ডা সরকারি প্রাথমিক বিদ্যালয় | primary | 23.25943, 91.06924 | OpenStreetMap [way 1355127240](https://www.openstreetmap.org/way/1355127240) | 23.25943, 91.06924 | unchanged | Verified | on OpenStreetMap, and 26 m from the government GPS survey |
| Aushpara Govt. Primary School | আউশপাড়া সরকারি প্রাথমিক বিদ্যালয় | primary | 23.24197, 91.06374 | Government GPS survey 2006 | 23.24008, 91.06185 | 23.24197, 91.06374 (moved 286 m) | Verified | government GPS survey at the school, 2006 |
| Torab Ali High School | তোরাব আলী হাই স্কুল | high | 23.23183, 91.05695 | OpenStreetMap [way 1306721402](https://www.openstreetmap.org/way/1306721402) | 23.23183, 91.05695 | unchanged | Verified | on OpenStreetMap |
| Chandpur Railway Bridge | চাঁদপুর রেল সেতু | landmark | 23.23390, 91.04489 | OpenStreetMap [way 355217662](https://www.openstreetmap.org/way/355217662) | 23.23390, 91.04489 | unchanged | Verified | on OpenStreetMap |
| Chitoshi Station | চিতোষী স্টেশন | railway | 23.23572, 91.02936 | OpenStreetMap [node 2571319154](https://www.openstreetmap.org/node/2571319154) | 23.23572, 91.02936 | unchanged | Verified | on OpenStreetMap |
| Jalal Memorial High School | জালাল মেমোরিয়াল হাই স্কুল | high | 23.23618, 91.03153 | Overture listing 417b57e0 | 23.23618, 91.03153 | unchanged | Not verified: one public listing | - |
| Nurul Amin Mazumder Degree College | নুরুল আমিন মজুমদার ডিগ্রি কলেজ | college | 23.22813, 91.02981 | Overture listing 1e409d82 | 23.22813, 91.02981 | unchanged | Not verified: one public listing | - |
| Noapara | নোয়াপাড়া | village | 23.22083, 91.03789 | OpenStreetMap [node 10229673289](https://www.openstreetmap.org/node/10229673289) | 23.22083, 91.03789 | unchanged | Verified | on OpenStreetMap |
| Razapur | রাজাপুর | village | 23.21539, 91.03615 | OpenStreetMap [node 10229661641](https://www.openstreetmap.org/node/10229661641) | 23.21539, 91.03615 | unchanged | Verified | on OpenStreetMap |
| Razapur High School | রাজাপুর উচ্চ বিদ্যালয় | high | 23.21463, 91.03490 | OpenStreetMap [node 11340735578](https://www.openstreetmap.org/node/11340735578) | 23.21463, 91.03490 | unchanged | Verified | on OpenStreetMap |
| Sreeyang Bazar | শ্রীয়াং বাজার | market | 23.21657, 91.05074 | OpenStreetMap [way 1118498178](https://www.openstreetmap.org/way/1118498178) | 23.21657, 91.05074 | unchanged | Verified | on OpenStreetMap |
| Sreeyang ASR High School | শ্রীয়াং এএসআর উচ্চ বিদ্যালয় | high | 23.21644, 91.05168 | OpenStreetMap [node 10229640990](https://www.openstreetmap.org/node/10229640990) | 23.21644, 91.05168 | unchanged | Verified | on OpenStreetMap |
| Kaliapur Darbar Sharif | কালিয়াপুর দরবার শরীফ | worship | 23.20937, 91.06110 | published address, photograph or estimate | 23.20937, 91.06110 | unchanged | Verified | 4 photographs of it, from 2022 and 2026, were taken 25 to 61 m from here, by their GPS tags; which outline is the shrine is our reading |
| Kaliapur | কালিয়াপুর | village | 23.20944, 91.05851 | OpenStreetMap [node 10229661041](https://www.openstreetmap.org/node/10229661041) | 23.20944, 91.05851 | unchanged | Verified | on OpenStreetMap |
| Chatitala | চাটিতলা | village | 23.21167, 91.06434 | OpenStreetMap [node 10229687720](https://www.openstreetmap.org/node/10229687720) | 23.21167, 91.06434 | unchanged | Verified | on OpenStreetMap |
| Rajapur Govt. Primary School | রাজাপুর সরকারি প্রাথমিক বিদ্যালয় | primary | 23.21483, 91.03510 | OpenStreetMap [node 11340735579](https://www.openstreetmap.org/node/11340735579) | 23.21483, 91.03510 | unchanged | Verified | on OpenStreetMap, and 5 m from the government GPS survey |
| Mudaffarganj Fazil Degree Madrasah | মুদাফফরগঞ্জ ফাযিল ডিগ্রি মাদরাসা | madrasa | 23.26938, 91.04463 | Overture listing 8607adf9 | 23.26938, 91.04463 | unchanged | Not verified: one public listing | - |
| Sreeyang Govt. Primary School | শ্রীয়াং সরকারি প্রাথমিক বিদ্যালয় | primary | 23.21660, 91.05062 | OpenStreetMap [way 1118499263](https://www.openstreetmap.org/way/1118499263) | 23.21660, 91.05062 | unchanged | Verified | on OpenStreetMap, and 28 m from the government GPS survey |
| Sreeyang Village | শ্রীয়াং গ্রাম | village | 23.21536, 91.05050 | OpenStreetMap [node 10229618393](https://www.openstreetmap.org/node/10229618393) | 23.21536, 91.05050 | unchanged | Verified | on OpenStreetMap |
| Chikonia Govt. Primary School | চিকোনিয়া সরকারি প্রাথমিক বিদ্যালয় | primary | 23.26417, 91.04857 | Government GPS survey 2006 | 23.26391, 91.04808 | 23.26417, 91.04857 (moved 58 m) | Verified | government GPS survey at the school, 2006 |
| Fulhara Govt. Primary School | ফুলহরা সরকারি প্রাথমিক বিদ্যালয় | primary | 23.24183, 91.04430 | Government GPS survey 2006 | 23.24155, 91.04403 | 23.24183, 91.04430 (moved 41 m) | Verified | government GPS survey at the school, 2006 |
| Kagoiya Govt. Primary School | কাগৈয়া সরকারি প্রাথমিক বিদ্যালয় | primary | 23.23432, 91.04600 | Government GPS survey 2006 | 23.23545, 91.05449 | 23.23432, 91.04600 (moved 878 m) | Verified | government GPS survey at the school, 2006 |
| Baurtala Govt. Primary School | বাউরতলা সরকারি প্রাথমিক বিদ্যালয় | primary | 23.27152, 91.06072 | Government GPS survey 2006 | 23.27136, 91.06024 | 23.27152, 91.06072 (moved 52 m) | Verified | government GPS survey at the school, 2006 |
| Pashapur Govt. Primary School | পাশাপুর সরকারি প্রাথমিক বিদ্যালয় | primary | 23.26102, 91.05910 | Government GPS survey 2006 | 23.26080, 91.05868 | 23.26102, 91.05910 (moved 49 m) | Verified | government GPS survey at the school, 2006 |
| Poranpur Govt. Primary School | পরানপুর সরকারি প্রাথমিক বিদ্যালয় | primary | 23.23322, 91.03710 | Government GPS survey 2006 | 23.23287, 91.03687 | 23.23322, 91.03710 (moved 46 m) | Verified | government GPS survey at the school, 2006 |
| Dhankuia Govt. Primary School | ধানকুইয়া সরকারি প্রাথমিক বিদ্যালয় | primary | 23.25190, 91.05568 | Government GPS survey 2006 | 23.25168, 91.05538 | 23.25190, 91.05568 (moved 38 m) | Verified | government GPS survey at the school, 2006 |
| West Jagatpur Govt. Primary School | পশ্চিম জগতপুর সরকারি প্রাথমিক বিদ্যালয় | primary | 23.22623, 91.04255 | Government GPS survey 2006 | 23.22594, 91.04240 | 23.22623, 91.04255 (moved 35 m) | Verified | government GPS survey at the school, 2006 |
| Pashapur Women's Dakhil Madrasah | পাশাপুর মহিলা দাখিল মাদ্রাসা | madrasa | 23.25909, 91.06100 | village position only | 23.25909, 91.06100 | unchanged | Not verified: village only | - |
| Kaliapur Alim Madrasah | কালিয়াপুর আলিম মাদ্রাসা | madrasa | 23.20747, 91.05690 | Government GPS survey 2006 | 23.20731, 91.05699 | 23.20747, 91.05690 (moved 20 m) | Verified | government GPS survey at the school, 2006 |
| Aushpara Fazil Madrasah | আউশপাড়া ফাযিল মাদ্রাসা | madrasa | 23.24507, 91.06557 | village position only | 23.24507, 91.06557 | unchanged | Not verified: village only | - |

### Kandirpar

| Location | Bengali name | Type | Verified coordinates | Source | Previous position | Corrected position | Status | Why |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Bhakadda High School | ভাকড্যা উচ্চ বিদ্যালয় | high | 23.24518, 91.08416 | OpenStreetMap [way 1243452669](https://www.openstreetmap.org/way/1243452669) | 23.24518, 91.08416 | unchanged | Verified | on OpenStreetMap |
| Bhakadda Govt. Primary School | ভাকড্যা সরকারি প্রাথমিক বিদ্যালয় | primary | 23.24531, 91.08355 | OpenStreetMap [way 1243452671](https://www.openstreetmap.org/way/1243452671) | 23.24531, 91.08355 | unchanged | Verified | on OpenStreetMap, and 53 m from the government GPS survey |
| Bainnapara Jame Masjid | ভাকড্যা বাইন্নাপাড়া জামে মসজিদ | worship | 23.24510, 91.08333 | OpenStreetMap [way 1243452676](https://www.openstreetmap.org/way/1243452676) | 23.24510, 91.08333 | unchanged | Verified | on OpenStreetMap |
| Kamodda | কামড্ডা | village | 23.25104, 91.07928 | OpenStreetMap [way 1443205611](https://www.openstreetmap.org/way/1443205611) | 23.25154, 91.07980 | 23.25104, 91.07928 (moved 76 m) | Verified | on OpenStreetMap |
| Purna-Jyoti Buddhist Temple | পূর্ণজ্যোতি বৌদ্ধ বিহার | worship | 23.25550, 91.11100 | Overture listing a0ad9801 | 23.25550, 91.11100 | unchanged | Not verified: one public listing | - |
| Anowara Momin Dakhil Madrasah | আনোয়ারা মোমিন দাখিল মাদ্রাসা | madrasa | 23.23322, 91.09116 | Overture listing 10675019 | 23.23322, 91.09116 | unchanged | Not verified: one public listing | - |
| Bara Keshtola High School | বড় কেশতলা বহুমুখী উচ্চ বিদ্যালয় | high | 23.22669, 91.08971 | Overture listing 99be38c7 | 23.22669, 91.08971 | unchanged | Not verified: one public listing | - |
| Kandirpar Railway Bridge | কান্দিরপাড় রেল সেতু | landmark | 23.23105, 91.07246 | OpenStreetMap [way 1315056007](https://www.openstreetmap.org/way/1315056007) | 23.23105, 91.07246 | unchanged | Verified | on OpenStreetMap |
| Brickfields on the Mudaffarganj Road | ইটভাটা | landmark | 23.26250, 91.10348 | OpenStreetMap [way 337160976](https://www.openstreetmap.org/way/337160976) | not on the map | added | Verified | on OpenStreetMap |
| Bhakadda Eidgah | ভাকড্যা ঈদগাহ ময়দান | worship | 23.24431, 91.08286 | OpenStreetMap [way 1243452680](https://www.openstreetmap.org/way/1243452680) | 23.24431, 91.08286 | unchanged | Verified | on OpenStreetMap |
| Mohara Ideal School and College | মোহরা আইডিয়াল স্কুল অ্যান্ড কলেজ | college | 23.26669, 91.10000 | Overture listing 3e36623a | 23.26669, 91.10000 | unchanged | Not verified: one public listing | The listing shares its point with several others, so it is a rounded coordinate. |
| Kandirpar Govt. Primary School | কান্দিরপাড় সরকারি প্রাথমিক বিদ্যালয় | primary | 23.23648, 91.09865 | Government GPS survey 2006 | 23.24369, 91.09740 | 23.23648, 91.09865 (moved 808 m) | Verified | government GPS survey at the school, 2006 |
| Monohorpur Govt. Primary School | মনোহরপুর সরকারি প্রাথমিক বিদ্যালয় | primary | 23.25723, 91.10568 | Government GPS survey 2006 | 23.25741, 91.10548 | 23.25723, 91.10568 (moved 29 m) | Verified | government GPS survey at the school, 2006 |
| Singjor Govt. Primary School | সিংজোড় সরকারি প্রাথমিক বিদ্যালয় | primary | 23.22062, 91.08585 | Government GPS survey 2006 | 23.22067, 91.08592 | 23.22062, 91.08585 (moved 9 m) | Verified | government GPS survey at the school, 2006 |
| Chengachal Govt. Primary School | চেংগাচাল সরকারি প্রাথমিক বিদ্যালয় | primary | 23.25908, 91.08445 | Government GPS survey 2006 | 23.26555, 91.08064 | 23.25908, 91.08445 (moved 815 m) | Verified | government GPS survey at the school, 2006 |
| Salepur Govt. Primary School | সালেপুর সরকারি প্রাথমিক বিদ্যালয় | primary | 23.22942, 91.07693 | published address, photograph or estimate | 23.22835, 91.07688 | 23.22942, 91.07693 (moved 118 m) | Not verified: approximate | - |
| Chhongaon Govt. Primary School | ছনগাঁও সরকারি প্রাথমিক বিদ্যালয় | primary | 23.25112, 91.10072 | Government GPS survey 2006 | 23.25122, 91.10057 | 23.25112, 91.10072 (moved 19 m) | Verified | government GPS survey at the school, 2006 |
| Hamirabag Govt. Primary School | হামিরাবাগ সরকারি প্রাথমিক বিদ্যালয় | primary | 23.21632, 91.06920 | Government GPS survey 2006 | 23.22255, 91.06983 | 23.21632, 91.06920 (moved 693 m) | Verified | government GPS survey at the school, 2006 |
| Chandgaon Govt. Primary School | চাঁদগাও সরকারি প্রাথমিক বিদ্যালয় | primary | 23.26863, 91.09195 | Government GPS survey 2006 | 23.26867, 91.09159 | 23.26863, 91.09195 (moved 37 m) | Verified | government GPS survey at the school, 2006 |
| Ashwatala Govt. Primary School | অশ্বতলা সরকারি প্রাথমিক বিদ্যালয় | primary | 23.25062, 91.11077 | Government GPS survey 2006 | 23.25081, 91.11067 | 23.25062, 91.11077 (moved 24 m) | Verified | government GPS survey at the school, 2006 |
| Iruain Govt. Primary School | ইরুয়াইন সরকারি প্রাথমিক বিদ্যালয় | primary | 23.23740, 91.09283 | published address, photograph or estimate | 23.23758, 91.08891 | 23.23740, 91.09283 (moved 401 m) | Not verified: approximate | - |
| Kamodda Govt. Primary School | কামড্ডা সরকারি প্রাথমিক বিদ্যালয় | primary | 23.25433, 91.08037 | Government GPS survey 2006 | 23.25433, 91.08013 | 23.25433, 91.08037 (moved 25 m) | Verified | government GPS survey at the school, 2006 |
| M.A. Bari Dakhil Madrasah | এম. এ. বারী দাখিল মাদ্রাসা | madrasa | 23.24583, 91.09222 | Government GPS survey 2006 | 23.24052, 91.08706 | 23.24583, 91.09222 (moved 790 m) | Verified | government GPS survey at the school, 2006 |
| Abed Nagar Dakhil Madrasah | আবেদ নগর দাখিল মাদ্রাসা | madrasa | 23.26590, 91.09028 | Government GPS survey 2006 | not on the map | added | Verified | government GPS survey at the school, 2006 |

### Gobindapur

| Location | Bengali name | Type | Verified coordinates | Source | Previous position | Corrected position | Status | Why |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Gobindapur | গোবিন্দপুর | village | 23.21375, 91.10757 | OpenStreetMap [node 12167826809](https://www.openstreetmap.org/node/12167826809) | 23.21375, 91.10757 | unchanged | Verified | on OpenStreetMap |
| Mohammadpur | মোহাম্মদপুর | village | 23.22144, 91.10315 | OpenStreetMap [node 12167826807](https://www.openstreetmap.org/node/12167826807) | 23.22144, 91.10315 | unchanged | Verified | on OpenStreetMap |
| Ichapura Bazar | ইছাপুরা বাজার | market | 23.21656, 91.08099 | OpenStreetMap [node 12101758547](https://www.openstreetmap.org/node/12101758547) | 23.21656, 91.08099 | unchanged | Verified | on OpenStreetMap |
| Ichapura Govt. Primary School | ইছাপুরা সরকারি প্রাথমিক বিদ্যালয় | primary | 23.21639, 91.08233 | OpenStreetMap [way 1306721398](https://www.openstreetmap.org/way/1306721398) | 23.21639, 91.08233 | unchanged | Verified | on OpenStreetMap, and 63 m from the government GPS survey |
| Shatghor | সাতঘর | village | 23.21548, 91.07762 | OpenStreetMap [node 12650354999](https://www.openstreetmap.org/node/12650354999) | 23.21548, 91.07762 | unchanged | Verified | on OpenStreetMap |
| Polkot | পলকোট | village | 23.18913, 91.10585 | OpenStreetMap [node 11363584039](https://www.openstreetmap.org/node/11363584039) | 23.18913, 91.10585 | unchanged | Verified | on OpenStreetMap |
| Angaria | আঙ্গারিয়া | village | 23.18224, 91.10306 | OpenStreetMap [node 11363583670](https://www.openstreetmap.org/node/11363583670) | 23.18224, 91.10306 | unchanged | Verified | on OpenStreetMap |
| Chandpuri Shah Darbar Sharif | চাঁদপুরীশাহ্ দরবার শরীফ | worship | 23.18139, 91.09378 | Overture listing 81311242 | 23.18139, 91.09378 | unchanged | Not verified: one public listing | Two listings agree within 40 m; a third stands about 1 km away. |
| Betihati Jame Mosque | বেতিহাটি জামে মসজিদ | worship | 23.20877, 91.07972 | village position only | 23.20877, 91.07972 | unchanged | Not verified: village only | - |
| Mella | মেল্লা | village | 23.17110, 91.09550 | OpenStreetMap [node 10032776204](https://www.openstreetmap.org/node/10032776204) | 23.17110, 91.09550 | unchanged | Verified | on OpenStreetMap |
| Ichapura | ইছাপুরা | village | 23.21610, 91.08509 | OpenStreetMap [node 12167826808](https://www.openstreetmap.org/node/12167826808) | 23.21610, 91.08509 | unchanged | Verified | on OpenStreetMap |
| Shatghor Ansaria Madrasah | সাতঘর আনছারীয়া নূরানী হাফেজিয়া মাদ্রাসা ও এতিমখানা | madrasa | 23.21570, 91.08044 | OpenStreetMap [way 1366028470](https://www.openstreetmap.org/way/1366028470) | 23.21570, 91.08044 | unchanged | Verified | on OpenStreetMap |
| Polkot Dighi | পলকোট দীঘি | landmark | 23.18841, 91.10677 | OpenStreetMap [way 1225365636](https://www.openstreetmap.org/way/1225365636) | 23.18841, 91.10677 | unchanged | Verified | on OpenStreetMap |
| Angaria Choto Dighi | আঙ্গারিয়া ছোট দিঘী | landmark | 23.17757, 91.10143 | OpenStreetMap [way 1044416870](https://www.openstreetmap.org/way/1044416870) | 23.17757, 91.10143 | unchanged | Verified | on OpenStreetMap |
| South Chandpur Govt. Primary School | দক্ষিণ চাঁদপুর সরকারি প্রাথমিক বিদ্যালয় | primary | 23.18590, 91.09993 | Government GPS survey 2006 | not on the map | added | Verified | government GPS survey at the school, 2006 |
| Gobindapur Govt. Primary School | গোবিন্দপুর সরকারি প্রাথমিক বিদ্যালয় | primary | 23.21267, 91.10780 | published address, photograph or estimate | 23.21387, 91.11188 | 23.21267, 91.10780 (moved 437 m) | Not verified: approximate | - |
| Ichapura East Govt. Primary School | ইছাপুরা পূর্ব সরকারি প্রাথমিক বিদ্যালয় | primary | 23.21668, 91.09052 | Government GPS survey 2006 | 23.21676, 91.09065 | 23.21668, 91.09052 (moved 16 m) | Verified | government GPS survey at the school, 2006 |
| Mohammadpur Govt. Primary School | মোহাম্মদপুর সরকারি প্রাথমিক বিদ্যালয় | primary | 23.22658, 91.10670 | Government GPS survey 2006 | 23.22628, 91.10747 | 23.22658, 91.10670 (moved 86 m) | Verified | government GPS survey at the school, 2006 |
| Mella Govt. Primary School | মেল্লা সরকারি প্রাথমিক বিদ্যালয় | primary | 23.17082, 91.09688 | Government GPS survey 2006 | 23.17094, 91.09745 | 23.17082, 91.09688 (moved 59 m) | Verified | government GPS survey at the school, 2006 |
| Gazirpar Govt. Primary School | গাজীরপাড় সরকারি প্রাথমিক বিদ্যালয় | primary | 23.19373, 91.09483 | Government GPS survey 2006 | 23.19383, 91.09519 | 23.19373, 91.09483 (moved 39 m) | Verified | government GPS survey at the school, 2006 |
| Gobindapur Union High School | গোবিন্দপুর ইউনিয়ন উচ্চ বিদ্যালয় | high | 23.21582, 91.11068 | village position only | 23.21582, 91.11068 | unchanged | Not verified: village only | - |
| Ichhapura Central High School | ইছাপুরা সেন্ট্রাল উচ্চ বিদ্যালয় | high | 23.21657, 91.08203 | village position only | 23.21657, 91.08203 | unchanged | Not verified: village only | - |
| Mella J.C.C.K. High School | মেল্লা জে.সি.সি.কে. উচ্চ বিদ্যালয় | high | 23.17110, 91.09550 | village position only | 23.17110, 91.09550 | unchanged | Not verified: village only | - |
| Narayanpur O.S. Dakhil Madrasah | নারায়ণপুর ও.এস. দাখিল মাদ্রাসা | madrasa | 23.19053, 91.09540 | OpenStreetMap [node 6186165430](https://www.openstreetmap.org/node/6186165430) | 23.19053, 91.09540 | unchanged | Verified | on OpenStreetMap |
| Dogaiya Ashrafia Dakhil Madrasah | দোগাইয়া আশ্রাফিয়া দাখিল মাদ্রাসা | madrasa | 23.18183, 91.09295 | Government GPS survey 2006 | 23.18196, 91.09340 | 23.18183, 91.09295 (moved 48 m) | Verified | government GPS survey at the school, 2006 |
| Betihati Madrasah | বেতিহাটি মাদ্রাসা | madrasa | 23.21096, 91.07865 | village position only | 23.21096, 91.07865 | unchanged | Not verified: village only | - |
| Gobindapur Union Parishad | গোবিন্দপুর ইউনিয়ন পরিষদ | government | 23.22609, 91.10727 | village position only | 23.22609, 91.10727 | unchanged | Not verified: village only | - |

### Uttarda

| Location | Bengali name | Type | Verified coordinates | Source | Previous position | Corrected position | Status | Why |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Uttarda Union Parishad | উত্তরদা ইউনিয়ন পরিষদ | government | 23.19936, 91.13391 | OpenStreetMap [node 11283006201](https://www.openstreetmap.org/node/11283006201) | 23.19936, 91.13391 | unchanged | Verified | on OpenStreetMap |
| Uttarda High School | উত্তরদা উচ্চ বিদ্যালয় | high | 23.19785, 91.13397 | OpenStreetMap [way 1217710221](https://www.openstreetmap.org/way/1217710221) | 23.19785, 91.13397 | unchanged | Verified | on OpenStreetMap |
| Laksam Grid Substation | লাকসাম গ্রিড উপকেন্দ্র | landmark | 23.20166, 91.13336 | OpenStreetMap [way 1429610303](https://www.openstreetmap.org/way/1429610303) | not on the map | added | Verified | on OpenStreetMap |
| Uttarda Brickfield | উত্তরদা ইটভাটা | landmark | 23.20513, 91.12968 | OpenStreetMap [way 1204927316](https://www.openstreetmap.org/way/1204927316) | not on the map | added | Verified | on OpenStreetMap |
| Ramarbag | রামারবাগ | village | 23.20092, 91.11474 | OpenStreetMap [node 11363583936](https://www.openstreetmap.org/node/11363583936) | 23.20092, 91.11474 | unchanged | Verified | on OpenStreetMap |
| Mamishwar Baitun Noor Mosque | মামিশ্বর বাইতুন নূর জামে মসজিদ | worship | 23.19471, 91.11509 | OpenStreetMap [node 11363583883](https://www.openstreetmap.org/node/11363583883) | 23.19471, 91.11509 | unchanged | Verified | on OpenStreetMap |
| Atakora | আতাকরা | village | 23.19443, 91.10804 | OpenStreetMap [node 11363583820](https://www.openstreetmap.org/node/11363583820) | 23.19443, 91.10804 | unchanged | Verified | on OpenStreetMap |
| Atakora High School and College | আতাকরা স্কুল অ্যান্ড কলেজ | college | 23.19589, 91.11035 | OpenStreetMap [node 11363583957](https://www.openstreetmap.org/node/11363583957) | 23.19589, 91.11035 | unchanged | Verified | on OpenStreetMap |
| Barakatbag Bus Stop | বরকতবাগ বাস স্টপ | transport | 23.18681, 91.13480 | OpenStreetMap [node 11283006240](https://www.openstreetmap.org/node/11283006240) | 23.18681, 91.13480 | unchanged | Verified | on OpenStreetMap |
| Dighdair | দিগধাইর | village | 23.18288, 91.11001 | OpenStreetMap [node 11363583671](https://www.openstreetmap.org/node/11363583671) | 23.18288, 91.11001 | unchanged | Verified | on OpenStreetMap |
| Khila Bazar and Station | খিলা বাজার ও স্টেশন | market | 23.17044, 91.12919 | OpenStreetMap [node 6226494132](https://www.openstreetmap.org/node/6226494132) | 23.17044, 91.12919 | unchanged | Verified | on OpenStreetMap |
| Khila Aziz Ullah High School | খিলা আজিজ উল্লাহ উচ্চ বিদ্যালয় | high | 23.16899, 91.12931 | OpenStreetMap [way 1280096010](https://www.openstreetmap.org/way/1280096010) | 23.17365, 91.12545 | 23.16899, 91.12931 (moved 651 m) | Verified | on OpenStreetMap |
| Gana Uddog Girls' High School and College | গণউদ্যোগ বালিকা উচ্চ বিদ্যালয় ও কলেজ | college | 23.17313, 91.13138 | Overture listing 9bf156b6 | 23.17313, 91.13138 | unchanged | Not verified: one public listing | - |
| Uttarda Govt. Primary School | উত্তরদা সরকারি প্রাথমিক বিদ্যালয় | primary | 23.19747, 91.13463 | published address, photograph or estimate | 23.19806, 91.13784 | 23.19747, 91.13463 (moved 334 m) | Not verified: approximate | - |
| Rajapur North Govt. Primary School | রাজাপুর উত্তর সরকারি প্রাথমিক বিদ্যালয় | primary | 23.17863, 91.12350 | Government GPS survey 2006 | 23.17896, 91.12588 | 23.17863, 91.12350 (moved 246 m) | Verified | government GPS survey at the school, 2006 |
| Atakara Govt. Primary School | আতাকরা সরকারি প্রাথমিক বিদ্যালয় | primary | 23.19585, 91.10997 | Government GPS survey 2006 | 23.19605, 91.11036 | 23.19585, 91.10997 (moved 45 m) | Verified | government GPS survey at the school, 2006 |
| Naridia Govt. Primary School | নাড়িদিয়া সরকারি প্রাথমিক বিদ্যালয় | primary | 23.17212, 91.10870 | Government GPS survey 2006 | 23.17233, 91.10929 | 23.17212, 91.10870 (moved 64 m) | Verified | government GPS survey at the school, 2006 |
| Batiabhita Govt. Primary School | বাটিয়াভিটা সরকারি প্রাথমিক বিদ্যালয় | primary | 23.21643, 91.12732 | Government GPS survey 2006 | 23.21676, 91.12760 | 23.21643, 91.12732 (moved 47 m) | Verified | government GPS survey at the school, 2006 |
| Rampur Govt. Primary School | রামপুর সরকারি প্রাথমিক বিদ্যালয় | primary | 23.19567, 91.12205 | Government GPS survey 2006 | 23.19600, 91.12251 | 23.19567, 91.12205 (moved 60 m) | Verified | government GPS survey at the school, 2006 |
| Polaiya Govt. Primary School | পোলাইয়া সরকারি প্রাথমিক বিদ্যালয় | primary | 23.17713, 91.13287 | Government GPS survey 2006 | 23.17896, 91.12588 | 23.17713, 91.13287 (moved 743 m) | Verified | government GPS survey at the school, 2006 |
| Harakhal Govt. Primary School | হারাখাল সরকারি প্রাথমিক বিদ্যালয় | primary | 23.17947, 91.14465 | Government GPS survey 2006 | 23.18000, 91.14536 | 23.17947, 91.14465 (moved 93 m) | Verified | government GPS survey at the school, 2006 |
| Thengarpar Govt. Primary School | ঠেঙ্গারপাড় সরকারি প্রাথমিক বিদ্যালয় | primary | 23.20418, 91.12115 | village position only | 23.20418, 91.12115 | unchanged | Not verified: village only | - |
| Mojaddedia Barakatia Dakhil Madrasah | মোজাদ্দেদিয়া দাখিল মাদ্রাসা | madrasa | 23.17896, 91.12588 | village position only | 23.17896, 91.12588 | unchanged | Not verified: village only | - |

### Azgara

| Location | Bengali name | Type | Verified coordinates | Source | Previous position | Corrected position | Status | Why |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Azgara Bazar | আজগরা বাজার | market | 23.20477, 91.15130 | Overture listing 95bff614 | 23.20477, 91.15130 | unchanged | Not verified: one public listing | The listing stands 700 m from the Ajgara village label of the BBS atlas, and just inside Uttarda on our union outline. |
| Krishnapur Ashrayan | কৃষ্ণপুর আশ্রয়ণ প্রকল্প | village | 23.18766, 91.13366 | OpenStreetMap [way 1217710228](https://www.openstreetmap.org/way/1217710228) | 23.18766, 91.13366 | unchanged | Verified | on OpenStreetMap |
| Naoti Railway Station | নাওটি রেলওয়ে স্টেশন | railway | 23.20068, 91.15915 | Wikidata Q60474077 | 23.20113, 91.15955 | 23.20068, 91.15915 (moved 65 m) | Verified | Wikidata Q60474077 and a public listing lie 64 m apart; 13 m from the mapped railway |
| Tulagaon | তুলাগাঁও | village | 23.20018, 91.17700 | published address, photograph or estimate | 23.20018, 91.17700 | unchanged | Not verified: approximate | - |
| Borobam Govt. Primary School | বড়বাম সরকারি প্রাথমিক বিদ্যালয় | primary | 23.20783, 91.16700 | Government GPS survey 2006 | 23.20850, 91.16749 | 23.20783, 91.16700 (moved 89 m) | Verified | government GPS survey at the school, 2006 |
| Azgara Govt. Primary School | আজগরা সরকারি প্রাথমিক বিদ্যালয় | primary | 23.20762, 91.14982 | Government GPS survey 2006 | 23.20817, 91.15024 | 23.20762, 91.14982 (moved 74 m) | Verified | government GPS survey at the school, 2006 |
| Ashkamta Govt. Primary School | আশকামতা সরকারি প্রাথমিক বিদ্যালয় | primary | 23.19468, 91.16378 | Government GPS survey 2006 | 23.19536, 91.16437 | 23.19468, 91.16378 (moved 96 m) | Verified | government GPS survey at the school, 2006 |
| Charbaria Govt. Primary School | চরবাড়ীয়া সরকারি প্রাথমিক বিদ্যালয় | primary | 23.18678, 91.15575 | Government GPS survey 2006 | 23.18740, 91.15640 | 23.18678, 91.15575 (moved 96 m) | Verified | government GPS survey at the school, 2006 |
| Shuktala Govt. Primary School | শুকতলা সরকারি প্রাথমিক বিদ্যালয় | primary | 23.21253, 91.15640 | Government GPS survey 2006 | 23.21313, 91.15684 | 23.21253, 91.15640 (moved 81 m) | Verified | government GPS survey at the school, 2006 |
| Krishnapur Govt. Primary School | কৃষ্ণপুর সরকারি প্রাথমিক বিদ্যালয় | primary | 23.19210, 91.14342 | Government GPS survey 2006 | 23.19261, 91.14401 | 23.19210, 91.14342 (moved 83 m) | Verified | government GPS survey at the school, 2006 |
| Ghatar Dargabari Govt. Primary School | ঘাটার দরগাবাড়ী সরকারি প্রাথমিক বিদ্যালয় | primary | 23.21829, 91.13304 | village position only | 23.21829, 91.13304 | unchanged | Not verified: village only | - |
| Azgara Haji Altap Ali High School and College | আজগরা হাজী আলতাপ আলী উচ্চ বিদ্যালয় ও কলেজ | college | 23.21034, 91.15456 | village position only | 23.21034, 91.15456 | unchanged | Not verified: village only | - |
| Chilain Alim Madrasah | ছিলইন আলিম মাদ্রাসা | madrasa | 23.21331, 91.17394 | village position only | 23.21331, 91.17394 | unchanged | Not verified: village only | - |
| Borobam Fazil Madrasah | বড়বাম ফাযিল মাদ্রাসা | madrasa | 23.21011, 91.16365 | village position only | 23.21011, 91.16365 | unchanged | Not verified: village only | - |

### Laksam East

| Location | Bengali name | Type | Verified coordinates | Source | Previous position | Corrected position | Status | Why |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Fulgaon Bazar | ফুলগাঁও বাজার | market | 23.22616, 91.17781 | OpenStreetMap [node 12192559852](https://www.openstreetmap.org/node/12192559852) | 23.22616, 91.17781 | unchanged | Verified | on OpenStreetMap |
| Pechra Dakhil Madrasah | পেঁচরা দাখিল মাদ্রাসা | madrasa | 23.23253, 91.17176 | Overture listing 7be6d3c2 | 23.23253, 91.17176 | unchanged | Not verified: one public listing | - |
| Shakera Rajab Ali High School | শাকেরা রজব আলী উচ্চ বিদ্যালয় | high | 23.25122, 91.16303 | Overture listing 7c5932bc | 23.25122, 91.16303 | unchanged | Not verified: one public listing | - |
| Elaich Govt. Primary School | এলাইচ সরকারি প্রাথমিক বিদ্যালয় | primary | 23.23960, 91.16628 | Government GPS survey 2006 | 23.24028, 91.16650 | 23.23960, 91.16628 (moved 79 m) | Verified | government GPS survey at the school, 2006 |
| Narpati Govt. Primary School | নরপাটি সরকারি প্রাথমিক বিদ্যালয় | primary | 23.22607, 91.15767 | Government GPS survey 2006 | 23.22858, 91.15742 | 23.22607, 91.15767 (moved 279 m) | Verified | government GPS survey at the school, 2006 |
| Dombaria Govt. Primary School | ডোমবাড়িয়া সরকারি প্রাথমিক বিদ্যালয় | primary | 23.24108, 91.15218 | Government GPS survey 2006 | 23.22858, 91.15742 | 23.24108, 91.15218 (moved 1484 m) | Verified | government GPS survey at the school, 2006 |
| Fulgaon Govt. Primary School | ফুলগাঁও সরকারি প্রাথমিক বিদ্যালয় | primary | 23.22640, 91.17827 | Government GPS survey 2006 | 23.22721, 91.17865 | 23.22640, 91.17827 (moved 97 m) | Verified | government GPS survey at the school, 2006 |
| Narpati High School | নরপাটি উচ্চ বিদ্যালয় | high | 23.22858, 91.15742 | village position only | 23.22858, 91.15742 | unchanged | Not verified: village only | - |
| Fulgaon Fazil Madrasah | ফুলগাঁও ফাযিল মাদ্রাসা | madrasa | 23.22446, 91.17781 | village position only | 23.22446, 91.17781 | unchanged | Not verified: village only | - |

## Bridges and culverts

Each was compared with the mapped road, the mapped water and the mapped bridge tags. 108 of 109 mapped bridges are in the game. The rest: [way 1353985540](https://www.openstreetmap.org/way/1353985540) at 23.25561, 91.12413, the footbridge of the junction station, which is modelled with the station. The roads themselves were not changed.

| Location | Union | Coordinates | Source | Change | Status | Check |
| --- | --- | --- | --- | --- | --- | --- |
| Road bridge 1 | Bakoi | 23.31333, 91.11786 | OpenStreetMap [way 549507493](https://www.openstreetmap.org/way/549507493), tagged as a bridge | unchanged | Verified | 0 m from the mapped road; 2 m from mapped water |
| Road bridge 2 | Bakoi | 23.30127, 91.12164 | OpenStreetMap [way 549494228](https://www.openstreetmap.org/way/549494228), tagged as a bridge | unchanged | Verified | 1 m from the mapped road; 2 m from mapped water |
| Road bridge 3 | Bakoi | 23.28155, 91.11416 | OpenStreetMap [way 1549365038](https://www.openstreetmap.org/way/1549365038), tagged as a bridge | unchanged | Verified | 0 m from the mapped road; 1 m from mapped water |
| Road bridge 4 | Bakoi | 23.28019, 91.10609 | OpenStreetMap [way 1217685493](https://www.openstreetmap.org/way/1217685493), tagged as a bridge | unchanged | Verified | 1 m from the mapped road; 1 m from mapped water |
| Road bridge 5 | Bakoi | 23.27843, 91.10011 | OpenStreetMap [way 1554393394](https://www.openstreetmap.org/way/1554393394), tagged as a bridge | unchanged | Verified | 0 m from the mapped road; 2 m from mapped water |
| Road bridge 6 | Bakoi | 23.27406, 91.11699 | OpenStreetMap [way 549530720](https://www.openstreetmap.org/way/549530720), tagged as a bridge | unchanged | Verified | 1 m from the mapped road; 0 m from mapped water |
| Road bridge 7, Cumilla - Chandpur Highway | Mudaffarganj North and South | 23.26916, 91.04284 | where a mapped line crosses mapped water | unchanged | Position verified, bridge not mapped | 1 m from the mapped road; 1 m from mapped water |
| Road bridge 8, Laksam - Mudafarganj Rd | Laksam Municipality | 23.26393, 91.11603 | OpenStreetMap [way 549530718](https://www.openstreetmap.org/way/549530718), tagged as a bridge | unchanged | Verified | 0 m from the mapped road; 4 m from mapped water |
| Road bridge 9 | Kandirpar | 23.25866, 91.11354 | OpenStreetMap [way 1549246727](https://www.openstreetmap.org/way/1549246727), tagged as a bridge | unchanged | Verified | 1 m from the mapped road; 0 m from mapped water |
| Road bridge 10 | Mudaffarganj North and South | 23.25407, 91.06555 | OpenStreetMap [way 1551051013](https://www.openstreetmap.org/way/1551051013), tagged as a bridge | unchanged | Verified | 2 m from the mapped road; 0 m from mapped water |
| Road bridge 11 | Kandirpar | 23.24960, 91.11563 | OpenStreetMap [way 1303824858](https://www.openstreetmap.org/way/1303824858), tagged as a bridge | unchanged | Verified | 0 m from the mapped road; 0 m from mapped water |
| Road bridge 12 | Kandirpar | 23.24536, 91.09987 | where a mapped line crosses mapped water | unchanged | Position verified, bridge not mapped | 1 m from the mapped road; 1 m from mapped water |
| Road bridge 13 | Laksam East | 23.24424, 91.16729 | OpenStreetMap [way 550074106](https://www.openstreetmap.org/way/550074106), tagged as a bridge | unchanged | Verified | 1 m from the mapped road; 1 m from mapped water |
| Road bridge 14 | Laksam Municipality | 23.24414, 91.13476 | OpenStreetMap [way 1205403448](https://www.openstreetmap.org/way/1205403448), tagged as a bridge | unchanged | Verified | 3 m from the mapped road; 0 m from mapped water |
| Road bridge 15 | Laksam East | 23.24355, 91.16239 | OpenStreetMap [way 1205403452](https://www.openstreetmap.org/way/1205403452), tagged as a bridge | unchanged | Verified | 0 m from the mapped road; 1 m from mapped water |
| Road bridge 16 | Kandirpar | 23.24349, 91.08831 | OpenStreetMap [way 1307170588](https://www.openstreetmap.org/way/1307170588), tagged as a bridge | unchanged | Verified | 0 m from the mapped road; 0 m from mapped water |
| Road bridge 17, উত্তর লাকসাম ডাকাতিয়া ব্রিজ | Laksam Municipality | 23.24349, 91.11803 | OpenStreetMap [way 1303824855](https://www.openstreetmap.org/way/1303824855), tagged as a bridge | unchanged | Verified | 1 m from the mapped road; 1 m from mapped water |
| Road bridge 18 | Laksam East | 23.24332, 91.15852 | where a mapped line crosses mapped water | unchanged | Position verified, bridge not mapped | 0 m from the mapped road; 3 m from mapped water |
| Road bridge 19 | Laksam Municipality | 23.24276, 91.14342 | OpenStreetMap [way 550019866](https://www.openstreetmap.org/way/550019866), tagged as a bridge | unchanged | Verified | 1 m from the mapped road; 2 m from mapped water |
| Road bridge 20 | Mudaffarganj North and South | 23.24242, 91.06658 | OpenStreetMap [way 1243452693](https://www.openstreetmap.org/way/1243452693), tagged as a bridge | unchanged | Verified | 5 m from the mapped road; 3 m from mapped water |
| Road bridge 21 | Mudaffarganj North and South | 23.24213, 91.06642 | OpenStreetMap [way 1243452692](https://www.openstreetmap.org/way/1243452692), tagged as a bridge | unchanged | Verified | 10 m from the mapped road; 1 m from mapped water |
| Road bridge 22 | Laksam Municipality | 23.24202, 91.14566 | OpenStreetMap [way 550019870](https://www.openstreetmap.org/way/550019870), tagged as a bridge | unchanged | Verified | 0 m from the mapped road; 2 m from mapped water |
| Road bridge 23 | Mudaffarganj North and South | 23.24156, 91.04472 | OpenStreetMap [way 1553123468](https://www.openstreetmap.org/way/1553123468), tagged as a bridge | unchanged | Verified | 0 m from the mapped road; 0 m from mapped water |
| Road bridge 24 | Laksam Municipality | 23.23971, 91.11717 | OpenStreetMap [way 1331250566](https://www.openstreetmap.org/way/1331250566), tagged as a bridge | unchanged | Verified | 6 m from the mapped road; 0 m from mapped water |
| Road bridge 25 | Laksam East | 23.23970, 91.15407 | where a mapped line crosses mapped water | unchanged | Position verified, bridge not mapped | 0 m from the mapped road; 2 m from mapped water |
| Road bridge 26 | Laksam Municipality | 23.23944, 91.11719 | OpenStreetMap [way 660867777](https://www.openstreetmap.org/way/660867777), tagged as a bridge | unchanged | Verified | 0 m from the mapped road; 1 m from mapped water |
| Road bridge 27 | Kandirpar | 23.23929, 91.07867 | OpenStreetMap [way 1243452686](https://www.openstreetmap.org/way/1243452686), tagged as a bridge | unchanged | Verified | 0 m from the mapped road; 3 m from mapped water |
| Road bridge 28 | Laksam Municipality | 23.23887, 91.12831 | OpenStreetMap [way 1205403442](https://www.openstreetmap.org/way/1205403442), tagged as a bridge | unchanged | Verified | 6 m from the mapped road; 1 m from mapped water |
| Road bridge 29, Laksam - Chauddagram Road | Laksam Municipality | 23.23790, 91.12731 | OpenStreetMap [way 1192572098](https://www.openstreetmap.org/way/1192572098), tagged as a bridge | unchanged | Verified | 1 m from the mapped road; 1 m from mapped water |
| Road bridge 30 | Laksam Municipality | 23.23512, 91.10618 | OpenStreetMap [way 1307170581](https://www.openstreetmap.org/way/1307170581), tagged as a bridge | unchanged | Verified | 0 m from the mapped road; 4 m from mapped water |
| Road bridge 31, কুমিল্লা - নোয়াখালী মহাসড়ক | Laksam Municipality | 23.23496, 91.12534 | OpenStreetMap [way 236529699](https://www.openstreetmap.org/way/236529699), tagged as a bridge | unchanged | Verified | 0 m from the mapped road; 0 m from mapped water |
| Road bridge 32 | Laksam Municipality | 23.23461, 91.10625 | where a mapped line crosses mapped water | unchanged | Position verified, bridge not mapped | 8 m from the mapped road; 3 m from mapped water |
| Road bridge 33, Hospital Road | Laksam Municipality | 23.23458, 91.11875 | OpenStreetMap [way 660867781](https://www.openstreetmap.org/way/660867781), tagged as a bridge | unchanged | Verified | 1 m from the mapped road; 0 m from mapped water |
| Road bridge 34 | Laksam Municipality | 23.23382, 91.11886 | OpenStreetMap [way 1546086299](https://www.openstreetmap.org/way/1546086299), tagged as a bridge | unchanged | Verified | 0 m from the mapped road; 0 m from mapped water |
| Road bridge 35 | Mudaffarganj North and South | 23.23335, 91.04489 | OpenStreetMap [way 1243422390](https://www.openstreetmap.org/way/1243422390), tagged as a bridge | unchanged | Verified | 0 m from the mapped road; 1 m from mapped water |
| Road bridge 36 | Laksam Municipality | 23.23143, 91.12046 | OpenStreetMap [way 1095594013](https://www.openstreetmap.org/way/1095594013), tagged as a bridge | unchanged | Verified | 5 m from the mapped road; 0 m from mapped water |
| Road bridge 37 | Kandirpar | 23.23089, 91.08345 | OpenStreetMap [way 1307170592](https://www.openstreetmap.org/way/1307170592), tagged as a bridge | unchanged | Verified | 0 m from the mapped road; 0 m from mapped water |
| Road bridge 38 | Laksam Municipality | 23.23070, 91.10657 | OpenStreetMap [way 1307170578](https://www.openstreetmap.org/way/1307170578), tagged as a bridge | unchanged | Verified | 1 m from the mapped road; 3 m from mapped water |
| Road bridge 39, ফতেপুর সড়ক | Laksam Municipality | 23.23068, 91.12517 | OpenStreetMap [way 1193711829](https://www.openstreetmap.org/way/1193711829), tagged as a bridge | unchanged | Verified | 0 m from the mapped road; 1 m from mapped water |
| Road bridge 40 | Kandirpar | 23.22971, 91.07941 | OpenStreetMap [way 1315056010](https://www.openstreetmap.org/way/1315056010), tagged as a bridge | unchanged | Verified | 0 m from the mapped road; 3 m from mapped water |
| Road bridge 41 | Kandirpar | 23.22959, 91.06588 | OpenStreetMap [way 1356367533](https://www.openstreetmap.org/way/1356367533), tagged as a bridge | unchanged | Verified | 1 m from the mapped road; 0 m from mapped water |
| Road bridge 42 | Laksam Municipality | 23.22943, 91.11462 | OpenStreetMap [way 1043756316](https://www.openstreetmap.org/way/1043756316), tagged as a bridge | unchanged | Verified | 1 m from the mapped road; 1 m from mapped water |
| Road bridge 43 | Gobindapur | 23.22778, 91.10633 | OpenStreetMap [way 1307170576](https://www.openstreetmap.org/way/1307170576), tagged as a bridge | unchanged | Verified | 8 m from the mapped road; 1 m from mapped water |
| Road bridge 44 | Laksam Municipality | 23.22731, 91.12442 | OpenStreetMap [way 1546279436](https://www.openstreetmap.org/way/1546279436), tagged as a bridge | unchanged | Verified | 1 m from the mapped road; 2 m from mapped water |
| Road bridge 45 | Laksam Municipality | 23.22613, 91.12332 | OpenStreetMap [way 1193711831](https://www.openstreetmap.org/way/1193711831), tagged as a bridge | unchanged | Verified | 0 m from the mapped road; 0 m from mapped water |
| Road bridge 46 | Gobindapur | 23.22484, 91.11347 | OpenStreetMap [way 1546071491](https://www.openstreetmap.org/way/1546071491), tagged as a bridge | unchanged | Verified | 0 m from the mapped road; 1 m from mapped water |
| Road bridge 47 | Kandirpar | 23.22362, 91.09779 | OpenStreetMap [way 1548523182](https://www.openstreetmap.org/way/1548523182), tagged as a bridge | unchanged | Verified | 0 m from the mapped road; 1 m from mapped water (ডাকাতিয়া নদী) |
| Road bridge 48 | Laksam Municipality | 23.22225, 91.11826 | OpenStreetMap [way 1204927314](https://www.openstreetmap.org/way/1204927314), tagged as a bridge | unchanged | Verified | 0 m from the mapped road; 4 m from mapped water |
| Road bridge 49 | Gobindapur | 23.21944, 91.09499 | OpenStreetMap [way 1203165056](https://www.openstreetmap.org/way/1203165056), tagged as a bridge | unchanged | Verified | 1 m from the mapped road; 2 m from mapped water |
| Road bridge 50 | Gobindapur | 23.21907, 91.11645 | OpenStreetMap [way 1314581558](https://www.openstreetmap.org/way/1314581558), tagged as a bridge | unchanged | Verified | 0 m from the mapped road; 6 m from mapped water |
| Road bridge 51 | Gobindapur | 23.21823, 91.08092 | OpenStreetMap [way 1101868399](https://www.openstreetmap.org/way/1101868399), tagged as a bridge | unchanged | Verified | 4 m from the mapped road; 1 m from mapped water (ডাকাতিয়া নদী) |
| Road bridge 52, Shat Gohor - Islampur Road | Gobindapur | 23.21784, 91.08084 | OpenStreetMap [way 1306721391](https://www.openstreetmap.org/way/1306721391), tagged as a bridge | unchanged | Verified | 5 m from the mapped road; 0 m from mapped water |
| Road bridge 53 | Gobindapur | 23.21644, 91.08085 | OpenStreetMap [way 1307170595](https://www.openstreetmap.org/way/1307170595), tagged as a bridge | unchanged | Verified | 9 m from the mapped road; 2 m from mapped water |
| Road bridge 54, Shreeyang - Laksam Road, Laksam | Mudaffarganj North and South | 23.21621, 91.05220 | OpenStreetMap [way 1118497646](https://www.openstreetmap.org/way/1118497646), tagged as a bridge | unchanged | Verified | 1 m from the mapped road; 1 m from mapped water (কার্জন) |
| Road bridge 55, Kaliapur - Hamirabag Road, Laksam | Mudaffarganj North and South | 23.21589, 91.06522 | OpenStreetMap [way 1118500874](https://www.openstreetmap.org/way/1118500874), tagged as a bridge | unchanged | Verified | 4 m from the mapped road; 1 m from mapped water |
| Road bridge 56, Razapur - Sreeyang Road, Laksam | Mudaffarganj North and South | 23.21313, 91.04374 | OpenStreetMap [way 1222670156](https://www.openstreetmap.org/way/1222670156), tagged as a bridge | unchanged | Verified | 0 m from the mapped road; 1 m from mapped water |
| Road bridge 57, Shat Gohor - Islampur Road | Mudaffarganj North and South | 23.21246, 91.06428 | OpenStreetMap [way 1203165090](https://www.openstreetmap.org/way/1203165090), tagged as a bridge | unchanged | Verified | 2 m from the mapped road; 1 m from mapped water |
| Road bridge 58 | Gobindapur | 23.21211, 91.08058 | OpenStreetMap [way 1203165073](https://www.openstreetmap.org/way/1203165073), tagged as a bridge | unchanged | Verified | 1 m from the mapped road; 0 m from mapped water |
| Road bridge 59 | Mudaffarganj North and South | 23.20738, 91.05639 | OpenStreetMap [way 1203165082](https://www.openstreetmap.org/way/1203165082), tagged as a bridge | unchanged | Verified | 1 m from the mapped road; 0 m from mapped water (কার্জন) |
| Road bridge 60 | Uttarda | 23.20670, 91.11928 | OpenStreetMap [way 1225367800](https://www.openstreetmap.org/way/1225367800), tagged as a bridge | unchanged | Verified | 3 m from the mapped road; 2 m from mapped water |
| Road bridge 61 | Uttarda | 23.20651, 91.11955 | OpenStreetMap [way 1101528766](https://www.openstreetmap.org/way/1101528766), tagged as a bridge | unchanged | Verified | 10 m from the mapped road; 1 m from mapped water |
| Road bridge 62 | Gobindapur | 23.20610, 91.09478 | OpenStreetMap [way 1203165053](https://www.openstreetmap.org/way/1203165053), tagged as a bridge | unchanged | Verified | 0 m from the mapped road; 0 m from mapped water |
| Road bridge 63 | Uttarda | 23.20584, 91.12382 | where a mapped line crosses mapped water | unchanged | Position verified, bridge not mapped | 4 m from the mapped road; 3 m from mapped water |
| Road bridge 64 | Uttarda | 23.20559, 91.12389 | OpenStreetMap [way 1204927319](https://www.openstreetmap.org/way/1204927319), tagged as a bridge | unchanged | Verified | 11 m from the mapped road; 5 m from mapped water |
| Road bridge 65 | Uttarda | 23.20264, 91.11966 | OpenStreetMap [way 1547457838](https://www.openstreetmap.org/way/1547457838), tagged as a bridge | unchanged | Verified | 1 m from the mapped road; 1 m from mapped water |
| Road bridge 66 | Gobindapur | 23.19829, 91.08824 | OpenStreetMap [way 1550787953](https://www.openstreetmap.org/way/1550787953), tagged as a bridge | unchanged | Verified | 1 m from the mapped road; 0 m from mapped water |
| Road bridge 67 | Uttarda | 23.19749, 91.13648 | OpenStreetMap [way 1552503928](https://www.openstreetmap.org/way/1552503928), tagged as a bridge | unchanged | Verified | 2 m from the mapped road; 0 m from mapped water |
| Road bridge 68, কুমিল্লা- লাকসাম- সোনাইমুড়ি- চৌমুহনী- নোয়াখালী হাইওয়ে | Uttarda | 23.19735, 91.13370 | OpenStreetMap [way 1204821131](https://www.openstreetmap.org/way/1204821131), tagged as a bridge | unchanged | Verified | 7 m from the mapped road; 0 m from mapped water |
| Road bridge 69 | Uttarda | 23.19718, 91.13400 | OpenStreetMap [way 1204927321](https://www.openstreetmap.org/way/1204927321), tagged as a bridge | unchanged | Verified | 13 m from the mapped road; 0 m from mapped water |
| Road bridge 70 | Uttarda | 23.19703, 91.13267 | OpenStreetMap [way 1552503941](https://www.openstreetmap.org/way/1552503941), tagged as a bridge | unchanged | Verified | 6 m from the mapped road; 0 m from mapped water |
| Road bridge 71 | Uttarda | 23.19610, 91.12963 | OpenStreetMap [way 1552503945](https://www.openstreetmap.org/way/1552503945), tagged as a bridge | unchanged | Verified | 1 m from the mapped road; 0 m from mapped water |
| Road bridge 72 | Uttarda | 23.19592, 91.12516 | OpenStreetMap [way 1204821114](https://www.openstreetmap.org/way/1204821114), tagged as a bridge | unchanged | Verified | 1 m from the mapped road; 1 m from mapped water |
| Road bridge 73 | Uttarda | 23.19537, 91.13416 | OpenStreetMap [way 1552503936](https://www.openstreetmap.org/way/1552503936), tagged as a bridge | unchanged | Verified | 16 m from the mapped road; 0 m from mapped water |
| Road bridge 74 | Uttarda | 23.19505, 91.11529 | OpenStreetMap [way 1203080250](https://www.openstreetmap.org/way/1203080250), tagged as a bridge | unchanged | Verified | 1 m from the mapped road; 0 m from mapped water |
| Road bridge 75, Laksam-Monohorganj Road | Gobindapur | 23.19319, 91.09555 | OpenStreetMap [way 1203165058](https://www.openstreetmap.org/way/1203165058), tagged as a bridge | unchanged | Verified | 5 m from the mapped road; 0 m from mapped water |
| Road bridge 76 | Azgara | 23.19110, 91.13453 | OpenStreetMap [way 1552360118](https://www.openstreetmap.org/way/1552360118), tagged as a bridge | unchanged | Verified | 1 m from the mapped road; 1 m from mapped water |
| Road bridge 77, Gazirpar-Narayanpur Road | Gobindapur | 23.18989, 91.09585 | where a mapped line crosses mapped water | unchanged | Position verified, bridge not mapped | 1 m from the mapped road; 3 m from mapped water |
| Road bridge 78 | Uttarda | 23.18736, 91.11416 | OpenStreetMap [way 1203080252](https://www.openstreetmap.org/way/1203080252), tagged as a bridge | unchanged | Verified | 0 m from the mapped road; 0 m from mapped water |
| Road bridge 79 | Uttarda | 23.18690, 91.13491 | OpenStreetMap [way 1217710225](https://www.openstreetmap.org/way/1217710225), tagged as a bridge | unchanged | Verified | 9 m from the mapped road; 0 m from mapped water |
| Road bridge 80 | Gobindapur | 23.18673, 91.09550 | OpenStreetMap [way 1314602927](https://www.openstreetmap.org/way/1314602927), tagged as a bridge | unchanged | Verified | 2 m from the mapped road; 1 m from mapped water |
| Road bridge 81 | Uttarda | 23.18554, 91.12852 | OpenStreetMap [way 1204821117](https://www.openstreetmap.org/way/1204821117), tagged as a bridge | unchanged | Verified | 0 m from the mapped road; 1 m from mapped water |
| Road bridge 82 | Uttarda | 23.18320, 91.11279 | OpenStreetMap [way 1203080255](https://www.openstreetmap.org/way/1203080255), tagged as a bridge | unchanged | Verified | 2 m from the mapped road; 2 m from mapped water |
| Road bridge 83, Khila -Mella - Ashirpar Road | Gobindapur | 23.18100, 91.09965 | OpenStreetMap [way 1314602931](https://www.openstreetmap.org/way/1314602931), tagged as a bridge | unchanged | Verified | 0 m from the mapped road; 1 m from mapped water |
| Road bridge 84 | Uttarda | 23.18061, 91.13529 | OpenStreetMap [way 1545821085](https://www.openstreetmap.org/way/1545821085), tagged as a bridge | unchanged | Verified | 0 m from the mapped road; 1 m from mapped water |
| Road bridge 85 | Uttarda | 23.17554, 91.13251 | OpenStreetMap [way 1545753466](https://www.openstreetmap.org/way/1545753466), tagged as a bridge | unchanged | Verified | 7 m from the mapped road; 0 m from mapped water |
| Road bridge 86, Cumilla-Laksham-Sonaimuri-Chowmuhani-Noakhali Highway | Uttarda | 23.17537, 91.13210 | OpenStreetMap [way 1280096015](https://www.openstreetmap.org/way/1280096015), tagged as a bridge | unchanged | Verified | 5 m from the mapped road; 1 m from mapped water (Ghagoriya KHAL) |
| Road bridge 87 | Uttarda | 23.17372, 91.10960 | OpenStreetMap [way 1549634690](https://www.openstreetmap.org/way/1549634690), tagged as a bridge | unchanged | Verified | 1 m from the mapped road; 1 m from mapped water |
| Road bridge 88, Rajapur - Naridia Road | Uttarda | 23.17222, 91.11120 | where a mapped line crosses mapped water | unchanged | Position verified, bridge not mapped | 0 m from the mapped road; 0 m from mapped water |
| Road bridge 89, Naridia - Mella Road | Gobindapur | 23.17049, 91.09389 | where a mapped line crosses mapped water | unchanged | Position verified, bridge not mapped | 1 m from the mapped road; 3 m from mapped water |
| Culvert 1 | Kandirpar | 23.25334, 91.09337 | OpenStreetMap [way 1548849624](https://www.openstreetmap.org/way/1548849624), tagged as a bridge | missing, now added | Verified | 6 m from the mapped road; no water is mapped under it |
| Culvert 2 | Mudaffarganj North and South | 23.23660, 91.03334 | OpenStreetMap [way 1556804097](https://www.openstreetmap.org/way/1556804097), tagged as a bridge | missing, now added | Verified | 0 m from the mapped road; no water is mapped under it |
| Culvert 3 | Laksam Municipality | 23.23470, 91.09961 | OpenStreetMap [way 1307170583](https://www.openstreetmap.org/way/1307170583), tagged as a bridge | missing, now added | Verified | 1 m from the mapped road; 1 m from mapped water |
| Culvert 4 | Kandirpar | 23.23339, 91.09339 | OpenStreetMap [way 1548515160](https://www.openstreetmap.org/way/1548515160), tagged as a bridge | missing, now added | Verified | 1 m from the mapped road; 12 m from mapped water |
| Culvert 5 | Mudaffarganj North and South | 23.22931, 91.06275 | OpenStreetMap [way 1315056012](https://www.openstreetmap.org/way/1315056012), tagged as a bridge | missing, now added | Verified | 0 m from the mapped road; 1 m from mapped water |
| Culvert 6 | Laksam Municipality | 23.22407, 91.12458 | OpenStreetMap [way 1546362471](https://www.openstreetmap.org/way/1546362471), tagged as a bridge | missing, now added | Verified | 0 m from the mapped road; no water is mapped under it |
| Culvert 7, লাকসাম-নাঙ্গলকোট সড়ক | Azgara | 23.21980, 91.14324 | OpenStreetMap [way 613842907](https://www.openstreetmap.org/way/613842907), tagged as a bridge | missing, now added | Verified | 1 m from the mapped road; no water is mapped under it |
| Culvert 8 | Azgara | 23.21597, 91.14780 | OpenStreetMap [way 1557918368](https://www.openstreetmap.org/way/1557918368), tagged as a bridge | missing, now added | Verified | 1 m from the mapped road; no water is mapped under it |
| Culvert 9 | Gobindapur | 23.21257, 91.10976 | OpenStreetMap [way 1550803941](https://www.openstreetmap.org/way/1550803941), tagged as a bridge | missing, now added | Verified | 0 m from the mapped road; no water is mapped under it |
| Culvert 10, Laksam-Monohorganj Road | Gobindapur | 23.21236, 91.10692 | OpenStreetMap [way 1550803938](https://www.openstreetmap.org/way/1550803938), tagged as a bridge | missing, now added | Verified | 9 m from the mapped road; no water is mapped under it |
| Culvert 11 | Gobindapur | 23.21112, 91.08077 | OpenStreetMap [way 1203165077](https://www.openstreetmap.org/way/1203165077), tagged as a bridge | missing, now added | Verified | 1 m from the mapped road; 2 m from mapped water |
| Culvert 12, Cumilla-Laksham-Sonaimuri-Chowmuhani-Noakhali Highway | Uttarda | 23.20232, 91.13240 | OpenStreetMap [way 1552495534](https://www.openstreetmap.org/way/1552495534), tagged as a bridge | missing, now added | Verified | 2 m from the mapped road; no water is mapped under it |
| Culvert 13 | Uttarda | 23.20203, 91.11962 | OpenStreetMap [way 1203080240](https://www.openstreetmap.org/way/1203080240), tagged as a bridge | missing, now added | Verified | 1 m from the mapped road; 2 m from mapped water |
| Culvert 14 | Uttarda | 23.20050, 91.11505 | OpenStreetMap [way 1225365624](https://www.openstreetmap.org/way/1225365624), tagged as a bridge | missing, now added | Verified | 1 m from the mapped road; 2 m from mapped water |
| Culvert 15 | Uttarda | 23.19990, 91.13328 | OpenStreetMap [way 1552358550](https://www.openstreetmap.org/way/1552358550), tagged as a bridge | missing, now added | Verified | 9 m from the mapped road; no water is mapped under it |
| Culvert 16 | Uttarda | 23.19915, 91.13356 | OpenStreetMap [way 1552503948](https://www.openstreetmap.org/way/1552503948), tagged as a bridge | missing, now added | Verified | 1 m from the mapped road; no water is mapped under it |
| Culvert 17 | Gobindapur | 23.19823, 91.08598 | OpenStreetMap [way 1203165047](https://www.openstreetmap.org/way/1203165047), tagged as a bridge | missing, now added | Verified | 1 m from the mapped road; 8 m from mapped water |
| Culvert 18 | Uttarda | 23.19741, 91.13580 | OpenStreetMap [way 1552503932](https://www.openstreetmap.org/way/1552503932), tagged as a bridge | missing, now added | Verified | 0 m from the mapped road; 7 m from mapped water |
| Culvert 19, Naridia - Mella Road | Gobindapur | 23.17199, 91.10522 | OpenStreetMap [way 1095555417](https://www.openstreetmap.org/way/1095555417), tagged as a bridge | missing, now added | Verified | 0 m from the mapped road; 1 m from mapped water (KHAL) |
| Railway bridge 1 | Laksam Municipality | 23.24333, 91.11805 | OpenStreetMap [way 1303824853](https://www.openstreetmap.org/way/1303824853), tagged as a bridge | unchanged | Verified | 0 m from the mapped railway; 1 m from mapped water |
| Railway bridge 2 | Laksam Municipality | 23.23839, 91.12775 | OpenStreetMap [way 1205403438](https://www.openstreetmap.org/way/1205403438), tagged as a bridge | missing, now added | Verified | 0 m from the mapped railway; 4 m from mapped water |
| Railway bridge 3 | Mudaffarganj North and South | 23.23390, 91.04487 | OpenStreetMap [way 355217662](https://www.openstreetmap.org/way/355217662), tagged as a bridge | unchanged | Verified | 0 m from the mapped railway; 0 m from mapped water |
| Railway bridge 4 | Laksam Municipality | 23.23134, 91.12023 | OpenStreetMap [way 1095594011](https://www.openstreetmap.org/way/1095594011), tagged as a bridge | unchanged | Verified | 0 m from the mapped railway; 1 m from mapped water |
| Railway bridge 5 | Kandirpar | 23.23105, 91.07243 | OpenStreetMap [way 1315056007](https://www.openstreetmap.org/way/1315056007), tagged as a bridge | missing, now added | Verified | 0 m from the mapped railway; 4 m from mapped water |
| Railway bridge 6 | Laksam Municipality | 23.22590, 91.12313 | OpenStreetMap [way 1203080243](https://www.openstreetmap.org/way/1203080243), tagged as a bridge | unchanged | Verified | 0 m from the mapped railway; 1 m from mapped water |
| Railway bridge 7 | Uttarda | 23.19724, 91.13311 | OpenStreetMap [way 1204821129](https://www.openstreetmap.org/way/1204821129), tagged as a bridge | missing, now added | Verified | 0 m from the mapped railway; 6 m from mapped water |

## Level crossings

| Location | Union | Coordinates | Source | Change | Status | Check |
| --- | --- | --- | --- | --- | --- | --- |
| Level crossing 1 | Laksam Municipality | 23.26772, 91.12517 | OpenStreetMap [node 7557116507](https://www.openstreetmap.org/node/7557116507) | unchanged | Verified | 3 m |
| Level crossing 2 | Laksam Municipality | 23.26284, 91.12499 | OpenStreetMap [node 7557116503](https://www.openstreetmap.org/node/7557116503) | unchanged | Verified | 3 m |
| Level crossing 3 | Laksam Municipality | 23.25808, 91.12454 | OpenStreetMap [node 7557115552](https://www.openstreetmap.org/node/7557115552) | unchanged | Verified | 4 m |
| Level crossing 4 | Laksam Municipality | 23.24509, 91.12144 | where a mapped road meets the mapped railway | unchanged | Position verified, crossing not mapped | 35 m |
| Level crossing 5, কুমিল্লা - নোয়াখালী মহাসড়ক | Laksam Municipality | 23.24490, 91.12125 | OpenStreetMap [node 3608185610](https://www.openstreetmap.org/node/3608185610) | unchanged | Verified | 7 m |
| Level crossing 6, উত্তর লাকসাম ডাকাতিয়া ব্রিজ | Laksam Municipality | 23.24453, 91.12077 | where a mapped road meets the mapped railway | unchanged | Position verified, crossing not mapped | 57 m |
| Level crossing 7, কুমিল্লা - নোয়াখালী মহাসড়ক | Laksam Municipality | 23.24391, 91.12187 | OpenStreetMap [node 7057466044](https://www.openstreetmap.org/node/7057466044) | unchanged | Verified | 6 m |
| Level crossing 8 | Laksam Municipality | 23.24343, 91.12172 | OpenStreetMap [node 7057466029](https://www.openstreetmap.org/node/7057466029) | unchanged | Verified | 3 m |
| Level crossing 9, Atim Khana Road | Laksam Municipality | 23.24337, 91.12293 | OpenStreetMap [node 7557116542](https://www.openstreetmap.org/node/7557116542) | unchanged | Verified | 3 m |
| Level crossing 10 | Laksam Municipality | 23.24223, 91.11387 | OpenStreetMap [node 7557118722](https://www.openstreetmap.org/node/7557118722) | unchanged | Verified | 0 m |
| Level crossing 11 | Laksam Municipality | 23.24146, 91.12114 | OpenStreetMap [node 7557071284](https://www.openstreetmap.org/node/7557071284) | unchanged | Verified | 6 m |
| Level crossing 12 | Laksam Municipality | 23.24083, 91.12097 | where a mapped road meets the mapped railway | unchanged | Position verified, crossing not mapped | 65 m |
| Level crossing 13 | Kandirpar | 23.23889, 91.10016 | OpenStreetMap [node 7557118346](https://www.openstreetmap.org/node/7557118346) | unchanged | Verified | 0 m |
| Level crossing 14 | Laksam Municipality | 23.23880, 91.12036 | OpenStreetMap [node 7557107381](https://www.openstreetmap.org/node/7557107381) | unchanged | Verified | 1 m |
| Level crossing 15 | Laksam Municipality | 23.23868, 91.12750 | OpenStreetMap [node 7557116541](https://www.openstreetmap.org/node/7557116541) | unchanged | Verified | 3 m |
| Level crossing 16 | Kandirpar | 23.23681, 91.09337 | OpenStreetMap [node 12105590511](https://www.openstreetmap.org/node/12105590511) | unchanged | Verified | 3 m |
| Level crossing 17, Laksam - Chauddagram Road | Laksam Municipality | 23.23648, 91.12915 | OpenStreetMap [node 7057466040](https://www.openstreetmap.org/node/7057466040) | unchanged | Verified | 2 m |
| Level crossing 18, কুমিল্লা - মুদাফরগঞ্জ - লক্ষ্মীপুর মহাসড়ক | Mudaffarganj North and South | 23.23525, 91.03268 | OpenStreetMap [node 3608290031](https://www.openstreetmap.org/node/3608290031) | unchanged | Verified | 5 m |
| Level crossing 19 | Mudaffarganj North and South | 23.23518, 91.03336 | where a mapped road meets the mapped railway | unchanged | Position verified, crossing not mapped | 65 m |
| Level crossing 20 | Laksam Municipality | 23.23461, 91.11952 | OpenStreetMap [node 3661889660](https://www.openstreetmap.org/node/3661889660) | unchanged | Verified | 0 m |
| Level crossing 21 | Mudaffarganj North and South | 23.23391, 91.04471 | where a mapped road meets the mapped railway | unchanged | Position verified, crossing not mapped | 1147 m |
| Level crossing 22 | Kandirpar | 23.23227, 91.07864 | OpenStreetMap [node 7557117199](https://www.openstreetmap.org/node/7557117199) | unchanged | Verified | 0 m |
| Level crossing 23, Laksam-Monohorganj Road | Laksam Municipality | 23.23108, 91.12035 | OpenStreetMap [node 7557117993](https://www.openstreetmap.org/node/7557117993) | unchanged | Verified | 11 m |
| Level crossing 24, লাকসাম-নাঙ্গলকোট সড়ক | Laksam Municipality | 23.22715, 91.13174 | OpenStreetMap [node 3431716509](https://www.openstreetmap.org/node/3431716509) | unchanged | Verified | 2 m |
| Level crossing 25 | Laksam Municipality | 23.22575, 91.12321 | OpenStreetMap [node 11167120344](https://www.openstreetmap.org/node/11167120344) | unchanged | Verified | 4 m |
| Level crossing 26 | Laksam Municipality | 23.21805, 91.12708 | OpenStreetMap [node 7557118305](https://www.openstreetmap.org/node/7557118305) | unchanged | Verified | 0 m |
| Level crossing 27 | Azgara | 23.21328, 91.12856 | OpenStreetMap [node 7557118737](https://www.openstreetmap.org/node/7557118737) | unchanged | Verified | 0 m |
| Level crossing 28 | Uttarda | 23.20959, 91.12972 | OpenStreetMap [node 7557118251](https://www.openstreetmap.org/node/7557118251) | unchanged | Verified | 1 m |
| Level crossing 29 | Azgara | 23.20764, 91.15109 | OpenStreetMap [node 7557118104](https://www.openstreetmap.org/node/7557118104) | unchanged | Verified | 4 m |
| Level crossing 30 | Uttarda | 23.20618, 91.13079 | OpenStreetMap [node 7557118874](https://www.openstreetmap.org/node/7557118874) | unchanged | Verified | 0 m |
| Level crossing 31 | Uttarda | 23.19934, 91.13291 | OpenStreetMap [node 7557118061](https://www.openstreetmap.org/node/7557118061) | unchanged | Verified | 0 m |
| Level crossing 32 | Uttarda | 23.19696, 91.13309 | OpenStreetMap [node 7557116916](https://www.openstreetmap.org/node/7557116916) | unchanged | Verified | 16 m |
| Level crossing 33 | Uttarda | 23.18582, 91.13122 | OpenStreetMap [node 14059131027](https://www.openstreetmap.org/node/14059131027) | unchanged | Verified | 2 m |

## Rivers, canals and khals

| Name | Type | Middle | Length | OpenStreetMap | Change | Status | Check |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Dakatia River | river, water area, ditch | 23.24482, 91.11657 | 18.38 km | ways [549481189](https://www.openstreetmap.org/way/549481189) [659852758](https://www.openstreetmap.org/way/659852758) [937450661](https://www.openstreetmap.org/way/937450661) [937450660](https://www.openstreetmap.org/way/937450660) [1315056014](https://www.openstreetmap.org/way/1315056014) | unchanged | Verified | 95% within 4 m |
| unnamed canal | canal | 23.18861, 91.12767 | 3.06 km | ways [1204821112](https://www.openstreetmap.org/way/1204821112) | unchanged | Verified | 95% within 1 m |
| Dakatia River / Curzon | river | 23.21843, 91.05078 | 2.95 km | ways [937450660](https://www.openstreetmap.org/way/937450660) [1101868396](https://www.openstreetmap.org/way/1101868396) | unchanged | Verified | 95% within 7 m |
| unnamed canal | canal | 23.28005, 91.10457 | 2.88 km | ways [1217685491](https://www.openstreetmap.org/way/1217685491) | unchanged | Verified | 95% within 7 m |
| unnamed ditch | ditch | 23.23862, 91.07705 | 2.73 km | ways [1243452683](https://www.openstreetmap.org/way/1243452683) | unchanged | Verified | 95% within 3 m |
| unnamed canal | canal | 23.24212, 91.06642 | 2.71 km | ways [1243452690](https://www.openstreetmap.org/way/1243452690) | unchanged | Verified | 95% within 9 m |
| unnamed canal | canal | 23.22402, 91.12042 | 2.69 km | ways [1044267770](https://www.openstreetmap.org/way/1044267770) [1044267769](https://www.openstreetmap.org/way/1044267769) | unchanged | Verified | 95% within 9 m |
| unnamed canal | canal | 23.24374, 91.16344 | 2.46 km | ways [550060753](https://www.openstreetmap.org/way/550060753) | unchanged | Verified | 95% within 4 m |
| Ghagoriya KHAL | canal | 23.18373, 91.13522 | 2.03 km | ways [1043802293](https://www.openstreetmap.org/way/1043802293) [1204821124](https://www.openstreetmap.org/way/1204821124) | unchanged | Verified | 95% within 6 m |
| Dakatia River | river, ditch | 23.21327, 91.09538 | 1.51 km | ways [937450660](https://www.openstreetmap.org/way/937450660) [1203165054](https://www.openstreetmap.org/way/1203165054) | unchanged | Verified | 95% within 8 m |
| unnamed canal | canal | 23.23725, 91.04504 | 1.50 km | ways [1044526943](https://www.openstreetmap.org/way/1044526943) | unchanged | Verified | 95% within 1 m |
| unnamed canal | canal | 23.24266, 91.14112 | 1.50 km | ways [550019871](https://www.openstreetmap.org/way/550019871) | unchanged | Verified | 95% within 6 m |
| unnamed ditch | ditch | 23.22335, 91.06735 | 1.45 km | ways [1315056013](https://www.openstreetmap.org/way/1315056013) [1356367531](https://www.openstreetmap.org/way/1356367531) | unchanged | Verified | 95% within 2 m |
| unnamed ditch | ditch | 23.23189, 91.08641 | 1.45 km | ways [1548515157](https://www.openstreetmap.org/way/1548515157) | unchanged | Verified | 95% within 1 m |
| unnamed canal | canal | 23.17696, 91.10910 | 1.25 km | ways [1203080239](https://www.openstreetmap.org/way/1203080239) | unchanged | Verified | 95% within 6 m |
| unnamed ditch | ditch | 23.20061, 91.09504 | 1.23 km | ways [1203165054](https://www.openstreetmap.org/way/1203165054) | unchanged | Verified | 95% within 7 m |
| unnamed ditch | ditch | 23.22388, 91.06330 | 1.22 km | ways [1315056013](https://www.openstreetmap.org/way/1315056013) | unchanged | Verified | 95% within 4 m |
| unnamed canal | canal | 23.18635, 91.11422 | 1.21 km | ways [1203080239](https://www.openstreetmap.org/way/1203080239) | unchanged | Verified | 95% within 10 m |
| unnamed ditch | ditch | 23.20353, 91.08820 | 1.21 km | ways [1044439640](https://www.openstreetmap.org/way/1044439640) [1203165050](https://www.openstreetmap.org/way/1203165050) | unchanged | Verified | 95% within 6 m |
| unnamed canal | canal | 23.19211, 91.13444 | 1.19 km | ways [1204821124](https://www.openstreetmap.org/way/1204821124) [1204821125](https://www.openstreetmap.org/way/1204821125) [1204821127](https://www.openstreetmap.org/way/1204821127) | unchanged | Verified | 95% within 2 m |
| unnamed canal | canal | 23.20628, 91.11382 | 1.17 km | ways [1203080239](https://www.openstreetmap.org/way/1203080239) [1225367798](https://www.openstreetmap.org/way/1225367798) | unchanged | Verified | 95% within 11 m |
| unnamed canal | canal | 23.20744, 91.11924 | 1.14 km | ways [1203080239](https://www.openstreetmap.org/way/1203080239) | unchanged | Verified | 95% within 8 m |
| unnamed canal | canal | 23.19984, 91.11513 | 1.14 km | ways [1203080239](https://www.openstreetmap.org/way/1203080239) | unchanged | Verified | 95% within 8 m |
| unnamed ditch | ditch | 23.24527, 91.10089 | 1.11 km | ways [1243452666](https://www.openstreetmap.org/way/1243452666) | unchanged | Verified | 95% within 6 m |
| unnamed canal | canal | 23.19625, 91.13008 | 1.03 km | ways [1204821112](https://www.openstreetmap.org/way/1204821112) [1204821127](https://www.openstreetmap.org/way/1204821127) | unchanged | Verified | 95% within 9 m |
| unnamed ditch | ditch | 23.22987, 91.06775 | 0.96 km | ways [1315056013](https://www.openstreetmap.org/way/1315056013) | unchanged | Verified | 95% within 2 m |
| unnamed ditch | ditch | 23.22268, 91.11474 | 0.92 km | ways [1314581556](https://www.openstreetmap.org/way/1314581556) | unchanged | Verified | 95% within 3 m |
| unnamed ditch | ditch | 23.19769, 91.09014 | 0.90 km | ways [1044439640](https://www.openstreetmap.org/way/1044439640) | unchanged | Verified | 95% within 8 m |
| unnamed canal | canal | 23.26565, 91.04233 | 0.85 km | ways [1044526943](https://www.openstreetmap.org/way/1044526943) | unchanged | Verified | 95% within 2 m |
| unnamed ditch | ditch | 23.17570, 91.10539 | 0.81 km | ways [1043802292](https://www.openstreetmap.org/way/1043802292) | unchanged | Verified | 95% within 5 m |
| unnamed canal | canal | 23.23690, 91.12651 | 0.80 km | ways [1044267770](https://www.openstreetmap.org/way/1044267770) | unchanged | Verified | 95% within 2 m |
| unnamed ditch | ditch | 23.22942, 91.07624 | 0.79 km | ways [1548515157](https://www.openstreetmap.org/way/1548515157) [1315056008](https://www.openstreetmap.org/way/1315056008) | unchanged | Verified | 95% within 5 m |
| unnamed canal | canal | 23.20599, 91.13499 | 0.78 km | ways [1204821119](https://www.openstreetmap.org/way/1204821119) | unchanged | Verified | 95% within 9 m |
| unnamed canal | canal | 23.24896, 91.04371 | 0.72 km | ways [1044526943](https://www.openstreetmap.org/way/1044526943) | unchanged | Verified | 95% within 2 m |
| unnamed canal | canal | 23.23208, 91.12202 | 0.70 km | ways [1204927315](https://www.openstreetmap.org/way/1204927315) [1044267770](https://www.openstreetmap.org/way/1044267770) | unchanged | Verified | 95% within 4 m |
| unnamed canal | canal | 23.20596, 91.12743 | 0.67 km | ways [1204821118](https://www.openstreetmap.org/way/1204821118) | unchanged | Verified | 95% within 8 m |
| unnamed ditch | ditch | 23.21502, 91.08076 | 0.66 km | ways [1203165075](https://www.openstreetmap.org/way/1203165075) [1366028469](https://www.openstreetmap.org/way/1366028469) | unchanged | Verified | 95% within 4 m |
| Ghagoriya KHAL | canal, water area | 23.17532, 91.13275 | 0.63 km | ways [1043802293](https://www.openstreetmap.org/way/1043802293) [1309533012](https://www.openstreetmap.org/way/1309533012) | unchanged | Verified | 95% within 2 m |
| unnamed canal | canal | 23.24035, 91.15056 | 0.62 km | ways [1044413276](https://www.openstreetmap.org/way/1044413276) | unchanged | Verified | 95% within 7 m |
| unnamed ditch | ditch | 23.19214, 91.09567 | 0.60 km | ways [1203165054](https://www.openstreetmap.org/way/1203165054) | unchanged | Verified | 95% within 5 m |
| unnamed ditch | ditch | 23.20584, 91.09208 | 0.59 km | ways [1203165051](https://www.openstreetmap.org/way/1203165051) | unchanged | Verified | 95% within 8 m |
| unnamed canal | canal | 23.25671, 91.06545 | 0.57 km | ways [1355127234](https://www.openstreetmap.org/way/1355127234) | unchanged | Verified | 95% within 9 m |
| unnamed canal | canal | 23.20628, 91.12207 | 0.55 km | ways [1204821118](https://www.openstreetmap.org/way/1204821118) | unchanged | Verified | 95% within 8 m |
| unnamed canal | canal | 23.21106, 91.04279 | 0.54 km | ways [1222670154](https://www.openstreetmap.org/way/1222670154) | unchanged | Verified | 95% within 6 m |
| unnamed ditch | ditch | 23.17976, 91.10084 | 0.45 km | ways [1043802292](https://www.openstreetmap.org/way/1043802292) | unchanged | Verified | 95% within 5 m |
| unnamed canal | canal | 23.21339, 91.04396 | 0.43 km | ways [1204893368](https://www.openstreetmap.org/way/1204893368) | unchanged | Verified | 95% within 5 m |
| unnamed ditch | ditch | 23.23285, 91.10664 | 0.43 km | ways [1307170574](https://www.openstreetmap.org/way/1307170574) | unchanged | Verified | 95% within 8 m |
| unnamed ditch | ditch | 23.18689, 91.09529 | 0.39 km | ways [1203165054](https://www.openstreetmap.org/way/1203165054) [1314602925](https://www.openstreetmap.org/way/1314602925) | unchanged | Verified | 95% within 5 m |
| unnamed canal, ditch | canal, ditch | 23.24807, 91.06768 | 0.38 km | ways [1243452690](https://www.openstreetmap.org/way/1243452690) [1355127236](https://www.openstreetmap.org/way/1355127236) | unchanged | Verified | 95% within 1 m |
| unnamed ditch | ditch | 23.23369, 91.09524 | 0.37 km | ways [1548515155](https://www.openstreetmap.org/way/1548515155) | unchanged | Verified | 95% within 3 m |
| unnamed ditch | ditch | 23.23513, 91.10136 | 0.36 km | ways [1548516800](https://www.openstreetmap.org/way/1548516800) | unchanged | Verified | 95% within 2 m |
| unnamed ditch | ditch | 23.21699, 91.06326 | 0.33 km | ways [1315056014](https://www.openstreetmap.org/way/1315056014) | unchanged | Verified | 95% within 4 m |
| unnamed ditch | ditch | 23.23563, 91.10501 | 0.33 km | ways [1307170574](https://www.openstreetmap.org/way/1307170574) | unchanged | Verified | 95% within 4 m |
| unnamed canal | canal | 23.24413, 91.13441 | 0.33 km | ways [550019871](https://www.openstreetmap.org/way/550019871) [1205403444](https://www.openstreetmap.org/way/1205403444) | unchanged | Verified | 95% within 5 m |
| unnamed canal, ditch | canal, ditch | 23.25419, 91.06701 | 0.32 km | ways [1355127234](https://www.openstreetmap.org/way/1355127234) [1355127235](https://www.openstreetmap.org/way/1355127235) | unchanged | Verified | 95% within 7 m |
| unnamed canal | canal | 23.19321, 91.11483 | 0.30 km | ways [1203080239](https://www.openstreetmap.org/way/1203080239) | unchanged | Verified | 95% within 9 m |
| Dakatia River | river, ditch | 23.22881, 91.10633 | 0.30 km | ways [937450660](https://www.openstreetmap.org/way/937450660) [1307170574](https://www.openstreetmap.org/way/1307170574) | unchanged | Verified | 95% within 3 m |
| unnamed canal | canal | 23.24091, 91.13016 | 0.30 km | ways [1044267770](https://www.openstreetmap.org/way/1044267770) | unchanged | Verified | 95% within 1 m |
| unnamed ditch | ditch | 23.19837, 91.08448 | 0.28 km | ways [1044439641](https://www.openstreetmap.org/way/1044439641) | unchanged | Verified | 95% within 5 m |
| unnamed ditch | ditch | 23.21183, 91.07941 | 0.27 km | ways [1203165068](https://www.openstreetmap.org/way/1203165068) | unchanged | Verified | 95% within 5 m |
| unnamed canal | canal | 23.20096, 91.12026 | 0.27 km | ways [1203080239](https://www.openstreetmap.org/way/1203080239) [1204821123](https://www.openstreetmap.org/way/1204821123) | unchanged | Verified | 95% within 7 m |
| unnamed canal | canal | 23.19749, 91.13641 | 0.25 km | ways [1204821127](https://www.openstreetmap.org/way/1204821127) | unchanged | Verified | 95% within 7 m |
| unnamed canal | canal | 23.24369, 91.13256 | 0.25 km | ways [1549381709](https://www.openstreetmap.org/way/1549381709) | unchanged | Verified | 95% within 6 m |
| unnamed canal | canal | 23.17083, 91.09450 | 0.24 km | ways [1203120615](https://www.openstreetmap.org/way/1203120615) | unchanged | Verified | 95% within 5 m |
| unnamed canal | canal | 23.20446, 91.12386 | 0.24 km | ways [1204927317](https://www.openstreetmap.org/way/1204927317) | unchanged | Verified | 95% within 10 m |
| unnamed ditch | ditch | 23.23435, 91.09824 | 0.24 km | ways [1548515155](https://www.openstreetmap.org/way/1548515155) | unchanged | Verified | 95% within 3 m |
| unnamed canal | canal | 23.23194, 91.03060 | 0.23 km | ways [1204893371](https://www.openstreetmap.org/way/1204893371) | unchanged | Verified | 95% within 3 m |
| unnamed ditch | ditch | 23.18185, 91.09972 | 0.22 km | ways [1043802292](https://www.openstreetmap.org/way/1043802292) [1314602929](https://www.openstreetmap.org/way/1314602929) | unchanged | Verified | 95% within 2 m |
| unnamed canal | canal | 23.19113, 91.13527 | 0.17 km | ways [1204821126](https://www.openstreetmap.org/way/1204821126) | unchanged | Verified | 95% within 6 m |
| unnamed canal | canal | 23.24498, 91.04414 | 0.17 km | ways [1044526943](https://www.openstreetmap.org/way/1044526943) | unchanged | Verified | 95% within 1 m |
| unnamed canal | canal | 23.21431, 91.04697 | 0.16 km | ways [1204893368](https://www.openstreetmap.org/way/1204893368) | unchanged | Verified | 95% within 6 m |
| unnamed canal | canal | 23.17368, 91.08741 | 0.14 km | ways [1203120621](https://www.openstreetmap.org/way/1203120621) [1203203068](https://www.openstreetmap.org/way/1203203068) | unchanged | Verified | 95% within 6 m |
| unnamed ditch | ditch | 23.21607, 91.06509 | 0.13 km | ways [1315056014](https://www.openstreetmap.org/way/1315056014) | unchanged | Verified | 95% within 2 m |
| unnamed ditch | ditch | 23.20675, 91.08907 | 0.12 km | ways [1203165050](https://www.openstreetmap.org/way/1203165050) [1203165051](https://www.openstreetmap.org/way/1203165051) | unchanged | Verified | 95% within 5 m |
| unnamed ditch | ditch | 23.24610, 91.09467 | 0.12 km | ways [1243452666](https://www.openstreetmap.org/way/1243452666) | unchanged | Verified | 95% within 3 m |
| unnamed ditch | ditch | 23.21165, 91.08064 | 0.11 km | ways [1203165075](https://www.openstreetmap.org/way/1203165075) | unchanged | Verified | 95% within 1 m |
| unnamed canal | canal | 23.17457, 91.12898 | 0.11 km | ways [1204821111](https://www.openstreetmap.org/way/1204821111) | missing, now added | Verified | 95% within 0 m |
| unnamed ditch | ditch | 23.24428, 91.10699 | 0.10 km | ways [1243452666](https://www.openstreetmap.org/way/1243452666) | unchanged | Verified | 95% within 3 m |
| unnamed canal | canal | 23.21276, 91.11816 | 0.09 km | ways [1044267769](https://www.openstreetmap.org/way/1044267769) [1203080239](https://www.openstreetmap.org/way/1203080239) | unchanged | Verified | 95% within 4 m |
| unnamed canal | canal | 23.17138, 91.09541 | 0.09 km | ways [1203120618](https://www.openstreetmap.org/way/1203120618) | missing, now added | Verified | 95% within 0 m |
| unnamed canal | canal | 23.20088, 91.11505 | 0.08 km | ways [1225365622](https://www.openstreetmap.org/way/1225365622) | missing, now added | Verified | 95% within 0 m |
| unnamed canal | canal | 23.24229, 91.13137 | 0.07 km | ways [1044267770](https://www.openstreetmap.org/way/1044267770) | unchanged | Verified | 95% within 1 m |
| unnamed ditch | ditch | 23.23062, 91.10658 | 0.06 km | ways [1307170574](https://www.openstreetmap.org/way/1307170574) | unchanged | Verified | 95% within 3 m |
| unnamed canal | canal | 23.21249, 91.06423 | 0.04 km | ways [1203165088](https://www.openstreetmap.org/way/1203165088) | unchanged | Verified | 95% within 1 m |
| unnamed ditch | ditch | 23.21107, 91.08091 | 0.04 km | ways [1203165075](https://www.openstreetmap.org/way/1203165075) | missing, now added | Verified | 95% within 0 m |
| unnamed canal | canal | 23.17329, 91.08711 | 0.03 km | ways [1203120621](https://www.openstreetmap.org/way/1203120621) | unchanged | Verified | 95% within 0 m |
| unnamed canal | canal | 23.20633, 91.13095 | 0.03 km | ways [1204821121](https://www.openstreetmap.org/way/1204821121) | missing, now added | Verified | 95% within 0 m |

520 of 520 ponds match a mapped pond; each has a row in the CSV file.

## Mosque buildings without a marker

Every village has a mosque, but few are mapped. Where none is, the game draws one on a real footprint of fitting size. That building is our choice, so it has no name and no marker.

| Building | Union | Coordinates | Source | Status |
| --- | --- | --- | --- | --- |
| Village mosque 1 | Bakoi | 23.32288, 91.09674 | a real footprint near the middle of the village | Not verified: our choice of building |
| Village mosque 2 | Bakoi | 23.31319, 91.11691 | a real footprint near the middle of the village | Not verified: our choice of building |
| Village mosque 3 | Bakoi | 23.31152, 91.08507 | a real footprint near the middle of the village | Not verified: our choice of building |
| Village mosque 4 | Bakoi | 23.28826, 91.06654 | a real footprint near the middle of the village | Not verified: our choice of building |
| Village mosque 5 | Mudaffarganj North and South | 23.26993, 91.04588 | a real footprint near the middle of the village | Not verified: our choice of building |
| Village mosque 6 | Laksam Municipality | 23.25345, 91.12782 | a real footprint near the middle of the village | Not verified: our choice of building |
| Village mosque 7 | Kandirpar | 23.25120, 91.07946 | a real footprint near the middle of the village | Not verified: our choice of building |
| Village mosque 8 | Kandirpar | 23.24972, 91.11532 | a real footprint near the middle of the village | Not verified: our choice of building |
| Village mosque 9 | Laksam Municipality | 23.24806, 91.12124 | a real footprint near the middle of the village | Not verified: our choice of building |
| Village mosque 10 | Laksam Municipality | 23.24427, 91.12820 | a real footprint near the middle of the village | Not verified: our choice of building |
| Village mosque 11 | Laksam Municipality | 23.24412, 91.11108 | a real footprint near the middle of the village | Not verified: our choice of building |
| Village mosque 12 | Laksam Municipality | 23.23853, 91.11529 | a real footprint near the middle of the village | Not verified: our choice of building |
| Village mosque 13 | Laksam Municipality | 23.23342, 91.11808 | a real footprint near the middle of the village | Not verified: our choice of building |
| Village mosque 14 | Laksam Municipality | 23.23172, 91.12883 | a real footprint near the middle of the village | Not verified: our choice of building |
| Mosque | Laksam Municipality | 23.23084, 91.11583 | OpenStreetMap [way 432343755](https://www.openstreetmap.org/way/432343755) | Verified |
| Village mosque 16 | Laksam Municipality | 23.23022, 91.11321 | a real footprint near the middle of the village | Not verified: our choice of building |
| Village mosque 17 | Laksam East | 23.22591, 91.17784 | a real footprint near the middle of the village | Not verified: our choice of building |
| Village mosque 18 | Gobindapur | 23.22093, 91.10329 | a real footprint near the middle of the village | Not verified: our choice of building |
| Village mosque 19 | Mudaffarganj North and South | 23.22040, 91.03811 | a real footprint near the middle of the village | Not verified: our choice of building |
| Village mosque 20 | Mudaffarganj North and South | 23.21694, 91.05093 | a real footprint near the middle of the village | Not verified: our choice of building |
| Village mosque 21 | Gobindapur | 23.21625, 91.08052 | a real footprint near the middle of the village | Not verified: our choice of building |
| Village mosque 22 | Gobindapur | 23.21595, 91.07770 | a real footprint near the middle of the village | Not verified: our choice of building |
| Village mosque 23 | Gobindapur | 23.21577, 91.08480 | a real footprint near the middle of the village | Not verified: our choice of building |
| Village mosque 24 | Mudaffarganj North and South | 23.21559, 91.03575 | a real footprint near the middle of the village | Not verified: our choice of building |
| Village mosque 25 | Gobindapur | 23.21406, 91.10731 | a real footprint near the middle of the village | Not verified: our choice of building |
| Village mosque 26 | Mudaffarganj North and South | 23.20920, 91.05881 | a real footprint near the middle of the village | Not verified: our choice of building |
| Village mosque 27 | Uttarda | 23.20543, 91.15186 | a real footprint near the middle of the village | Not verified: our choice of building |
| Village mosque 28 | Uttarda | 23.20120, 91.11419 | a real footprint near the middle of the village | Not verified: our choice of building |
| Village mosque 29 | Azgara | 23.20012, 91.17712 | a real footprint near the middle of the village | Not verified: our choice of building |
| Village mosque 30 | Uttarda | 23.19410, 91.10805 | a real footprint near the middle of the village | Not verified: our choice of building |
| Village mosque 31 | Gobindapur | 23.18937, 91.10617 | a real footprint near the middle of the village | Not verified: our choice of building |
| Village mosque 32 | Uttarda | 23.18281, 91.11102 | a real footprint near the middle of the village | Not verified: our choice of building |
| Village mosque 33 | Gobindapur | 23.18235, 91.10260 | a real footprint near the middle of the village | Not verified: our choice of building |
| Village mosque 34 | Gobindapur | 23.17087, 91.09533 | a real footprint near the middle of the village | Not verified: our choice of building |

## What is not real

Fuel stations, shop names, roadside trees and poles, small ponds in unions where few are mapped, and the two sets of traffic lights are decoration. They are not claimed as real locations.
