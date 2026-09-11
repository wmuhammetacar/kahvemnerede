// Isolated visual fixtures. No request to an application API is allowed through.
import { chromium } from '@playwright/test';
import { mkdir, writeFile, readFile } from 'node:fs/promises';
import assert from 'node:assert/strict';
const phase = process.argv[2] || 'before';
if (!['before', 'after'].includes(phase)) throw new Error('Use before or after');
const out = `screenshots/gorev-107/${phase}`;
await mkdir(out, { recursive: true });
const browser = await chromium.launch({ headless: true });
const sizes = [[390,844],[768,1024],[1024,768],[1366,768],[1440,900],[1920,1080]];
const routes = ['/login','/change-password','/panel','/panel/history','/panel/reports','/panel/settings','/panel/branches','/panel/staff','/b/ritual/track','/t/fixture','/b/ritual/display','/track','/display'];
const business = { name: 'LUUQ Coffee Roastery', logoUrl: null, primaryColor: null, trackingTitle: null, readyMessage: null };
const branches = [{id:'b1',name:'Çukurambar',slug:'ritual',active:true,timezone:'Europe/Istanbul'},{id:'b2',name:'Bahçeşehir',slug:'bahcesehir',active:true,timezone:'Europe/Istanbul'}];
const results = [];
async function capture(route, width, height, state, name) {
  const context = await browser.newContext({ viewport:{width,height}, serviceWorkers:'block' });
  const orders = state === 'empty' ? [] : Array.from({length:state === 'many' ? 12 : 3},(_,i)=>({id:`o${i}`,orderNumber:String(184+i),status:state === 'waiting' ? 'WAITING':'READY',createdAt:new Date(Date.now()-(i+1)*240000).toISOString(),readyAt:new Date().toISOString(),completedAt:new Date().toISOString()}));
  const status = ['waiting','completed'].includes(state) ? state.toUpperCase() : 'READY';
  // Simulate a persistent SSE connection, without changing the production hook.
  await context.addInitScript(({orders,status,after})=>{
    if(after) {
      window.notificationRequests=0;
      window.Notification=class { static permission='default'; static async requestPermission(){window.notificationRequests++;return 'denied';} };
    }
    window.EventSource = class {
      constructor(url) { this.timer=setTimeout(()=>{this.onopen?.({}); this.onmessage?.({data:JSON.stringify(String(url).includes('track') ? {orderNumber:'184',status,branchSlug:'ritual'} : {orders})});},80); }
      close(){clearTimeout(this.timer);}
    };
  },{orders,status,after:phase==='after'});
  const page = await context.newPage();
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  await context.route('**/api/**',async r=>{
    const p=new URL(r.request().url()).pathname;
    let data;
    if(p==='/api/auth/me' && ['/track','/display'].includes(route)) return r.fulfill({status:401,json:{error:'Unauthorized'}});
    if(p==='/api/auth/me') data={user:{id:'s1',role:route==='/panel'?'CASHIER':'ADMIN',mustChangePassword:false,branchId:'b1',branchSlug:'ritual',branchName:'Çukurambar',business}};
    else if(p.includes('/branding/')) data={branch:branches[0],business};
    else if(p==='/api/admin/business') data={business};
    else if(p==='/api/admin/branches') data={branches};
    else if(p==='/api/admin/staff') data={staff:[{id:'s1',email:'yonetici@example.test',role:'ADMIN',active:true,mustChangePassword:false,branch:branches[0]},{id:'s2',email:'kasa@example.test',role:'CASHIER',active:true,mustChangePassword:true,branch:branches[0]}]};
    else if(p.includes('/reports/summary')) data={summary:{total:128,completed:119,active:6,ready:3,avgPreparationMs:184000,avgPickupMs:42000,avgTotalMs:226000,longWaitCount:4},hourly:Array.from({length:24},(_,hour)=>({hour,count:hour>7&&hour<20?Math.max(2,18-Math.abs(14-hour)*3):0})),daily:[],branches:null,timezone:'Europe/Istanbul',range:'today',start:new Date().toISOString(),end:new Date().toISOString()};
    else if(p.startsWith('/api/track/')) data={orderNumber:'184',status,branchSlug:'ritual'};
    else if(p==='/api/orders'||p==='/api/history'||p.endsWith('/orders')) data={orders};
    else return r.fulfill({status:418,json:{error:'Blocked by isolated visual fixture'}});
    await r.fulfill({json:data});
  });
  // AFTER uses a real generated QR for this isolated URL, not a production branch.
  await context.route('https://api.qrserver.com/**',async r=> phase==='before' ? r.abort() : r.fulfill({contentType:'image/png',body:await readFile('/tmp/opencode/luuq-fixture-qr.png')}));
  await page.goto(`http://localhost:3108${route}`,{waitUntil:'networkidle'});
  if(new URL(page.url()).pathname!==route) throw new Error(`Unexpected redirect: ${route} -> ${page.url()}`);
  await page.waitForTimeout(1200);
  await page.screenshot({path:`${out}/${name}.png`,fullPage:true});
  let accessibility;
  const checks=[];
  if(phase==='after' && /^\d/.test(name)) {
    await page.addScriptTag({path:'/tmp/opencode/axe.min.js'});
    accessibility=await page.evaluate(async()=>{const r=await window.axe.run(document,{runOnly:{type:'tag',values:['wcag2a','wcag2aa','wcag21aa']}});return {violations:r.violations.map(v=>({id:v.id,impact:v.impact,nodes:v.nodes.map(n=>({target:n.target,summary:n.failureSummary}))})),incomplete:r.incomplete.map(v=>v.id)};});
  }
  if(phase==='after' && name==='08-track-waiting-mobile') {
    assert.equal(await page.evaluate(()=>window.notificationRequests),0);
    await page.getByRole('button',{name:'Hazır olduğunda bana bildir'}).click();
    await page.getByRole('status').filter({hasText:'Bildirim izni verilmedi'}).waitFor();
    assert.equal(await page.evaluate(()=>window.notificationRequests),1);
    checks.push('Mock notification permission: no automatic request; explicit click requests once; denial guidance visible');
  }
  if(phase==='after' && name==='18-settings') {
    for(const format of ['counter','table']) {
      await page.emulateMedia({media:'screen'});
      await page.getByLabel('Baskı düzeni').selectOption(format);
      await page.emulateMedia({media:'print'});
      await page.pdf({path:`${out}/qr-${format}-MOCKED.pdf`,preferCSSPageSize:true,printBackground:true});
    }
    await page.emulateMedia({media:'screen'});
    checks.push('A6 counter and compact table PDF generated with isolated-URL QR');
  }
  results.push({name,route,width,height,state,mocked:true,overflow:await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),errors,accessibility,checks});
  await context.close();
}
try {
  if(!process.argv.includes('--named')) for(const route of routes) for(const [w,h] of sizes) await capture(route,w,h,'waiting',`${route.replaceAll('/','_')}-${w}`);
  const shots=[['01-login-desktop','/login',1440,900,'empty'],['02-login-mobile','/login',390,844,'empty'],['03-cashier-empty-1366','/panel',1366,768,'empty'],['04-cashier-waiting-1366','/panel',1366,768,'waiting'],['05-cashier-ready-1366','/panel',1366,768,'ready'],['06-cashier-tablet','/panel',768,1024,'waiting'],['07-track-entry-mobile','/b/ritual/track',390,844,'empty'],['08-track-waiting-mobile','/t/fixture',390,844,'waiting'],['09-track-ready-mobile','/t/fixture',390,844,'ready'],['10-track-completed-mobile','/t/fixture',390,844,'completed'],['11-display-empty-1920','/b/ritual/display',1920,1080,'empty'],['12-display-ready-1920','/b/ritual/display',1920,1080,'ready'],['13-display-many-orders-1920','/b/ritual/display',1920,1080,'many'],...['history','reports','branches','staff','settings'].map((r,i)=>[`${14+i}-${r}`,`/panel/${r}`,1440,900,'ready'])];
  for(const [name,route,w,h,state] of shots) await capture(route,w,h,state,name);
} finally { await writeFile(`${out}/results.json`,JSON.stringify(results,null,2)); await browser.close(); }
console.log(`${phase}: ${results.length} mocked screenshots; ${results.filter(r=>r.overflow).length} overflows; ${results.filter(r=>r.errors.length).length} page errors`);
