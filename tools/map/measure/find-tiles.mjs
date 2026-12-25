import {fromUrl} from 'geotiff';import proj4 from 'proj4';import fs from 'node:fs';
const U='+proj=utm +zone=46 +datum=WGS84 +units=m';const c=[[91.005,23.13],[91.205,23.13],[91.005,23.35],[91.205,23.35]].map(p=>proj4('WGS84',U,p));
const b=[Math.min(...c.map(p=>p[0])),Math.min(...c.map(p=>p[1])),Math.max(...c.map(p=>p[0])),Math.max(...c.map(p=>p[1]))];console.log('utm',b.map(Math.round));
const hit=[];for(const n of['31','37']){const k=await(await fetch(`https://storage.googleapis.com/open-buildings-temporal-data/v1/manifests/${n}_EPSG_32646_2023_06_30.json`,{signal:AbortSignal.timeout(40000)})).json();const base=k.uriPrefix.replace('gs://','https://storage.googleapis.com/');if(n==='31')console.log(JSON.stringify(k.bands));
for(const s of k.tilesets.flatMap(t=>t.sources)){const a=s.affineTransform,x0=a.translateX,y1=a.translateY,x1=x0+a.scaleX*s.dimensions.width,y0=y1+a.scaleY*s.dimensions.height;if(x1>b[0]&&x0<b[2]&&y1>b[1]&&y0<b[3])hit.push({u:base+s.uris[0],x0,y0,x1,y1})}}
console.log(hit);fs.writeFileSync('ob.json',JSON.stringify({b,hit}));
const im=await(await fromUrl(hit[0].u)).getImage();console.log(im.getWidth(),im.getHeight(),im.getSamplesPerPixel(),im.getBitsPerSample(),im.getTileWidth(),im.getTileHeight(),im.fileDirectory.Compression,im.fileDirectory.PlanarConfiguration,im.fileDirectory.GDAL_METADATA?.slice(0,800));
