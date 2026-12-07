const {test}=require('node:test');const assert=require('node:assert/strict');const C=require('../assets/deal-core.js');
const p={ma:'0131491005003',name:'OPPO A6x',gg:8990000,gi:8790000,noGg:false,km:'Tặng PMH 250,000đ hoặc Giảm 200,000đ'};
test('confirmed OPPO example: cash alternative is deducted once',()=>{const r=C.analyze({[p.ma]:p})[0];assert.equal(r.filePrice,8790000);assert.equal(r.finalPrice,8590000);assert.equal(r.saving,400000);assert.equal(r.deduction,200000);assert.equal(r.ma,'0131491005003');});
test('reverse cash/gift alternative uses cash amount even when gift is smaller',()=>assert.equal(C.cashDiscount('Giảm 500.000đ hoặc tặng PMH 300.000đ').amount,500000));
test('never subtract gift, service percentage or conditional offers',()=>{for(const km of ['Tặng PMH 2.000.000đ','Giảm 500,000đ cho HS-SV','Thu cũ: trợ giá đến 2 triệu','Giảm 500.000đ khi trả chậm 0%','Giảm 20% BẢO HÀNH','Giảm 200.000đ khi thanh toán ngân hàng','Giảm 200.000đ cho khách hàng thành viên','Giảm 200.000đ (Không áp dụng trả chậm 0%)'])assert.equal(C.cashDiscount(km).amount,0,km);});
test('ambiguous separate offers require review instead of addition',()=>{const r=C.cashDiscount('Giảm ngay 100.000đ\nGiảm thêm 200.000đ');assert.equal(r.amount,0);assert.equal(r.review.length,2);});
test('unit conversion supports decimal millions and grouped dong',()=>{assert.equal(C.cashDiscount('Giảm 1,5 triệu').amount,1500000);assert.equal(C.cashDiscount('Giảm 100.000đ').amount,100000);});
test('reject unparseable and impossible discounts',()=>{assert.equal(C.cashDiscount('Giảm 1.5đ').amount,0);assert.equal(C.priceInfo({...p,km:'Giảm 9.000.000đ'}).finalPrice,8790000);});
test('missing S is unknown, still deduct known cash from U',()=>{const r=C.analyze({x:{...p,gg:8790000,gi:null,noGg:true}})[0];assert.equal(r.baseline,null);assert.equal(r.saving,null);assert.equal(r.percent,null);assert.equal(r.finalPrice,8590000);});
test('compare cash prices consistently on both days',()=>{const r=C.analyze({x:p},{[p.ma]:{...p,gi:8990000}},{baseline:'previous'})[0];assert.equal(r.baseline,8790000);assert.equal(r.saving,200000);});
test('missing prior SKU does not become zero or listing price',()=>assert.equal(C.analyze({x:p},{},{baseline:'previous'})[0].saving,null));
test('previous calendar day handles month/year and leap day',()=>{assert.equal(C.previousDay('2026-01-01'),'2025-12-31');assert.equal(C.previousDay('2024-03-01'),'2024-02-29');});
test('effective date uses application date, rejecting mixed dates',()=>{assert.equal(C.effectiveDay([[null,null,null,null,'Ngày áp dụng:07/12/2026']]),'2026-12-07');assert.equal(C.effectiveDay([[0,0,0,0,'Ngày áp dụng:07/12/2026'],[0,0,0,0,'Ngày áp dụng:08/12/2026']]),null);});
test('previous means exactly yesterday same category latest upload',()=>{const all=[{id:'a',category:'Phone',effectiveDate:'2026-12-05',createdAt:1},{id:'b',category:'Phone',effectiveDate:'2026-12-06',createdAt:2},{id:'c',category:'Phone',effectiveDate:'2026-12-06',createdAt:3},{id:'d',category:'TV',effectiveDate:'2026-12-06',createdAt:4}];assert.equal(C.previousSession(all,{id:'e',category:'Phone'},'2026-12-07').id,'c');assert.equal(C.previousSession(all,{id:'e',category:'Phone'},'2026-12-09'),null);});
const rs=Array.from({length:11},(_,i)=>({ma:String(i),name:'Điện thoại '+i,category:'Phone',brand:'Brand',model:'m'+i,saving:(i+1)*100,percent:(11-i)/100,stock:1,variants:1}));
test('top 20% rounds up, uses positive discounts after filters, percent vs amount',()=>{assert.deepEqual(C.select(rs,{top:true,metric:'percent'}).rows.map(r=>r.ma),['0','1','2']);assert.deepEqual(C.select(rs,{top:true,metric:'saving',sort:'saving'}).rows.map(r=>r.ma),['10','9','8']);assert.equal(C.select(rs,{q:'Điện thoại 10',top:true}).rows.length,1);assert.equal(C.select([{...rs[0],saving:0},{...rs[1],saving:null}],{top:true}).rows.length,0);});
test('group known model and preserve unknown SKUs with correct stocks',()=>{const r=C.select([{...rs[0],model:'x',stock:2},{...rs[1],model:'x',stock:3},{...rs[2],model:''},{...rs[3],model:''}],{group:true});assert.equal(r.rows.length,3);assert.equal(r.rows.find(x=>x.model==='x').stock,5);assert.equal(r.rows.find(x=>x.model==='x').variants,2);assert.equal(r.missingModel,2);});
test('unknown values sort last in both directions and search is accent-insensitive',()=>{for(const dir of [1,-1])assert.equal(C.select([{...rs[0],saving:null},rs[1]],{sort:'saving',dir}).rows[1].saving,null);assert.equal(C.select(rs,{q:'dien thoai'}).rows.length,11);});
test('duplicate A7 SKU with conflicting price is reported; identical duplicates are safe',()=>{const row=[];row[0]='Phone';row[6]='0131491005003';row[18]='8,990,000đ';row[20]='8,790,000đ';assert.deepEqual(C.validateA7([row,row]),{duplicates:1,conflicts:[]});const other=[...row];other[20]='8,590,000đ';assert.deepEqual(C.validateA7([row,other]).conflicts,['0131491005003']);});

test('price sessions use Vietnam time across midnight, even without a date in the file', () => {
  const uploaded = Date.parse('2026-12-05T17:05:00Z');
  assert.deepEqual(C.vietnamTime(uploaded), {day: '2026-12-06', label: '00:05, 06/12/2026'});
  assert.equal(C.vietnamTime(undefined), null);
  const previous = {id: 'older', category: 'Phone', createdAt: uploaded};
  assert.equal(C.previousSession([previous], {id: 'current', category: 'Phone'}, '2026-12-07'), previous);
});

test('brand and price narrow the eligible set before ranking by percent or money', () => {
  const entry = (ma, brand, finalPrice, saving, percent) => ({ma, brand, finalPrice, saving, percent});
  const rows = [
    entry('percent', 'SAMSUNG', 5e6, 4e6, 4 / 9),
    entry('money', 'Samsung', 9e6, 5e6, 5 / 14),
    entry('unchanged', 'Samsung', 7e6, 0, 0),
    entry('ceiling', 'Samsung', 10e6, 9e6, 9 / 19),
    entry('other', 'Apple', 6e6, 9e6, 9 / 15),
    entry('unknown', 'Samsung', null, null, null),
  ];
  const filters = {brand: ' samsung ', priceRange: {min: 5e6, max: 10e6}};
  assert.equal(C.select(rows, filters).rows.length, 3);
  assert.deepEqual(C.select(rows, {...filters, discountedOnly: true}).rows.map(row => row.ma), ['percent', 'money']);
  assert.deepEqual(C.select(rows, {...filters, top: true}).rows.map(row => row.ma), ['percent']);
  assert.deepEqual(C.select(rows, {...filters, top: true, metric: 'saving'}).rows.map(row => row.ma), ['money']);
});

test('saved sessions filter by Vietnam import day independently of the price date', () => {
  const sessions = [
    {id: 'a', category: 'Điện Thoại', fileName: 'Bảng A7.xls', effectiveDate: '2026-12-07', createdAt: Date.parse('2026-12-05T17:05:00Z')},
    {id: 'b', category: 'Laptop', fileName: 'Bảng A7.xls', effectiveDate: '2026-12-07', createdAt: Date.parse('2026-12-05T18:05:00Z')},
    {id: 'c', category: 'Điện Thoại', fileName: 'Bảng A7.xls', effectiveDate: '2026-12-06', createdAt: Date.parse('2026-12-05T16:55:00Z')},
  ];
  assert.deepEqual(C.importDays(sessions), ['2026-12-06', '2026-12-05']);
  assert.deepEqual(C.filterSessions(sessions, {day: '2026-12-06'}).map(row => row.id), ['b', 'a']);
  assert.deepEqual(C.filterSessions(sessions, {day: '2026-12-06', category: 'dien thoai', q: 'bang a7'}).map(row => row.id), ['a']);
  assert.deepEqual(C.filterSessions(sessions, {day: '2026-12-07'}), []);
});

test('public poster uses the listed reference and only confirmed direct reductions', () => {
  const [phone] = C.analyze({[p.ma]: p});
  assert.deepEqual(C.mediaOffer(phone), {price: 8590000, listing: 8990000, saving: 400000, directDiscount: 200000, usesFilePrice: false});
  assert.deepEqual(C.mediaOffer({...phone, review: ['Ưu đãi tùy điều kiện']}),
    {price: 8790000, listing: 8990000, saving: 200000, directDiscount: 0, usesFilePrice: true});
  assert.equal(C.mediaOffer({...phone, listing: null, baseline: 9990000, saving: 1400000}).saving, null);
  assert.equal(C.mediaOffer({...phone, filePrice: null}), null);
});
