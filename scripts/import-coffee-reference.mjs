import sharp from 'sharp';
import { mkdir } from 'node:fs/promises';
const source = '/home/macar/İndirilenler';
await mkdir('public/coffee', { recursive: true });
// Decorative regions only. Forms, numbers and operational text remain live HTML.
await sharp(`${source}/DİSPLAY.png`).extract({left:0,top:1325,width:941,height:347}).webp({quality:90}).toFile('public/coffee/display-footer.webp');
await sharp(`${source}/MOBİL.png`).extract({left:700,top:140,width:230,height:180}).webp({quality:90}).toFile('public/coffee/bean.webp');
await sharp(`${source}/MOBİL.png`).extract({left:0,top:1490,width:250,height:182}).webp({quality:90}).toFile('public/coffee/leaves.webp');
const names = ['americano','latte','cappuccino','mocha','espresso','flat-white','iced-latte','cold-brew'];
await sharp(`${source}/KASİYER.png`).extract({left:570,top:0,width:520,height:105}).resize(1400,941,{fit:'fill'}).blur(10).webp({quality:80}).toFile('public/coffee/atmosphere.webp');
for (let i=0;i<names.length;i++) {
  await sharp(`${source}/KASİYER.png`).extract({left:[678,828,978,1130][i%4],top:i<4?224:368,width:126,height:74}).webp({quality:90}).toFile(`public/coffee/${names[i]}.webp`);
}
