// Run against `python -m http.server 3000`. No production Sheets writes.
const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const fs=require('node:fs');const os=require('node:os');const path=require('node:path');
(async()=>{
 const out=fs.mkdtempSync(path.join(os.tmpdir(),'giasp-test-'));
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||'/usr/bin/chromium',headless:true,args:['--no-sandbox']});
 try{
  const context=await browser.newContext({viewport:{width:1440,height:1050},acceptDownloads:true,locale:'vi-VN',timezoneId:'America/Los_Angeles'});
  const remote=new Map(),errors=[];let writes=0;
  async function setup(ctx){
   await ctx.addInitScript(()=>sessionStorage.setItem('pwOk','1'));
   await ctx.route('https://script.google.com/**',async route=>{
    const req=route.request(),url=new URL(req.url());let json;
    if(req.method()==='POST'){
     writes++;const j=JSON.parse(req.postData());
     if(j.kind==='price_session'){remote.set(j.data.id,j.data);json={ok:true,sessionId:j.data.id};}else json={ok:true};
    }else if(url.searchParams.get('action')==='ping')json={ok:true,capabilities:['price_sessions_v1']};
    else {const kind=url.searchParams.get('kind');let data=null;
     if(kind==='price_sessions')data=Object.fromEntries([...remote].map(([id,s])=>[id,{id,createdAt:s.createdAt,fileName:s.fileName,sheetName:s.sheetName,label:s.label,category:s.config.tplName,groupId:s.config.tplId,count:Object.keys(s.records).length,rowCount:s.data.length}]));
     else if(kind?.startsWith('session_'))data=remote.get(kind.slice(8));json={ok:true,data};
    }
    await route.fulfill({json});
   });
  }
  await setup(context);const page=await context.newPage();page.on('pageerror',e=>errors.push(e.message));
  await page.clock.setFixedTime(new Date('2026-12-05T17:05:00Z'));
  await page.goto(process.env.GIASP_URL||'http://127.0.0.1:3000/',{waitUntil:'domcontentloaded'});
  await page.waitForFunction(()=>window.DealWorkspace&&typeof XLSX!=='undefined');
  assert.equal(await page.locator('#app').getAttribute('data-t'), 'retail-gold');
  const sample=process.env.GIASP_SAMPLE;
  if(sample)await page.locator('#dealQuickFile').setInputFiles(sample);
  else {
   const content=await page.evaluate(()=>{
    const data=[[]];for(let i=0;i<11;i++){const r=[];r[0]='OPPO A6x test '+i;r[4]='Ngày áp dụng:07/12/2026';r[6]='013149100'+String(5003+i);r[7]='Tặng PMH 250,000đ hoặc Giảm 200,000đ';r[18]='8,990,000đ';r[20]=8790000-i*10000;data.push(r);}
    const b=XLSX.utils.book_new();XLSX.utils.book_append_sheet(b,XLSX.utils.aoa_to_sheet(data),'Test');return [...new Uint8Array(XLSX.write(b,{type:'array',bookType:'xlsx'}))];
   });
   await page.locator('#dealQuickFile').setInputFiles({name:'test-prices.xlsx',mimeType:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',buffer:Buffer.from(content)});
  }
  await page.waitForFunction(()=>PriceSessions.listForAnalysis().length===1);
  const currentID = await page.evaluate(() => PriceSessions.listForAnalysis()[0].id);
  await page.click('#mtBtnDeals');await page.locator('.deal-options').filter({has:page.locator('#dealRefresh')}).evaluate(el=>el.open=true);await page.click('#dealRefresh');await page.waitForFunction(()=>DealWorkspace.getRows().length>0);
  const expected=sample?144:11;assert.equal(await page.evaluate(()=>DealWorkspace.getRows().length),expected);
  assert.equal(await page.inputValue('#dealDay'),'2026-12-07');
  assert.equal(await page.locator('#dealPriceDayLabel').textContent(), 'Giá áp dụng');
  assert.equal(await page.locator('#dealPriceDay').textContent(), '07/12/2026');
  assert.equal(await page.locator('#dealSessionTime').textContent(), '00:05, 06/12/2026');
  await page.fill('#dealDay', '2026-12-08');
  await page.waitForFunction(() => document.querySelector('#dealPriceDayLabel').textContent === 'Ngày đang xét');
  assert.match(await page.locator('#dealSourceNote').textContent(), /Ngày áp dụng ghi trong file 07\/12\/2026/);
  await page.click('#dealRefresh');
  await page.waitForFunction(() => document.querySelector('#dealPriceDay').textContent === '07/12/2026');
  const example=await page.evaluate(()=>DealWorkspace.getRows().find(r=>r.ma==='0131491005003'));
  assert.equal(example.finalPrice,8590000);assert.equal(example.saving,400000);
  assert(await page.locator('#dealBrand').isVisible());
  await page.selectOption('#dealBrand', example.brand);
  await page.selectOption('#dealPriceRange', '5to10');
  const scoped = await page.evaluate(() => DealWorkspace.getRows());
  assert(scoped.some(row => row.ma === '0131491005003'));
  assert(scoped.every(row => row.brand.toLowerCase() === example.brand.toLowerCase() && row.finalPrice >= 5e6 && row.finalPrice < 10e6));
  await page.selectOption('#dealDiscount', 'discounted');
  const deals = await page.evaluate(() => DealWorkspace.getRows());
  assert(deals.length && deals.every(row => row.saving > 0));
  await page.selectOption('#dealDiscount', 'topPercent');
  assert.equal(await page.evaluate(() => DealWorkspace.getRows().length), Math.ceil(deals.length * 0.2));
  await page.click('#dealReset');
  assert.equal(await page.evaluate(() => DealWorkspace.getRows().length), expected);
  await page.fill('#dealSearch','0131491005003');assert.equal(await page.locator('#dealBody tr').count(),1);await page.click('#dealReset');
  assert.equal(await page.inputValue('#dealSearch'), '');
  assert.equal(await page.locator('#dealHead th').count(), 8);
  await page.check('#dealAllColumns');
  assert.equal(await page.locator('#dealHead th').count(), 16);
  await page.uncheck('#dealAllColumns');
  await page.selectOption('#dealDiscount','topPercent');const top=await page.evaluate(()=>DealWorkspace.getRows());assert(top.length>0&&top.length<expected);assert(top.every(r=>r.saving>0));
  await page.selectOption('#dealDiscount','topSaving');const sorted=await page.evaluate(()=>DealWorkspace.getRows());assert(sorted[0].saving>=sorted.at(-1).saving);
  const suggested = await page.evaluate(() => DealExport.recommended([
   {ma: 'A', stock: 0, finalPrice: 100, saving: 500},
   {ma: 'B', stock: null, finalPrice: 100, saving: 250},
   {ma: 'C', stock: 2, finalPrice: 100, saving: 150},
   {ma: 'D', stock: 3, finalPrice: 100, saving: 0},
  ], {metric: 'saving'}).map(row => row.ma));
  assert.deepEqual(suggested, ['C', 'B']);
  for(const [id,name]of [['dealExcel','deals.xlsx'],['dealCsv','design.csv']]){const event=page.waitForEvent('download');await page.click('#'+id);await (await event).saveAs(path.join(out,name));}
  const csv = fs.readFileSync(path.join(out, 'design.csv'), 'utf8');
  assert.match(csv.split('\r\n')[0], /"Giá hiển thị","Nhãn mức giảm","Dòng giá đối chiếu"/);
  assert.match(csv, /"Giá áp dụng","00:05, 06\/12\/2026"/);
  assert.match(csv, /"Tiết kiệm"|"Giảm \d/);
  await page.click('#dealPng');
  const dialog = page.locator('#dealImageDialog');
  assert(await dialog.isVisible());
  assert(await dialog.locator('[value="featured"]').isChecked());
  assert.equal(await page.locator('#dealImages canvas').getAttribute('width'), '1080');
  assert(await page.locator('#dealImageZip').isHidden());
  const png = page.waitForEvent('download');
  await page.click('#dealImageDownload');
  await (await png).saveAs(path.join(out, 'zalo.png'));
  await dialog.locator('[value="all"]').check();
  if (top.length > 3) {
   await page.click('#dealImageNext');
   assert.match(await page.locator('#dealImagePage').textContent(), /^2 \/ /);
   const zip = page.waitForEvent('download');
   await page.click('#dealImageZip');
   await (await zip).saveAs(path.join(out, 'bo-anh-zalo.zip'));
  }
  await dialog.locator('#dealImageType [value="media"]').check();
  await dialog.locator('#dealImageMode [value="featured"]').check();
  assert.equal(await page.locator('#dealImages canvas').getAttribute('height'), '1350');
  const mediaZip = page.waitForEvent('download');
  await page.click('#dealImageZip');
  await (await mediaZip).saveAs(path.join(out, 'bo-anh-truyen-thong.zip'));
  await page.click('#dealImageClose');
  await page.selectOption('#dealBaseline','previous');await page.waitForFunction(()=>document.querySelector('#dealSourceNote').textContent.includes('Chưa có phiên cùng ngành'));assert.equal(await page.evaluate(()=>DealWorkspace.getRows().length),0);
  await page.selectOption('#dealDiscount','');await page.selectOption('#dealBaseline','listing');await page.waitForFunction(()=>DealWorkspace.getRows().length>0);
  await page.fill('#dealSearch', '0131491005003');
  await page.click('#dealPng');
  await page.evaluate(() => {
    const original = CanvasRenderingContext2D.prototype.fillText;
    window.posterText = [];
    CanvasRenderingContext2D.prototype.fillText = function (value, ...args) {
      window.posterText.push(String(value));
      return original.call(this, value, ...args);
    };
  });
  await dialog.locator('#dealImageType [value="media"]').check();
  assert.equal(await page.locator('#dealImages canvas').getAttribute('width'), '1080');
  assert.equal(await page.locator('#dealImages canvas').getAttribute('height'), '1350');
  const posterText = await page.evaluate(() => window.posterText.join('\n'));
  assert.match(posterText, /8\.590\.000 ₫/);
  assert.match(posterText, /Áp dụng 07\/12\/2026/);
  assert.match(posterText, /Đã gồm 200\.000 ₫ giảm tiền trực tiếp/);
  assert.doesNotMatch(posterText, /0131491005003|Tồn bán|Cập nhật phiên|TRIỂN KHAI NỘI BỘ/);
  const mediaPng = page.waitForEvent('download');
  await page.click('#dealImageDownload');
  await (await mediaPng).saveAs(path.join(out, 'truyen-thong.png'));
  const colorImage = await page.evaluate(() => {
   const canvas = document.createElement('canvas');
   canvas.width = canvas.height = 10;
   const ctx = canvas.getContext('2d');
   ctx.fillStyle = '#fa157a'; ctx.fillRect(0, 0, 10, 10);
   return canvas.toDataURL('image/png').split(',')[1];
  });
  await page.locator('#dealMediaSettings summary').click();
  await page.locator('#dealMediaPhoto').setInputFiles({name:'san-pham.png',mimeType:'image/png',buffer:Buffer.from(colorImage,'base64')});
  await page.waitForFunction(() => document.querySelector('#dealMediaPhotoStatus').textContent === 'san-pham.png');
  assert.deepEqual(await page.evaluate(() => [...document.querySelector('#dealImages canvas').getContext('2d').getImageData(540, 540, 1, 1).data]), [250, 21, 122, 255]);
  await page.click('#dealMediaClearPhoto');
  await page.click('#dealImageClose');
  await page.click('#dealReset');
  await page.evaluate(()=>scrollTo(0,0));await page.screenshot({path:path.join(out,'desktop.png')});
  await page.click('#settBtn');
  await page.selectOption('#themeSel','retail-blue');
  assert.equal(await page.locator('#app').getAttribute('data-t'), 'retail-blue');
  assert.equal(await page.evaluate(() => localStorage.getItem('bgp_t')), 'retail-blue');
  await page.click('#settBtn');
  await page.mouse.move(400, 180);
  await page.screenshot({path:path.join(out,'blue.png'),animations:'disabled'});
  await page.setViewportSize({width:390,height:844});await page.evaluate(()=>scrollTo(0,0));await page.screenshot({path:path.join(out,'mobile.png'),animations:'disabled'});
  // Upload yesterday with a price 100,000 higher, preserving the original current source.
  const previousFile=await page.evaluate(()=>{const data=JSON.parse(JSON.stringify(rawM));for(const row of data){if(row[6]){row[4]='Ngày áp dụng:06/12/2026';row[20]=pp(row[20])+100000;}}const b=XLSX.utils.book_new();XLSX.utils.book_append_sheet(b,XLSX.utils.aoa_to_sheet(data),'Yesterday');return [...new Uint8Array(XLSX.write(b,{type:'array',bookType:'xlsx'}))];});
  await page.clock.setFixedTime(new Date('2026-12-05T15:11:00Z'));
  await page.locator('#fN').setInputFiles({name:'yesterday-test.xlsx',mimeType:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',buffer:Buffer.from(previousFile)});
  await page.waitForFunction(()=>PriceSessions.listForAnalysis().length===2);
  await page.selectOption('#dealBaseline','previous');await page.waitForFunction(()=>DealWorkspace.getRows().some(r=>r.ma==='0131491005003'&&r.saving===100000));
  assert.equal(await page.evaluate(()=>DealWorkspace.getRows().find(r=>r.ma==='0131491005003').baseline),8690000);
  await page.selectOption('#dealBaseline','listing');await page.waitForFunction(()=>DealWorkspace.getRows().some(r=>r.ma==='0131491005003'&&r.saving===400000));
  await page.click('#mtBtnCompare');
  await page.locator('.tcard[data-id="57"]').click();
  const laptopFile = await page.evaluate(() => {
   const row = [];
   row[0] = 'Laptop mẫu'; row[4] = 'Ngày áp dụng:07/12/2026'; row[6] = '0202088000001';
   row[18] = '16,990,000đ'; row[20] = '15,990,000đ';
   const book = XLSX.utils.book_new();
   XLSX.utils.book_append_sheet(book, XLSX.utils.aoa_to_sheet([row]), 'Laptop');
   return [...new Uint8Array(XLSX.write(book, {type: 'array', bookType: 'xlsx'}))];
  });
  await page.clock.setFixedTime(new Date('2026-12-05T20:05:00Z'));
  await page.locator('#fM').setInputFiles({name:'laptop-test.xlsx',mimeType:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',buffer:Buffer.from(laptopFile)});
  await page.waitForFunction(() => PriceSessions.listForAnalysis().length === 3);
  await page.click('#mtBtnDeals');
  await page.click('#dealChooseSession');
  await page.selectOption('#dealPickDay', '2026-12-06');
  assert.equal(await page.locator('#dealPickRows li').count(), 2);
  await page.screenshot({path:path.join(out,'chon-phien.png'),animations:'disabled'});
  await page.selectOption('#dealPickGroup', 'Laptop');
  assert.equal(await page.locator('#dealPickRows li').count(), 1);
  assert.match(await page.locator('#dealPickRows').textContent(), /laptop-test\.xlsx/);
  await page.selectOption('#dealPickDay', '2026-12-05');
  assert.match(await page.locator('#dealPickCount').textContent(), /Không có phiên/);
  await page.selectOption('#dealPickGroup', 'Điện Thoại');
  assert.match(await page.locator('#dealPickRows').textContent(), /Nhập 22:11, 05\/12\/2026 · Áp dụng 06\/12\/2026/);
  await page.locator('#dealPickRows button').click();
  await page.waitForFunction(() => document.querySelector('#dealPriceDay').textContent === '06/12/2026');
  assert.match(await page.locator('#dealActiveFile').textContent(), /yesterday-test\.xlsx/);
  await page.click('#mtBtnSessions');
  await page.selectOption('#psImportDay', '2026-12-06');
  await page.selectOption('#psCategory', 'Laptop');
  assert.equal(await page.locator('#psRows [data-ps="deal"]').count(), 1);
  await page.locator('#psRows [data-ps="deal"]').click();
  await page.waitForFunction(() => DealWorkspace.getRows().some(row => row.ma === '0202088000001'));
  assert.match(await page.locator('#dealActiveFile').textContent(), /Laptop · laptop-test\.xlsx/);
  // A fresh context gets the persisted session through the existing sync API.
  await page.waitForFunction(()=>PriceSessions.listForAnalysis().length===3&&PriceSessions.listForAnalysis().every(s=>s.synced));
  const context2=await browser.newContext();await setup(context2);const page2=await context2.newPage();page2.on('pageerror',e=>errors.push(e.message));
  await page2.goto(process.env.GIASP_URL||'http://127.0.0.1:3000/',{waitUntil:'domcontentloaded'});
  await page2.waitForFunction(()=>window.PriceSessions&&PriceSessions.listForAnalysis().length===3);
  await page2.click('#mtBtnDeals');
  await page2.click('#dealChooseSession');
  await page2.selectOption('#dealPickDay', '2026-12-06');
  await page2.selectOption('#dealPickGroup', 'Điện Thoại');
  await page2.locator('#dealPickRows [data-session-id="' + currentID + '"]').click();
  await page2.waitForFunction(() => DealWorkspace.getRows().some(row => row.ma === '0131491005003'));
  assert.equal(await page2.evaluate(()=>DealWorkspace.getRows().find(r=>r.ma==='0131491005003').finalPrice),8590000);
  assert.deepEqual(errors,[]);console.log(JSON.stringify({products:expected,oppo:example.finalPrice,top:top.length,mockedSyncWrites:writes,freshBrowserSync:true,artifacts:out,errors}));
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exit(1)});
