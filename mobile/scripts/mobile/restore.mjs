// Expand the private gallery only into generated build output.
import {createDecipheriv} from 'node:crypto';
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs';
import {dirname} from 'node:path';
const key=Buffer.from((process.env.GARDEN_PHOTO_KEY || '').trim(),'base64');
if(key.length!==32) throw Error('Set GARDEN_PHOTO_KEY to the private gallery key');
const bytes=readFileSync('gallery.bin');
const decipher=createDecipheriv('aes-256-gcm',key,bytes.subarray(0,12));
decipher.setAuthTag(bytes.subarray(12,28));
const files=JSON.parse(Buffer.concat([decipher.update(bytes.subarray(28)),decipher.final()]));
if(JSON.parse(Buffer.from(files['data.json'],'base64')).gardenPhotos.length!==22) throw Error('Incorrect gallery count');
for(const [name,value] of Object.entries(files)){
  if(!/^(data\.json|templates\/campus\.html|assets\/(campus\/(grid\/\d+|garden-\d+)|thumbs\/flora-00[57])\.jpg)$/.test(name)) throw Error('Invalid gallery path');
  mkdirSync(dirname('dist/'+name),{recursive:true});
  writeFileSync('dist/'+name,Buffer.from(value,'base64'));
}
