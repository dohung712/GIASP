(function(){
'use strict';
const $=id=>document.getElementById(id), C=window.DealCore;
const exporter = window.DealExport, poster = window.DealPoster;
const E=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const fmt=n=>n==null?'—':Number(n).toLocaleString('vi-VN'),money=n=>n==null?'Chưa có':fmt(n)+'đ';
const columns=[['ma','Mã SP'],['model','Model'],['name','Sản phẩm'],['category','Ngành hàng'],['brand','Hãng'],['baseline','Giá so sánh'],['filePrice','Giá file'],['deduction','Giảm thêm'],['finalPrice','Thực trả'],['saving','Tiền giảm'],['percent','% giảm'],['stock','Tồn bán'],['variants','Số màu/mã'],['deductionText','Khoản đã trừ'],['km','Khuyến mãi'],['reviewText','Cần kiểm tra']];
const primaryFields = ['name', 'baseline', 'filePrice', 'deduction', 'finalPrice', 'percent', 'saving', 'stock'];
const tableColumns = [
  ...primaryFields.map(field => columns.find(([key]) => key === field)),
  ...columns.filter(([key]) => !primaryFields.includes(key))
];
const priceRanges = [
  {id: 'under3', min: 0, max: 3000000, label: 'Dưới 3 triệu'},
  {id: '3to5', min: 3000000, max: 5000000, label: '3 đến dưới 5 triệu'},
  {id: '5to10', min: 5000000, max: 10000000, label: '5 đến dưới 10 triệu'},
  {id: '10to15', min: 10000000, max: 15000000, label: '10 đến dưới 15 triệu'},
  {id: '15to25', min: 15000000, max: 25000000, label: '15 đến dưới 25 triệu'},
  {id: '25plus', min: 25000000, max: null, label: 'Từ 25 triệu'},
];
const topMetrics = {topPercent: 'percent', topSaving: 'saving'};
let rows=[],result={rows:[],eligible:0,topCount:0},meta=null,prior=null,sort='percent',dir=-1,page=0,token=0,sessions=[],sourceNote='',exportMeta=null;
let exportingExcel = false, imagePreview, pickerPage = 0;
const css=document.createElement('link');css.rel='stylesheet';css.href='assets/deal-workspace.css?v=session-date-1';document.head.append(css);
const tab=document.createElement('section');tab.id='tabDeals';tab.className='hid';
tab.innerHTML=`<div class="deal-hero"><div><h1>Deal tốt hôm nay</h1></div><button class="btn btn-ac" id="dealUpload">＋ Tải giá điện thoại A7</button><input hidden type="file" accept=".xls,.xlsx" id="dealQuickFile"></div>
<details class="card source-drawer"><summary>Nguồn dữ liệu <small id="dealSourceSummary"></small></summary>
<div class="source-tools"><div><b>Bảng mã model</b><p id="dealMasterNote"></p><button id="dealMasterButton" class="btn btn-ghost">Chọn bảng mã Excel</button><input hidden type="file" accept=".xlsx,.xls" id="dealMasterFile"></div>
<div><b>Tồn kho theo siêu thị</b><p id="dealInventoryNote"></p><button id="dealStockButton" class="btn btn-ghost">Quản lý tồn kho</button></div></div></details>
<div class="card"><div class="card-head"><b>So sánh và xếp hạng</b><button class="btn btn-ghost btn-sm" id="dealRefresh" style="margin-left:auto">↻ Nạp lại kho phiên</button></div><div class="card-body deal-inputs">
<label>Phiên giá<select id="dealSource" class="uinp"></select></label><label>Ngày áp dụng<input type="date" id="dealDay" class="uinp"></label>
<label>So sánh với<select id="dealBaseline" class="uinp"><option value="listing">Giá niêm yết</option><option value="previous">Giá thực trả hôm trước</option></select></label>
<label>Xếp hạng theo<select id="dealMetric" class="uinp"><option value="percent">Phần trăm giảm</option><option value="saving">Số tiền giảm</option></select></label>
<label class="deal-check"><input id="dealCash" type="checkbox" checked> Trừ thêm khoản giảm tiền ở khuyến mãi</label>
<details class="deal-wide deal-help"><summary>Cách tính giá thực trả</summary><p>Với mẫu A7: giá file lấy từ U, giá niêm yết lấy từ S. Chỉ trừ một lựa chọn giảm tiền đọc được rõ ràng; PMH, thu cũ, HS–SV, trả góp và ưu đãi có điều kiện không tự cộng vào giá. Giá S trống được giữ là “chưa có”.</p></details>
<div id="dealSourceNote" class="deal-wide deal-notice" role="status">Chọn một phiên đã upload trong kho để bắt đầu.</div>
</div></div>
<div class="deal-kpis" id="dealKpis"><div><span>Trong phạm vi lọc</span><b>—</b></div><div><span>Có giảm giá</span><b>—</b></div><div><span>Top 20%</span><b>—</b></div><div><span>Mức giảm cao nhất</span><b>—</b></div></div>
<div class="card"><div class="card-head deal-list-head">
  <div class="deal-list-source">
    <div class="deal-source-title"><b>Danh sách triển khai</b><button class="btn btn-ghost btn-sm" id="dealChooseSession" aria-haspopup="dialog">Chọn phiên giá</button></div>
    <span class="deal-muted" id="dealActiveFile">Chưa chọn phiên giá</span>
  </div>
  <div class="deal-price-times" id="dealPriceTimes" hidden>
    <div><span id="dealPriceDayLabel">Giá áp dụng</span><time id="dealPriceDay"></time></div>
    <div><span>Cập nhật phiên (giờ VN)</span><time id="dealSessionTime"></time></div>
  </div>
</div><div class="card-body">
<div class="deal-quick">
  <input id="dealSearch" class="uinp" placeholder="Tìm tên, mã SP, model…" aria-label="Tìm sản phẩm">
  <div class="deal-primary-filters">
    <label>Hãng<select id="dealBrand" class="uinp"><option value="">Tất cả hãng</option></select></label>
    <label><span id="dealPriceLabel">Giá thực trả</span><select id="dealPriceRange" class="uinp">
      <option value="">Tất cả khoảng giá</option>${priceRanges.map(range => `<option value="${range.id}">${range.label}</option>`).join('')}
    </select></label>
    <label>Mức giảm<select id="dealDiscount" class="uinp">
      <option value="">Tất cả sản phẩm</option><option value="discounted">Chỉ sản phẩm giảm</option>
      <option value="topPercent">Top 20% · % giảm</option><option value="topSaving">Top 20% · tiền giảm</option>
    </select></label>
  </div>
  <div class="deal-filter-tools">
    <details class="deal-options"><summary>Bộ lọc khác</summary>
      <div class="deal-filters">
        <select id="dealCategory" class="uinp" aria-label="Ngành hàng"><option value="">Tất cả ngành hàng</option></select>
        <label><input type="checkbox" id="dealStock"> Chỉ còn hàng</label>
        <label><input type="checkbox" id="dealGroup"> Gộp theo mã model</label>
      </div>
    </details>
    <div class="deal-filter-result"><output id="dealFilterCount" aria-live="polite"></output><button class="btn btn-ghost btn-sm" id="dealReset" hidden>Xóa bộ lọc</button></div>
  </div>
</div>
<div class="deal-actions"><button class="btn btn-gn" id="dealExcel">↓ Excel triển khai</button><button class="btn btn-ghost" id="dealPng">Ảnh Zalo</button><button class="btn btn-ghost" id="dealCsv">↓ CSV thiết kế</button><button class="btn btn-ghost" id="dealText">Sao chép nội dung</button></div>
<p class="deal-muted" id="dealScope">Excel và CSV lấy toàn bộ kết quả sau lọc, theo thứ tự bảng.</p><p class="deal-muted" id="dealRules"></p><label class="deal-more"><input type="checkbox" id="dealAllColumns"> Hiện đầy đủ cột và điều kiện khuyến mãi</label><div class="tbl-wrap"><table data-smart-ignore="1" id="dealTable"><thead id="dealHead"></thead><tbody id="dealBody"><tr><td>Tải file giá để phân tích.</td></tr></tbody></table></div><div class="deal-pagination"><span id="dealCount"></span><button class="btn btn-ghost btn-sm" id="dealPrev">← Trước</button><span id="dealPage"></span><button class="btn btn-ghost btn-sm" id="dealNext">Sau →</button></div>
</div></div>
<dialog id="dealSessionPicker" aria-labelledby="dealPickerTitle">
  <div class="deal-picker-head"><h2 id="dealPickerTitle">Chọn phiên giá</h2><button class="btn btn-ghost" id="dealPickerClose">Đóng</button></div>
  <div class="deal-picker-filters">
    <label>Ngày nhập (giờ VN)<select class="uinp" id="dealPickDay"></select></label>
    <label>Nhóm hàng<select class="uinp" id="dealPickGroup"></select></label>
    <label>Tìm file<input class="uinp" id="dealPickSearch" type="search" placeholder="Tên file hoặc nhãn phiên"></label>
  </div>
  <p class="deal-muted" id="dealPickCount" role="status"></p>
  <ul id="dealPickRows" class="deal-picker-rows"></ul>
  <div id="dealPickPager" class="deal-picker-pager" hidden>
    <button class="btn btn-ghost btn-sm" id="dealPickPrev">← Trước</button><output id="dealPickPage"></output><button class="btn btn-ghost btn-sm" id="dealPickNext">Sau →</button>
  </div>
</dialog>
<dialog id="dealImageDialog" aria-labelledby="dealImageTitle">
  <div class="deal-dialog-head"><h2 id="dealImageTitle">Ảnh gửi Zalo</h2><button class="btn btn-ghost" id="dealImageClose">Đóng</button></div>
  <div class="deal-image-layout">
    <div class="deal-image-options">
      <fieldset id="dealImageMode">
        <legend>Phạm vi ảnh</legend>
        <label><input name="dealImageScope" type="radio" value="featured"> Gợi ý deal nổi bật</label>
        <label><input name="dealImageScope" type="radio" value="all"> Toàn bộ kết quả lọc</label>
      </fieldset>
      <p id="dealImageHint" class="deal-muted" role="status"></p>
      <div class="deal-image-pager" id="dealImagePager">
        <button class="btn btn-ghost" id="dealImagePrev" aria-label="Ảnh trước">←</button>
        <output id="dealImagePage"></output>
        <button class="btn btn-ghost" id="dealImageNext" aria-label="Ảnh sau">→</button>
      </div>
      <div class="deal-image-downloads">
        <button class="btn btn-ac" id="dealImageDownload">↓ Tải ảnh PNG</button>
        <button class="btn btn-ghost" id="dealImageZip">↓ Tải cả bộ ZIP</button>
      </div>
    </div>
    <div class="deal-image-stage" id="dealImages"><canvas role="img" aria-label="Ảnh triển khai theo phiên giá đã chọn"></canvas></div>
  </div>
</dialog>`;
$('tabCatalog').after(tab);
const resultsCard = $('dealTable').closest('.card');
const analysis = document.createElement('div');
analysis.className = 'deal-analysis';
resultsCard.before(analysis);
analysis.append(resultsCard);
const insights = document.createElement('aside');
insights.className = 'card deal-insights';
insights.innerHTML = '<h2>Mức giảm theo hãng</h2><p class="deal-muted">Trung bình trên các sản phẩm đang hiển thị có giảm giá.</p><div id="dealBrands"></div>';
analysis.append(insights);
// Keep the daily price list within reach, even on a narrow screen.
const setupCard = $('dealSource').closest('.card');
const setup = document.createElement('details');
setup.className = 'card deal-options';
setup.innerHTML = '<summary>Phiên giá, so sánh và xếp hạng</summary>';
setupCard.before(setup);
setup.append(setupCard);
tab.querySelector('.deal-hero').after(analysis);
const tableWrap = $('dealTable').closest('.tbl-wrap');
const resultBody = tableWrap.parentElement;
tableWrap.before(resultBody.querySelector('.deal-actions'));
resultBody.append($('dealScope'), $('dealRules'));
tableWrap.after(resultBody.querySelector('.deal-more'));
function renderBrandSummary(products) {
  const totals = new Map();
  for (const product of products) {
    const brand = product.brand || 'Khác';
    const summary = totals.get(brand) || {sum: 0, count: 0};
    summary.sum += product.percent;
    summary.count++;
    totals.set(brand, summary);
  }
  const ranked = [...totals].map(([brand, values]) => ({
    brand, average: values.sum / values.count
  })).sort((a, b) => b.average - a.average).slice(0, 6);
  $('dealBrands').innerHTML = ranked.map(({brand, average}) =>
    '<div class="brand-line"><span>' + E(brand) + '</span><b>' +
    (average * 100).toLocaleString('vi-VN', {maximumFractionDigits: 1}) +
    '%</b><progress max="1" value="' + average / ranked[0].average +
    '" aria-label="' + E(brand) + '"></progress></div>'
  ).join('') || '<p class="deal-muted">Chưa có sản phẩm giảm giá trong bộ lọc.</p>';
}
const nav=document.createElement('button');nav.id='mtBtnDeals';nav.className='mtab';nav.innerHTML='✦ Deal & Top 20%';nav.onclick=()=>window.switchMainTab('deals');document.querySelector('.maintabs').prepend(nav);
const oldSwitch = window.switchMainTab;
function showTab(name) {
 oldSwitch(name);
 tab.classList.toggle('hid', name !== 'deals');
 nav.classList.toggle('on', name === 'deals');
}
window.switchMainTab = function (name) {
 showTab(name);
 if (name !== 'deals') return;
 refreshSources();
 if (meta) render();
 else if ($('dealSource').value) load(true);
};
function notice(s,bad=false){$('dealSourceNote').textContent=s;$('dealSourceNote').classList.toggle('deal-error',bad);}
function refreshSources(){
 const keep=$('dealSource').value;sessions=PriceSessions.listForAnalysis();
 const options = sessions.map(session => {
   const effective = typeof session.effectiveDate === 'string' ? 'Áp dụng ' + exporter.date(session.effectiveDate) : '';
   const created = C.vietnamTime(session.createdAt);
   const label = [effective, created && 'Lưu ' + created.label, session.category, session.fileName].filter(Boolean).join(' · ');
   return `<option value="${E(session.id)}">${E(label)}</option>`;
 });
 $('dealSource').innerHTML = '<option value="">— Chọn phiên giá đã lưu —</option>' + options.join('');
 $('dealSource').value=keep;if(!$('dealSource').value&&sessions.length)$('dealSource').value=sessions[0].id;
 if ($('dealSessionPicker').open) renderPicker();
}
async function openSession(id) {
 refreshSources();
 if (!sessions.some(session => session.id === id)) {
  toast('Phiên giá này chưa có trong kho.', false);
  return;
 }
 $('dealSource').value = id;
 if ($('dealSessionPicker').open) $('dealSessionPicker').close();
 if (tab.classList.contains('hid')) showTab('deals');
 await load(true);
}
function renderPicker() {
 const dayControl = $('dealPickDay');
 const selectedDay = dayControl.value;
 const days = C.importDays(sessions);
 dayControl.replaceChildren(new Option('Tất cả ngày nhập', ''), ...days.map(day => new Option(exporter.date(day), day)));
 dayControl.value = days.includes(selectedDay) ? selectedDay : '';
 fillFilter('dealPickGroup', sessions.map(session => session.category), 'Tất cả nhóm hàng', group => C.norm(group).trim());
 const matches = C.filterSessions(sessions, {day: dayControl.value, category: $('dealPickGroup').value, q: $('dealPickSearch').value});
 const size = 10;
 const pages = Math.max(1, Math.ceil(matches.length / size));
 pickerPage = Math.min(pickerPage, pages - 1);
 $('dealPickCount').textContent = matches.length ? fmt(matches.length) + ' phiên' :
  sessions.length ? 'Không có phiên phù hợp. Thử chọn ngày hoặc nhóm hàng khác.' : 'Chưa có phiên giá trong kho.';
 $('dealPickRows').innerHTML = matches.slice(pickerPage * size, (pickerPage + 1) * size).map(session => {
  const active = meta?.id === session.id && exportMeta;
  const imported = C.vietnamTime(session.createdAt)?.label || 'Chưa rõ';
  const effective = typeof session.effectiveDate === 'string' ? ' · Áp dụng ' + exporter.date(session.effectiveDate) : '';
  const rowInfo = [session.category, Number.isFinite(session.count) && fmt(session.count) + ' mã',
   session.label && session.label !== session.fileName ? session.label : ''].filter(Boolean).join(' · ');
  return `<li${active ? ' class="deal-picker-active"' : ''}>
   <div><b>${E(session.fileName)}</b><small>${E(rowInfo)}</small><small>Nhập ${E(imported + effective)}</small></div>
   <button type="button" class="btn ${active ? 'btn-ghost' : 'btn-ac'} btn-sm" data-session-id="${E(session.id)}"${active ? ' disabled' : ''}>${active ? 'Đang xem' : 'Mở bảng'}</button>
  </li>`;
 }).join('');
 $('dealPickPager').hidden = pages === 1;
 $('dealPickPrev').disabled = pickerPage === 0;
 $('dealPickNext').disabled = pickerPage >= pages - 1;
 $('dealPickPage').textContent = (pickerPage + 1) + ' / ' + pages;
}
async function load(resetDay=false){
 const id=$('dealSource').value,t=++token;
 rows=[];meta=null;exportMeta=null;prior=null;render();
 if(!id){notice('Chưa có phiên giá. Bấm Tải file giá, chọn ngành hàng và upload vào ô N hoặc M.');return;}
 notice('Đang đọc phiên giá…');
 try{
  const s=await PriceSessions.readForAnalysis(id);if(t!==token)return;
  meta=s.meta;
  const check=s.config.tplFmt==='dt58'&&!s.config.manual?C.validateA7(s.data):{duplicates:0,conflicts:[]};
  if(check.conflicts.length)throw Error('File có mã trùng nhưng giá/khuyến mãi khác nhau: '+check.conflicts.join(', ')+'. Cần sửa file trước khi xếp hạng.');
  const created = C.vietnamTime(meta.createdAt);
  const defaultDay = meta.effectiveDate || created?.day || '';
  if (resetDay || !$('dealDay').value) $('dealDay').value = defaultDay;
  const day=$('dealDay').value,baseline=$('dealBaseline').value,cash=$('dealCash').checked;
  if (!day) throw Error('Chọn ngày áp dụng để phân tích phiên giá.');
  const daySource = day !== defaultDay ? 'selected' : meta.effectiveDate ? 'file' : 'session';
  let prev={};prior=null;
  if(baseline==='previous'){
   const list=await Promise.all(sessions.filter(x=>x.category===meta.category).map(async x=>{
    if(x.effectiveDate)return x;
    const r=await PriceSessions.readForAnalysis(x.id);return {...x,effectiveDate:r.meta.effectiveDate};
   }));if(t!==token)return;
   prior=C.previousSession(list,meta,day);
   if(prior){const before=await PriceSessions.readForAnalysis(prior.id);if(before.config.tplFmt==='dt58'&&!before.config.manual&&C.validateA7(before.data).conflicts.length)throw Error('Phiên hôm trước có mã trùng với giá khác nhau; cần kiểm tra nguồn.');prev=before.records;if(t!==token)return;}
  }
  rows=C.analyze(s.records,prev,{baseline,cash,category:meta.category});
  const catalog=typeof catalogLoad==='function'?catalogLoad():{};
  for(const r of rows){const ref=window.stockDealReference?.(r.ma);const code=DealCatalog.current().products[r.ma];r.model=code?.model||ref?.model||'';r.category=code?.category||ref?.category||catalog[r.ma]?.group||meta.category;r.brand=code?.brand||r.brand;r.reviewText=r.review.join(' • ');}
  window.stockDecorate?.(rows);
  fillFilter('dealCategory', rows.map(r => r.category), 'Tất cả ngành hàng');
  fillFilter('dealBrand', rows.map(r => r.brand), 'Tất cả hãng', brand => C.norm(brand).trim());
  const missing=rows.filter(r=>r.baseline===null).length,review=rows.filter(r=>r.review.length).length;
  sourceNote=`${meta.fileName}. ${exporter.priceDayLabel({daySource})} ${exporter.date(day)}. `+
   (meta.effectiveDate && daySource === 'selected' ? 'Ngày áp dụng ghi trong file ' + exporter.date(meta.effectiveDate) + '. ' : '')+
   (baseline==='previous'?(prior?`So với ${prior.fileName} · ${C.previousDay(day)}.`:`Chưa có phiên cùng ngành ngày ${C.previousDay(day)}; không lấy ngày khác thay thế.`):'So với giá niêm yết theo mẫu đã chọn; giữ trống nếu không có.')+
   ` ${check.duplicates} dòng trùng được gộp. ${missing} mã thiếu giá so sánh. ${review} mã có ưu đãi cần kiểm tra, chưa tự trừ các khoản đó.`;
  exportMeta={day,daySource,sessionTime:created?.label ?? null,createdAt:meta.createdAt,
   baseline,cash,source:meta.fileName,previous:prior?.fileName||'',note:sourceNote};
  notice(sourceNote,baseline==='previous'&&!prior);page=0;render();
 }catch(e){if(t!==token)return;rows=[];meta=null;exportMeta=null;render();notice('Không phân tích được: '+e.message,true);}
}
function fillFilter(id, values, placeholder, key = value => value) {
 const control = $(id);
 const current = key(control.value);
 const options = new Map();
 for (const value of values) {
  if (value && !options.has(key(value))) options.set(key(value), value);
 }
 control.replaceChildren(new Option(placeholder, ''), ...[...options.values()]
  .sort((a, b) => a.localeCompare(b, 'vi')).map(value => new Option(value, value)));
 control.value = options.get(current) || '';
}
function config() {
 const discount = $('dealDiscount').value;
 const topMetric = topMetrics[discount];
 return {
  q: $('dealSearch').value, category: $('dealCategory').value, brand: $('dealBrand').value,
  priceRange: priceRanges.find(range => range.id === $('dealPriceRange').value) || null,
  stock: $('dealStock').checked, group: $('dealGroup').checked, discountedOnly: discount === 'discounted',
  top: Boolean(topMetric), metric: topMetric || $('dealMetric').value, sort, dir,
 };
}
function render(){
 const file = $('dealActiveFile');
 file.textContent = exportMeta ? [meta.category, exportMeta.source].filter(Boolean).join(' · ') : 'Chưa chọn phiên giá';
 file.title = exportMeta ? file.textContent : '';
 $('dealPriceTimes').hidden = !exportMeta;
 if (exportMeta) {
   $('dealPriceDayLabel').textContent = exporter.priceDayLabel(exportMeta);
   $('dealPriceDay').dateTime = exportMeta.day;
   $('dealPriceDay').textContent = exporter.date(exportMeta.day);
   const sessionTime = $('dealSessionTime');
   sessionTime.textContent = exportMeta.sessionTime || 'Chưa rõ';
   if (exportMeta.sessionTime) sessionTime.dateTime = new Date(exportMeta.createdAt).toISOString();
   else sessionTime.removeAttribute('datetime');
 }
 const reference = DealCatalog.current();
 const matched = rows.filter(row => reference.products[row.ma]).length;
 $('dealMasterNote').textContent = reference.file ? reference.file + ' · lưu trên máy này' : 'Chọn file Code ĐT có cột Mã tham chiếu để gộp màu theo model.';
 $('dealInventoryNote').textContent = window.stockReportContext?.() || 'Chưa tải tồn kho';
 $('dealSourceSummary').textContent = reference.file ? matched + '/' + rows.length + ' mã khớp bảng model' : 'Chưa nhập bảng mã model';
 if(window.stockDecorate)window.stockDecorate(rows);
 const filters = config();
 result=C.select(rows,filters);const list=result.rows,discounts=list.filter(r=>r.saving>0);
 $('dealPriceLabel').textContent = $('dealCash').checked ? 'Giá thực trả' : 'Giá file';
 $('dealFilterCount').textContent = exportMeta ? fmt(list.length) + (filters.group ? ' dòng' : ' sản phẩm') : '';
 renderBrandSummary(discounts);
 page=Math.min(page,Math.max(0,Math.ceil(list.length/100)-1));
 $('dealKpis').innerHTML=[['Trong phạm vi lọc',fmt(list.length)],['Có giảm giá',fmt(result.eligible)],['Top 20%',fmt(result.topCount)],['Mức giảm cao nhất',discounts.length?(Math.max(...discounts.map(r=>r.percent))*100).toFixed(1)+'%':'—']].map(([label,v])=>`<div><span>${label}</span><b>${v}</b></div>`).join('');
 const visibleColumns = $('dealAllColumns').checked ? tableColumns : tableColumns.slice(0, primaryFields.length);
 $('dealHead').innerHTML='<tr>'+visibleColumns.map(([k,l])=>`<th tabindex="0" data-deal-sort="${k}" aria-sort="${k===sort?(dir===1?'ascending':'descending'):'none'}">${l}${k===sort?(dir===1?' ↑':' ↓'):''}</th>`).join('')+'</tr>';
 $('dealBody').innerHTML=list.slice(page*100,page*100+100).map(r=>'<tr>'+visibleColumns.map(([k])=>{
  let val=r[k];if(['baseline','filePrice','deduction','finalPrice','saving'].includes(k))val=money(val);else if(k==='percent')val=val===null?'—':(val*100).toFixed(2)+'%';else if(k==='stock')val=val===null?'Chưa rõ':fmt(val);
  const movement = k === 'saving' || k === 'percent';
  const color = movement && r.saving < 0 ? 'deal-rise' : movement && r.saving > 0 ? 'deal-price' : '';
  return `<td data-field="${k}" class="${color}" title="${E(val??'')}">${E(val??'—')}${k==='name'?'<small>'+E(r.ma)+'</small>':''}</td>`;
 }).join('')+'</tr>').join('')||`<tr><td colspan="${visibleColumns.length}" class="deal-empty">${meta?'Không có sản phẩm phù hợp. Thử đổi bộ lọc hoặc cách so sánh.':'Chọn một phiên giá rồi bấm Nạp lại kho phiên để phân tích.'}</td></tr>`;
 $('dealRules').textContent='Top 20% = làm tròn lên 20% số '+($('dealGroup').checked?'model':'mã SP')+' có mức giảm dương sau bộ lọc. '+($('dealGroup').checked?`Mỗi model chọn mã giảm tốt nhất; tồn cộng các biến thể đã lọc. ${result.missingModel} mã chưa có model được giữ riêng, không đoán theo tên. `:'')+(window.stockReportContext?.()||'Chưa tải tồn kho')+'.';
 $('dealReset').hidden = !(filters.q || filters.category || filters.brand || filters.priceRange || filters.stock ||
   filters.group || filters.discountedOnly || filters.top);
 $('dealCount').textContent=`${list.length} kết quả · ${list.filter(r=>r.review.length).length} mã cần kiểm tra ưu đãi`;
 $('dealPage').textContent=`${list.length?page+1:0} / ${Math.ceil(list.length/100)}`;$('dealPrev').disabled=page===0;$('dealNext').disabled=(page+1)*100>=list.length;
 for (const id of ['dealExcel', 'dealCsv', 'dealPng', 'dealText']) {
   $(id).disabled = !list.length || !exportMeta || (id === 'dealExcel' && exportingExcel);
 }
 $('dealHead').querySelectorAll('[data-deal-sort]').forEach(n=>{const run=()=>{dir=sort===n.dataset.dealSort?-dir:1;sort=n.dataset.dealSort;page=0;render();};n.onclick=run;n.onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();run();}};});
}
function download(blob,name){const u=URL.createObjectURL(blob),a=document.createElement('a');a.href=u;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(u),5000);}
function exportData() {
  return {
    rows: result.rows,
    meta: exportMeta,
    config: config(),
    stockNote: window.stockReportContext?.() || 'Chưa tải tồn kho',
    catalogFile: DealCatalog.current().file,
    rules: $('dealRules').textContent,
    sortLabel: (columns.find(([key]) => key === sort)?.[1] || 'Mức giảm') + (dir === 1 ? ' tăng dần' : ' giảm dần'),
  };
}

async function exportWorkbook() {
  if (exportingExcel || !exportMeta || !result.rows.length) return;
  const data = exportData();
  const button = $('dealExcel');
  exportingExcel = true;
  button.disabled = true;
  button.textContent = 'Đang tạo Excel…';
  try {
    const file = await exporter.excel(data, columns);
    download(file, 'GIASP_Trien_khai_' + data.meta.day + '.xlsx');
  } catch (error) {
    toast('Không xuất được Excel. ' + error.message, false);
  } finally {
    exportingExcel = false;
    button.disabled = !exportMeta || !result.rows.length;
    button.textContent = '↓ Excel triển khai';
  }
}

function showPoster() {
  const {data, featured, page, suggestions, packing} = imagePreview;
  const items = featured ? suggestions : data.rows;
  const start = page * poster.pageSize;
  const pages = Math.ceil(items.length / poster.pageSize);
  $('dealImageHint').textContent = featured
    ? items.length + ' deal. Ưu tiên có tồn, rồi theo ' + exporter.metricName(data.config) + '.'
    : items.length + ' sản phẩm theo thứ tự bảng. Tối đa ' + poster.pageSize + ' sản phẩm mỗi ảnh.';
  $('dealImagePager').hidden = pages < 2;
  $('dealImagePage').textContent = (page + 1) + ' / ' + pages;
  $('dealImagePrev').disabled = page === 0 || packing;
  $('dealImageNext').disabled = page === pages - 1 || packing;
  $('dealImageMode').disabled = packing;
  $('dealImageDownload').disabled = packing;
  $('dealImageZip').hidden = pages < 2;
  $('dealImageZip').disabled = packing;
  poster.render($('dealImages').querySelector('canvas'), items.slice(start, start + poster.pageSize), data.meta,
    {featured, page: page + 1, pages, top: data.config.top});
}

async function openImages() {
  if (!exportMeta || !result.rows.length) return;
  const data = exportData();
  const suggestions = exporter.recommended(data.rows, data.config);
  imagePreview = {data, suggestions, featured: suggestions.length > 0, page: 0, packing: false};
  const mode = $('dealImageMode');
  const suggested = mode.querySelector('[value="featured"]');
  suggested.disabled = !suggestions.length;
  suggested.checked = suggestions.length > 0;
  mode.querySelector('[value="all"]').checked = !suggestions.length;
  $('dealImageZip').textContent = '↓ Tải cả bộ ZIP';
  showPoster();
  $('dealImageDialog').showModal();
  // Draw once more if the project font arrives after the dialog opens.
  const preview = imagePreview;
  try {
    await Promise.all([400, 600, 700].map(weight => document.fonts.load(weight + ' 26px Inter', 'Thực trả · Việt Nam')));
    if (imagePreview === preview && $('dealImageDialog').open && !preview.packing) showPoster();
  } catch { /* Canvas has a system font fallback. */ }
}

function posterName(preview, page) {
  return 'GIASP_Zalo_' + preview.data.meta.day + '_' +
    (preview.featured ? 'Noi_bat_' : '') + String(page + 1).padStart(2, '0') + '.png';
}

function encodePng(canvas) {
  return new Promise((resolve, reject) => canvas.toBlob(blob => {
    if (blob) resolve(blob);
    else reject(new Error('Không tạo được ảnh PNG.'));
  }, 'image/png'));
}

async function downloadCurrentPoster() {
  const name = posterName(imagePreview, imagePreview.page);
  try {
    download(await encodePng($('dealImages').querySelector('canvas')), name);
  } catch (error) {
    toast(error.message, false);
  }
}

async function downloadPosterSet() {
  const preview = imagePreview;
  if (preview.packing) return;
  const {data} = preview;
  const pages = Math.ceil(data.rows.length / poster.pageSize);
  const button = $('dealImageZip');
  const zip = XLSX.CFB.utils.cfb_new();
  const canvas = document.createElement('canvas');
  preview.packing = true;
  showPoster();
  try {
    for (let page = 0; page < pages; page++) {
      if (!$('dealImageDialog').open || imagePreview !== preview) return;
      button.textContent = 'Đang tạo ảnh ' + (page + 1) + '/' + pages + '…';
      const start = page * poster.pageSize;
      poster.render(canvas, data.rows.slice(start, start + poster.pageSize), data.meta,
        {featured: false, page: page + 1, pages, top: data.config.top});
      const png = await encodePng(canvas);
      XLSX.CFB.utils.cfb_add(zip, posterName(preview, page), new Uint8Array(await png.arrayBuffer()));
    }
    if (!$('dealImageDialog').open || imagePreview !== preview) return;
    const bytes = XLSX.CFB.write(zip, {type: 'array', fileType: 'zip'});
    download(new Blob([bytes], {type: 'application/zip'}), 'GIASP_Zalo_' + data.meta.day + '.zip');
  } catch (error) {
    toast('Không tải được bộ ảnh. ' + error.message, false);
  } finally {
    preview.packing = false;
    if (imagePreview === preview) {
      button.textContent = '↓ Tải cả bộ ZIP';
      showPoster();
    }
  }
}

$('dealImageMode').onchange = event => {
  imagePreview.featured = event.target.value === 'featured';
  imagePreview.page = 0;
  showPoster();
};
$('dealImagePrev').onclick = () => { imagePreview.page--; showPoster(); };
$('dealImageNext').onclick = () => { imagePreview.page++; showPoster(); };
$('dealImageDownload').onclick = downloadCurrentPoster;
$('dealImageZip').onclick = downloadPosterSet;
$('dealImageClose').onclick = () => $('dealImageDialog').close();
$('dealImageDialog').addEventListener('close', () => {
  if (!$('dealImageDialog').open) imagePreview = undefined;
});

$('dealMasterButton').onclick = () => $('dealMasterFile').click();
$('dealStockButton').onclick = () => window.switchMainTab('stock');
$('dealChooseSession').onclick = () => {
 refreshSources();
 renderPicker();
 $('dealSessionPicker').showModal();
};
$('dealPickerClose').onclick = () => $('dealSessionPicker').close();
function pickerFilterChanged() { pickerPage = 0; renderPicker(); }
$('dealPickDay').onchange = $('dealPickGroup').onchange = $('dealPickSearch').oninput = pickerFilterChanged;
$('dealPickPrev').onclick = () => { pickerPage--; renderPicker(); };
$('dealPickNext').onclick = () => { pickerPage++; renderPicker(); };
$('dealPickRows').onclick = event => {
 const action = event.target.closest('button[data-session-id]');
 if (action) openSession(action.dataset.sessionId);
};
$('dealMasterFile').onchange = async event => {
  const file = event.target.files[0];
  if (!file) return;
  try {
    await DealCatalog.importFile(file);
    if ($('dealSource').value) await load(); else render();
  } catch (error) { toast(error.message, false); }
  event.target.value = '';
};
$('dealUpload').onclick = () => $('dealQuickFile').click();
$('dealQuickFile').onchange = async event => {
  const file = event.target.files[0];
  if (!file) return;
  $('dealUpload').disabled = true;
  try {
    const book = XLSX.read(await file.arrayBuffer(), {type: 'array'});
    const sheetName = book.SheetNames[0];
    const data = XLSX.utils.sheet_to_json(book.Sheets[sheetName], {header: 1, defval: ''});
    if (!data.some(row => /^\d{12,13}$/.test(String(row[6])) && row[0] && pp(row[20]) > 0))
      throw Error('Chưa nhận diện được mẫu điện thoại A7. Với mẫu khác, mở So sánh giá và chọn ngành hàng.');
    const conflicts = C.validateA7(data).conflicts;
    if (conflicts.length) throw Error('Kiểm tra mã có giá hoặc ưu đãi mâu thuẫn: ' + conflicts.join(', '));
    const template = document.querySelector('.tcard[data-id="58"]');
    selTpl(58, 'Điện Thoại', 'dt58', template);
    $('manualCk').checked = false;
    toggleManual();
    rawM = data;
    const session = await PriceSessions.capture('M', data, file, sheetName);
    chkReady();
    refreshSources();
    $('dealSource').value = session.id;
    await load(true);
  } catch (error) {
    toast(error.message, false);
  } finally {
    $('dealUpload').disabled = false;
    event.target.value = '';
  }
};
$('dealSource').onchange=()=>load(true);$('dealRefresh').onclick=()=>{refreshSources();load(true);};
for(const id of ['dealBaseline','dealCash','dealDay'])$(id).onchange=()=>load();
function filterChanged() { page = 0; render(); }
$('dealMetric').onchange = () => {
  sort = $('dealMetric').value;
  dir = -1;
  if (topMetrics[$('dealDiscount').value]) $('dealDiscount').value = sort === 'saving' ? 'topSaving' : 'topPercent';
  filterChanged();
};
$('dealDiscount').onchange = () => {
  const metric = topMetrics[$('dealDiscount').value];
  if (metric) {
    $('dealMetric').value = metric;
    sort = metric;
    dir = -1;
  }
  filterChanged();
};
for (const id of ['dealCategory', 'dealBrand', 'dealPriceRange', 'dealStock', 'dealGroup']) $(id).onchange = filterChanged;
$('dealSearch').oninput = filterChanged;
$('dealReset').onclick = () => {
  for (const id of ['dealSearch', 'dealCategory', 'dealBrand', 'dealPriceRange', 'dealDiscount']) $(id).value = '';
  for (const id of ['dealStock', 'dealGroup']) $(id).checked = false;
  filterChanged();
};
$('dealAllColumns').onchange = () => {
  if (!$('dealAllColumns').checked && !primaryFields.includes(sort)) {
    sort = $('dealMetric').value;
    dir = -1;
  }
  render();
};
$('dealPrev').onclick = () => { page--; render(); };
$('dealNext').onclick = () => { page++; render(); };
$('dealExcel').onclick = exportWorkbook;
$('dealCsv').onclick = () => {
  const data = exportData();
  download(exporter.designCsv(data, columns), 'GIASP_Thiet_ke_' + data.meta.day + '.csv');
};
$('dealPng').onclick = openImages;
$('dealText').onclick = async () => {
  const {meta, rows: products} = exportData();
  const title = exporter.priceDayLabel(meta) + ' ' + exporter.date(meta.day) +
    ' · So với ' + exporter.baseline(meta).toLocaleLowerCase('vi-VN') +
    '\nCập nhật phiên (giờ VN) ' + (meta.sessionTime || 'chưa rõ');
  const lines = products.map((row, index) => {
    const prices = exporter.priceName(meta) + ' ' + exporter.money(row.finalPrice) + ' · ' + exporter.savingsLabel(row);
    const stock = exporter.stockLabel(row);
    return (index + 1) + '. ' + row.name + ' [' + row.ma + ']\n' + prices + ' · ' + stock +
      (row.review?.length ? ' · Kiểm tra ưu đãi' : '');
  });
  const text = [title, ...lines, 'Xem điều kiện và nguồn giá trong file Excel.'].join('\n\n');
  try {
    await navigator.clipboard.writeText(text);
    toast('Đã sao chép nội dung để gửi Zalo');
  } catch {
    download(new Blob([text], {type: 'text/plain;charset=utf-8'}), 'GIASP_Bang_gia_' + meta.day + '.txt');
  }
};
window.addEventListener('price-sessions-updated', () => {
  const previousSource = $('dealSource').value;
  refreshSources();
  if (!previousSource && $('dealSource').value && !tab.classList.contains('hid')) load(true);
});
window.DealWorkspace={load,refreshSources,openSession,getRows:()=>result.rows};
refreshSources();render();
window.switchMainTab('deals');
})();
