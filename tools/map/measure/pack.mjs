// Heights per footprint -> tools/map/raw/heights.json.gz; canopy in 10 m cells -> public/map/t_<i>_<j>.bin (4 bits a cell)
import fs from 'node:fs';import zlib from 'node:zlib';import proj4 from 'proj4';
const D=process.argv[2]??'E:/New folder (2)/',o=JSON.parse(fs.readFileSync('ob2m.json')),g=fs.readFileSync('ob2m.bin'),U='+proj=utm +zone=46 +datum=WGS84 +units=m';
const F=JSON.parse(zlib.gunzipSync(fs.readFileSync(D+'tools/map/raw/footprints.json.gz')));const KX=102290,KZ=110718,LON=91.120112,LAT=23.241503;
const at=(lon,lat)=>{const[x,y]=proj4('WGS84',U,[lon,lat]);const i=Math.floor((x-o.X0)/2),j=Math.floor((o.Y1-y)/2);return i<0||j<0||i>=o.W||j>=o.H?0:g[j*o.W+i]/8};
fs.writeFileSync(D+'tools/map/raw/heights.json.gz',zlib.gzipSync(JSON.stringify(F.map(([lon,lat,w,d,rot])=>{const v=[],co=Math.cos(rot),si=Math.sin(rot);for(let a=-2;a<=2;a++)for(let b=-2;b<=2;b++){const u=a/5*w,q=b/5*d;v.push(at(lon+(u*co+q*si)/KX,lat-(-u*si+q*co)/KZ))}v.sort((a,b)=>a-b);return Math.round(v[18]*10)/10})),{level:9}));
const C=JSON.parse(fs.readFileSync('chm.json')).map(c=>({...c,b:fs.readFileSync(`chm_${c.q}.bin`)})),R=6378137,rad=Math.PI/180;
const chm=(x,z)=>{const lon=LON+x/KX,lat=LAT-z/KZ,X=lon*rad*R,Y=R*Math.log(Math.tan(Math.PI/4+lat*rad/2));for(const c of C){const i=Math.floor((X-c.left)/c.r),j=Math.floor((c.top-Y)/c.r);if(i>=0&&j>=0&&i<c.w&&j<c.h)return c.b[j*c.w+i]}return 0};
const {TILES}=await import('file:///'+D+'src/game/world/derived.ts');let bytes=0,n=0;for(const k of TILES){const[ti,tj]=k.split('_').map(Number),out=new Uint8Array(20000);
for(let j=0;j<200;j++)for(let i=0;i<200;i++){const v=[];for(const a of[2,5,8])for(const b of[2,5,8])v.push(chm(ti*2000+i*10+a,tj*2000+j*10+b));v.sort((a,b)=>b-a);if(v.filter(h=>h>=3).length<4)continue;const h=(v[0]+v[1]+v[2])/3,q=Math.max(1,Math.min(15,Math.round((h-2)/1.5)));n++;const c=j*200+i;out[c>>1]|=c&1?q<<4:q}
fs.writeFileSync(`${D}public/map/t_${k}.bin`,out);bytes+=20000}console.log(TILES.size,'tiles',bytes,'bytes',n,'cells with trees');
