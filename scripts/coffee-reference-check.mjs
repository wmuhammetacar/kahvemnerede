import { chromium } from '@playwright/test';
import { PrismaClient } from '@prisma/client';
import argon2 from 'argon2';
import { randomBytes } from 'node:crypto';
import { spawn } from 'node:child_process';
import { mkdir } from 'node:fs/promises';
import assert from 'node:assert/strict';
const db = new PrismaClient();
const box = (page, sel) => page.evaluate((s) => { const el = document.querySelector(s); if (!el) return null; const r = el.getBoundingClientRect(); return { x: Math.round(r.x), y: Math.round(r.y), w: Math.round(r.width), h: Math.round(r.height) }; }, sel);
const audit = (page) => page.evaluate(() => {
  const imgs = [...document.querySelectorAll('.coffee-product img')];
  const cols = [...document.querySelectorAll('.coffee-display-column')].map((el) => Math.round(el.getBoundingClientRect().width));
  return {
    overflowX: document.documentElement.scrollWidth > window.innerWidth + 1,
    brokenImages: imgs.filter((i) => i.complete && i.naturalWidth === 0).length,
    images: imgs.length,
    displayColumns: cols,
    readyTiles: document.querySelectorAll('.display-tile-number').length,
    waitingNumbers: document.querySelectorAll('.coffee-waiting-number').length,
    footerArt: !!document.querySelector('.coffee-display-art'),
  };
});
const id = randomBytes(5).toString('hex');
const email = `visual-${id}@example.test`;
const password = randomBytes(20).toString('hex');
const origin = 'http://localhost:3111';
const server = spawn('node',['node_modules/next/dist/bin/next','start','-p','3111'],{stdio:'ignore',env:{...process.env,SESSION_SECRET:randomBytes(40).toString('hex'),APP_ORIGIN:origin,NEXT_PUBLIC_APP_URL:origin,NODE_ENV:'production'}});
let business, branch, browser;
const errors=[];
try {
  await mkdir('screenshots/coffee-reference',{recursive:true});
  business = await db.business.create({data:{name:'LUUQ Coffee Roastery',slug:`visual-${id}`}});
  branch = await db.branch.create({data:{businessId:business.id,name:'Coffee Roastery',slug:`visual-${id}`}});
  await db.user.create({data:{branchId:branch.id,email,passwordHash:await argon2.hash(password),role:'ADMIN'}});
  for (const [number, name, productId] of [['101','Latte','latte'],['5','Cappuccino','cappuccino'],['8','Mocha','mocha'],['1','Cold Brew','cold-brew']]) await db.order.create({data:{branchId:branch.id,orderNumber:number,trackingToken:randomBytes(32).toString('hex'),items:[{productId,name,quantity:1,unitPrice:8600}]}});
  for(let i=0;i<50;i++){try {if((await fetch(origin+'/login')).ok)break;}catch{} await new Promise(r=>setTimeout(r,200));}
  browser=await chromium.launch();
  const page=await browser.newPage({viewport:{width:1672,height:941}});
  page.on('pageerror',e=>errors.push(e.message));
  await page.goto(origin+'/login');
  await page.locator('input[type=email]').fill(email);
  await page.locator('input[type=password]').fill(password);
  await page.locator('button[type=submit]').click();
  await page.waitForURL('**/panel');
  const totals = await page.request.get(origin+'/api/orders/summary?branchId=other-tenant');
  assert.equal(totals.status(),200);
  assert.equal((await totals.json()).total,4);
  const injection = await page.request.post(origin+'/api/orders',{headers:{Origin:origin},data:{orderNumber:'999',items:[{productId:'latte',quantity:1,unitPrice:1}]}});
  assert.equal(injection.status(),400);
  await page.getByRole('button',{name:'Latte ekle',exact:true}).click();
  await page.getByRole('button',{name:'Americano ekle',exact:true}).click();
  await page.getByRole('button',{name:'Americano ekle',exact:true}).click();
  await page.getByRole('button',{name:'Cappuccino ekle',exact:true}).click();
  await page.locator('#order-input').fill('184');
  const panel = await audit(page);
  assert.equal(panel.overflowX,false,'cashier desktop must not overflow horizontally');
  assert.ok((await box(page,'.coffee-catalog'))?.w > 240,'product catalog must be visible');
  assert.ok((await box(page,'.coffee-cart'))?.w > 240,'cart must be visible');
  assert.ok((await box(page,'.service-entry'))?.w > 200,'number entry must be visible');
  assert.equal(panel.images,8,'all eight menu images must render');
  assert.equal(panel.brokenImages,0,'no broken menu images');
  await page.screenshot({path:'screenshots/coffee-reference/kasiyer.png',fullPage:true});
  await page.getByRole('button',{name:'Siparişi Tamamla'}).click();
  await page.waitForFunction(()=>document.querySelector('#order-input')?.value==='');
  const created=await db.order.findFirstOrThrow({where:{branchId:branch.id,orderNumber:'184'}});
  assert.equal(created.items.reduce((sum,item)=>sum+item.quantity*item.unitPrice,0),31300);
  await page.reload();
  await page.getByText('1 × Latte, 2 × Americano, 1 × Cappuccino').waitFor();
  await page.getByRole('button',{name:'Sipariş 184 hazır',exact:true}).click();
  await page.getByRole('button',{name:'Sipariş 184 geri al',exact:true}).waitFor();
  await page.getByRole('button',{name:'Sipariş 184 geri al',exact:true}).click();
  await page.getByRole('button',{name:'Sipariş 184 hazır',exact:true}).waitFor();
  await page.getByRole('button',{name:'Sipariş 184 hazır',exact:true}).click();
  await page.getByRole('button',{name:'Sipariş 184 teslim edildi',exact:true}).waitFor();
  const guest=await browser.newPage({viewport:{width:390,height:844}});
  guest.on('pageerror',e=>errors.push(e.message));
  await guest.goto(`${origin}/t/${created.trackingToken}?branch=${branch.slug}`);
  await guest.getByRole('heading',{name:'Hazır',exact:true}).waitFor();
  await guest.screenshot({path:'screenshots/coffee-reference/mobil.png',fullPage:true});
  assert.equal((await audit(guest)).overflowX,false,'mobile tracking must not overflow');
  await guest.goto(`${origin}/b/${branch.slug}/track`);
  await guest.getByRole('heading',{name:/Siparişin/}).waitFor();
  assert.equal((await audit(guest)).overflowX,false,'mobile entry must not overflow');
  await guest.screenshot({path:'screenshots/coffee-reference/mobil-giris.png',fullPage:true});
  await guest.goto(`${origin}/t/${created.trackingToken}?branch=${branch.slug}`);
  await guest.getByRole('heading',{name:'Hazır',exact:true}).waitFor();
  await guest.setViewportSize({width:941,height:1672});
  await guest.screenshot({path:'screenshots/coffee-reference/mobil-reference-size.png',fullPage:true});
  await db.order.update({where:{id:created.id},data:{status:'COMPLETED',completedAt:new Date()}});
  await db.order.deleteMany({where:{branchId:branch.id,id:{not:created.id}}});
  for(const number of ['5','101','1','8','12','15','20','27','32']) await db.order.create({data:{branchId:branch.id,orderNumber:number,status:['5','101'].includes(number)?'READY':'WAITING',readyAt:['5','101'].includes(number)?new Date():null,trackingToken:randomBytes(32).toString('hex')}});
  await guest.goto(`${origin}/b/${branch.slug}/display`);
  await guest.locator('.display-tile-number').first().waitFor();
  await guest.locator('.coffee-waiting-number').first().waitFor();
  const display = await audit(guest);
  assert.equal(display.overflowX,false,'display must not overflow horizontally');
  assert.equal(display.readyTiles,2,'both ready orders must render');
  assert.equal(display.waitingNumbers,7,'all waiting orders must render');
  assert.equal(display.displayColumns.length,2,'both display columns must render');
  assert.equal(display.footerArt,true,'decorative footer artwork must render');
  await guest.screenshot({path:'screenshots/coffee-reference/display.png',fullPage:true});
  await guest.setViewportSize({width:1920,height:1080});
  await guest.screenshot({path:'screenshots/coffee-reference/display-landscape.png',fullPage:true});
  await page.setViewportSize({width:390,height:844});
  await page.screenshot({path:'screenshots/coffee-reference/kasiyer-phone.png',fullPage:true});
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
  assert.deepEqual(errors,[]);
  console.log('PASS: cart total, persisted contents after reload, ready/undo, tracking, both display queues, mobile overflow, no browser errors.');
} finally {
  await browser?.close();
  server.kill('SIGTERM');
  if(branch){await db.order.deleteMany({where:{branchId:branch.id}});await db.user.deleteMany({where:{branchId:branch.id}});await db.branch.delete({where:{id:branch.id}});}
  if(business)await db.business.delete({where:{id:business.id}});
  await db.$disconnect();
}
