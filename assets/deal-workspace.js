(function(){
'use strict';
const $=id=>document.getElementById(id), C=window.DealCore;
const E=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const fmt=n=>n==null?'—':Number(n).toLocaleString('vi-VN'),money=n=>n==null?'Chưa có':fmt(n)+'đ';
const columns=[['ma','Mã SP'],['model','Model'],['name','Sản phẩm'],['category','Ngành hàng'],['brand','Hãng'],['baseline','Giá so sánh'],['filePrice','Giá file'],['deduction','Giảm thêm'],['finalPrice','Thực trả'],['saving','Tiền giảm'],['percent','% giảm'],['stock','Tồn bán'],['variants','Số màu/mã'],['deductionText','Khoản đã trừ'],['km','Khuyến mãi'],['reviewText','Cần kiểm tra']];
const primaryFields = ['name', 'baseline', 'filePrice', 'deduction', 'finalPrice', 'percent', 'saving', 'stock'];
const tableColumns = [
  ...primaryFields.map(field => columns.find(([key]) => key === field)),
  ...columns.filter(([key]) => !primaryFields.includes(key))
];
let rows=[],result={rows:[],eligible:0,topCount:0},meta=null,prior=null,sort='percent',dir=-1,page=0,token=0,sessions=[],sourceNote='',exportMeta=null;
const css=document.createElement('link');css.rel='stylesheet';css.href='assets/deal-workspace.css';document.head.append(css);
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
<div class="card"><div class="card-head"><b>Danh sách triển khai</b><span class="deal-muted" style="margin-left:auto">Bấm tiêu đề cột để sắp xếp</span></div><div class="card-body">
<div class="deal-filters"><input id="dealSearch" class="uinp" placeholder="Tìm tên sản phẩm, mã SP, model…" aria-label="Tìm sản phẩm"><select id="dealCategory" class="uinp" aria-label="Ngành hàng"><option value="">Tất cả ngành hàng</option></select><select id="dealBrand" class="uinp" aria-label="Hãng"><option value="">Tất cả hãng</option></select><label><input type="checkbox" id="dealStock"> Chỉ còn hàng</label><label><input type="checkbox" id="dealGroup"> Gộp theo mã model</label><label class="deal-top"><input type="checkbox" id="dealTop"> Top 20%</label><button class="btn btn-ghost btn-sm" id="dealReset">Xóa bộ lọc</button></div>
<div class="deal-actions"><button class="btn btn-gn" id="dealExcel">↓ Excel triển khai</button><button class="btn btn-ghost" id="dealCsv">↓ Data thiết kế (CSV)</button><button class="btn btn-ghost" id="dealPng">↓ Ảnh PNG gửi Zalo</button><button class="btn btn-ghost" id="dealText">Sao chép nội dung</button></div>
<p class="deal-muted" id="dealScope">Các bản xuất dùng toàn bộ kết quả sau lọc và sắp xếp, không chỉ trang đang xem.</p><p class="deal-muted" id="dealRules"></p><label class="deal-more"><input type="checkbox" id="dealAllColumns"> Hiện đầy đủ cột và điều kiện khuyến mãi</label><div class="tbl-wrap"><table data-smart-ignore="1" id="dealTable"><thead id="dealHead"></thead><tbody id="dealBody"><tr><td>Tải file giá để phân tích.</td></tr></tbody></table></div><div class="deal-pagination"><span id="dealCount"></span><button class="btn btn-ghost btn-sm" id="dealPrev">← Trước</button><span id="dealPage"></span><button class="btn btn-ghost btn-sm" id="dealNext">Sau →</button></div>
</div></div><dialog id="dealImageDialog"><div class="deal-dialog-head"><b>Ảnh triển khai nội bộ</b><button class="btn btn-ghost" id="dealImageClose">Đóng</button></div><p class="deal-muted">Mỗi ảnh tối đa 6 sản phẩm. Kiểm tra giá và điều kiện trước khi gửi Zalo.</p><div id="dealImages"></div></dialog>`;
$('tabCatalog').after(tab);
const filters = tab.querySelector('.deal-filters');
tab.querySelector('.deal-inputs').after(filters);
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
const quick = document.createElement('div');
quick.className = 'deal-quick';
const more = document.createElement('details');
more.className = 'deal-options';
more.innerHTML = '<summary>Bộ lọc khác</summary>';
quick.append($('dealSearch'), $('dealTop').closest('label'), more);
more.append(filters);
const tableWrap = $('dealTable').closest('.tbl-wrap');
tableWrap.before(quick);
const resultBody = tableWrap.parentElement;
resultBody.append(resultBody.querySelector('.deal-actions'), $('dealScope'), $('dealRules'));
tableWrap.after(resultBody.querySelector('.deal-more'));
const activeFile = document.createElement('span');
activeFile.className = 'deal-muted';
resultsCard.querySelector('.card-head').lastElementChild.replaceWith(activeFile);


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
const oldSwitch=window.switchMainTab;window.switchMainTab=function(name){oldSwitch(name);tab.classList.toggle('hid',name!=='deals');nav.classList.toggle('on',name==='deals');if(name==='deals'){refreshSources();if(meta)render();else if($('dealSource').value)load(true);}};
function notice(s,bad=false){$('dealSourceNote').textContent=s;$('dealSourceNote').classList.toggle('deal-error',bad);}
function refreshSources(){
 const keep=$('dealSource').value;sessions=PriceSessions.listForAnalysis();
 $('dealSource').innerHTML='<option value="">— Chọn phiên giá đã lưu —</option>'+sessions.map(s=>`<option value="${E(s.id)}">${E(s.category+' · '+s.fileName+' · '+new Date(s.createdAt).toLocaleString('vi-VN'))}</option>`).join('');
 $('dealSource').value=keep;if(!$('dealSource').value&&sessions.length)$('dealSource').value=sessions[0].id;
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
  if(resetDay||!$('dealDay').value)$('dealDay').value=meta.effectiveDate||C.localDay(meta.createdAt);
  const day=$('dealDay').value,baseline=$('dealBaseline').value,cash=$('dealCash').checked;
  if (!day) throw Error('Chọn ngày áp dụng để phân tích phiên giá.');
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
  const fill=(id,values,label)=>{const old=$(id).value;$(id).innerHTML=`<option value="">${label}</option>`+[...new Set(values)].filter(Boolean).sort((a,b)=>a.localeCompare(b,'vi')).map(v=>`<option>${E(v)}</option>`).join('');$(id).value=old;};
  fill('dealCategory',rows.map(r=>r.category),'Tất cả ngành hàng');fill('dealBrand',rows.map(r=>r.brand),'Tất cả hãng');
  const missing=rows.filter(r=>r.baseline===null).length,review=rows.filter(r=>r.review.length).length;
  sourceNote=`${meta.fileName} · Ngày giá ${day}${!meta.effectiveDate?' (ngày upload; file chưa xác định ngày áp dụng)':''}. `+
   (baseline==='previous'?(prior?`So với ${prior.fileName} · ${C.previousDay(day)}.`:`Chưa có phiên cùng ngành ngày ${C.previousDay(day)}; không lấy ngày khác thay thế.`):'So với giá niêm yết theo mẫu đã chọn; giữ trống nếu không có.')+
   ` ${check.duplicates} dòng trùng được gộp. ${missing} mã thiếu giá so sánh. ${review} mã có ưu đãi cần kiểm tra, chưa tự trừ các khoản đó.`;
  exportMeta={day,baseline,cash,source:meta.fileName,previous:prior?.fileName||'',note:sourceNote};
  notice(sourceNote,baseline==='previous'&&!prior);page=0;render();
 }catch(e){if(t!==token)return;rows=[];meta=null;exportMeta=null;render();notice('Không phân tích được: '+e.message,true);}
}
function config(){return {q:$('dealSearch').value,category:$('dealCategory').value,brand:$('dealBrand').value,stock:$('dealStock').checked,group:$('dealGroup').checked,top:$('dealTop').checked,metric:$('dealMetric').value,sort,dir};}
function render(){
 activeFile.textContent = meta ? meta.fileName : 'Chưa chọn phiên giá';
 const reference = DealCatalog.current();
 const matched = rows.filter(row => reference.products[row.ma]).length;
 $('dealMasterNote').textContent = reference.file ? reference.file + ' · lưu trên máy này' : 'Chọn file Code ĐT có cột Mã tham chiếu để gộp màu theo model.';
 $('dealInventoryNote').textContent = window.stockReportContext?.() || 'Chưa tải tồn kho';
 $('dealSourceSummary').textContent = reference.file ? matched + '/' + rows.length + ' mã khớp bảng model' : 'Chưa nhập bảng mã model';
 if(window.stockDecorate)window.stockDecorate(rows);
 result=C.select(rows,config());const list=result.rows,discounts=list.filter(r=>r.saving>0);
 renderBrandSummary(discounts);
 page=Math.min(page,Math.max(0,Math.ceil(list.length/100)-1));
 $('dealKpis').innerHTML=[['Trong phạm vi lọc',fmt(list.length)],['Có giảm giá',fmt(result.eligible)],['Top 20%',fmt(result.topCount)],['Mức giảm cao nhất',discounts.length?(Math.max(...discounts.map(r=>r.percent))*100).toFixed(1)+'%':'—']].map(([label,v])=>`<div><span>${label}</span><b>${v}</b></div>`).join('');
 const visibleColumns = $('dealAllColumns').checked ? tableColumns : tableColumns.slice(0, primaryFields.length);
 $('dealHead').innerHTML='<tr>'+visibleColumns.map(([k,l])=>`<th tabindex="0" data-deal-sort="${k}" aria-sort="${k===sort?(dir===1?'ascending':'descending'):'none'}">${l}${k===sort?(dir===1?' ↑':' ↓'):''}</th>`).join('')+'</tr>';
 $('dealBody').innerHTML=list.slice(page*100,page*100+100).map(r=>'<tr>'+visibleColumns.map(([k])=>{
  let val=r[k];if(['baseline','filePrice','deduction','finalPrice','saving'].includes(k))val=money(val);else if(k==='percent')val=val===null?'—':(val*100).toFixed(2)+'%';else if(k==='stock')val=val===null?'Chưa rõ':fmt(val);
  return `<td data-field="${k}" class="${['finalPrice','saving','percent'].includes(k)?'deal-price':''}" title="${E(val??'')}">${E(val??'—')}${k==='name'?'<small>'+E(r.ma)+'</small>':''}</td>`;
 }).join('')+'</tr>').join('')||'<tr><td colspan="16" class="deal-empty">'+(meta?'Không có sản phẩm phù hợp. Thử đổi bộ lọc hoặc cách so sánh.':'Chọn một phiên giá rồi bấm Nạp lại kho phiên để phân tích.')+'</td></tr>';
 $('dealRules').textContent='Top 20% = làm tròn lên 20% số '+($('dealGroup').checked?'model':'mã SP')+' có mức giảm dương sau bộ lọc. '+($('dealGroup').checked?`Mỗi model chọn mã giảm tốt nhất; tồn cộng các biến thể đã lọc. ${result.missingModel} mã chưa có model được giữ riêng, không đoán theo tên. `:'')+(window.stockReportContext?.()||'Chưa tải tồn kho')+'.';
 $('dealReset').disabled = !($('dealSearch').value || $('dealCategory').value || $('dealBrand').value ||
   $('dealStock').checked || $('dealGroup').checked || $('dealTop').checked);
 $('dealCount').textContent=`${list.length} kết quả · ${list.filter(r=>r.review.length).length} mã cần kiểm tra ưu đãi`;
 $('dealPage').textContent=`${list.length?page+1:0} / ${Math.ceil(list.length/100)}`;$('dealPrev').disabled=page===0;$('dealNext').disabled=(page+1)*100>=list.length;
 for(const id of ['dealExcel','dealCsv','dealPng','dealText'])$(id).disabled=!list.length||!exportMeta;
 $('dealHead').querySelectorAll('[data-deal-sort]').forEach(n=>{const run=()=>{dir=sort===n.dataset.dealSort?-dir:1;sort=n.dataset.dealSort;page=0;render();};n.onclick=run;n.onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();run();}};});
}
function download(blob,name){const u=URL.createObjectURL(blob),a=document.createElement('a');a.href=u;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(u),5000);}
function exportSheet(csv=false){
 const cols=columns,values=result.rows.map(r=>cols.map(([k])=>r[k]??''));
 const m=exportMeta;
 if(csv){const headers=cols.map(x=>x[1]).concat(['Ngày giá','Cách so sánh','Nguồn file']);const aoa=[headers,...values.map(r=>r.concat([m.day,m.baseline==='listing'?'Niêm yết':'Hôm trước',m.source]))];
  const cell=v=>{let s=String(v);if(/^[=+@-]/.test(s))s="'"+s;return '"'+s.replace(/"/g,'""')+'"';};
  // % is exported as a human-readable percentage for Canva.
  const pi=columns.findIndex(x=>x[0]==='percent');for(const r of aoa.slice(1))if(typeof r[pi]==='number')r[pi]=(r[pi]*100).toFixed(2)+'%';
  download(new Blob(['\ufeff'+aoa.map(r=>r.map(cell).join(',')).join('\r\n')],{type:'text/csv;charset=utf-8'}),`Deal_ThietKe_${m.day}.csv`);return;
 }
 const wb=XLSX.utils.book_new(),ws=XLSX.utils.aoa_to_sheet([cols.map(x=>x[1]),...values]);
 ws['!cols']=cols.map(([k])=>({wch:['name','km','deductionText','reviewText'].includes(k)?48:19}));ws['!autofilter']={ref:ws['!ref']};
 cols.forEach(([,label],i)=>{const c=ws[XLSX.utils.encode_cell({r:0,c:i})];c.s={font:{bold:true,color:{rgb:'FFFFFF'}},fill:{fgColor:{rgb:'087F70'}},alignment:{wrapText:true}};});
 values.forEach((row,i)=>cols.forEach(([k],j)=>{const cell=ws[XLSX.utils.encode_cell({r:i+1,c:j})];if(!cell)return;if(k==='percent'&&typeof cell.v==='number')cell.z='0.00%';if(['baseline','filePrice','deduction','finalPrice','saving','stock'].includes(k)&&typeof cell.v==='number')cell.z='#,##0';if(['ma','model'].includes(k))cell.t='s';}));
 XLSX.utils.book_append_sheet(wb,ws,'Deal triển khai');
 const cfg=config(),notes=XLSX.utils.aoa_to_sheet([['PHẠM VI XUẤT',''],['Ngày giá',m.day],['Nguồn',m.source],['So sánh',m.baseline==='listing'?'Giá niêm yết':'Giá thực trả hôm trước'],['Nguồn hôm trước',m.previous||'Không có / không sử dụng'],['Trừ giảm tiền trong KM',m.cash?'Có':'Không'],['Tìm kiếm',cfg.q],['Ngành hàng',cfg.category||'Tất cả'],['Hãng',cfg.brand||'Tất cả'],['Chỉ còn hàng',cfg.stock?'Có':'Không'],['Gộp model',cfg.group?'Có':'Không'],['Top 20%',cfg.top?'Có':'Không'],['Xếp hạng theo',cfg.metric==='percent'?'% giảm':'Tiền giảm'],['Sắp xếp hiển thị',sort+' '+(dir===1?'tăng':'giảm')],['Số kết quả',result.rows.length],['Quy tắc', $('dealRules').textContent],['Lưu ý',m.note],['Phần trăm','CSV hiển thị %, Excel lưu số tỷ lệ và định dạng %.'],['Ưu đãi riêng','Chưa cộng ưu đãi theo chiến dịch ngoài file.']]);notes['!cols']=[{wch:26},{wch:110}];XLSX.utils.book_append_sheet(wb,notes,'Nguồn & quy tắc');XLSX.writeFile(wb,`Deal_TrienKhai_${m.day}.xlsx`);
}
function wrap(ctx,text,x,y,width,lineHeight,maxLines=5){const words=String(text).split(/\s+/);let line='',lines=0;for(let i=0;i<words.length;i++){const next=line?line+' '+words[i]:words[i];if(ctx.measureText(next).width>width&&line){ctx.fillText(line,x,y);y+=lineHeight;lines++;line=words[i];if(lines===maxLines-1){while(i+1<words.length&&ctx.measureText(line+' '+words[i+1]+'…').width<width)line+=' '+words[++i];ctx.fillText(line+(i+1<words.length?'…':''),x,y);return;}}else line=next;}if(line)ctx.fillText(line,x,y);}
async function images(){
 $('dealImages').replaceChildren();$('dealImageDialog').showModal();
 const list=result.rows,m={...exportMeta},parts=Math.ceil(list.length/6);
 for(let i=0;i<parts;i++){
  const batch=list.slice(i*6,i*6+6),cv=document.createElement('canvas');cv.width=1080;cv.height=320+batch.length*245;
  const ctx=cv.getContext('2d');ctx.fillStyle='#eff5f3';ctx.fillRect(0,0,cv.width,cv.height);ctx.fillStyle='#103e37';ctx.fillRect(0,0,1080,200);
  ctx.fillStyle='#70e7bb';ctx.font='bold 22px Arial';ctx.fillText('BANGGIA • TRIỂN KHAI NỘI BỘ',48,49);ctx.fillStyle='white';ctx.font='bold 44px Arial';ctx.fillText($('dealTop').checked?'TOP 20% DEAL ĐÁNG CHÚ Ý':'DANH SÁCH DEAL',48,108);ctx.font='23px Arial';ctx.fillText(`Ngày ${m.day} · So với ${m.baseline==='listing'?'niêm yết':'hôm trước'} · ${i+1}/${parts}`,48,155);
  batch.forEach((r,j)=>{const y=225+j*245;ctx.fillStyle='white';ctx.fillRect(32,y,1016,225);ctx.fillStyle='#536d67';ctx.font='19px Arial';ctx.fillText(`${r.brand}  •  ${r.ma}${r.variants>1?'  •  '+r.variants+' mã/màu':''}`,52,y+32);ctx.fillStyle='#143d34';ctx.font='bold 26px Arial';wrap(ctx,r.name,52,y+70,720,33,2);ctx.fillStyle='#00886d';ctx.font='bold 43px Arial';ctx.fillText(money(r.finalPrice),52,y+150);ctx.font='22px Arial';ctx.fillStyle='#516a62';ctx.fillText(`Mốc: ${money(r.baseline)}  •  Giảm ${money(r.saving)}${r.percent!==null?' ('+(r.percent*100).toFixed(1)+'%)':''}`,52,y+190);
   ctx.fillStyle=r.review.length?'#a95b18':'#677c75';ctx.font='18px Arial';ctx.fillText(r.review.length?'Có ưu đãi cần kiểm tra':`Tồn bán: ${r.stock===null?'chưa rõ':fmt(r.stock)}`,780,y+140);
  });
  ctx.fillStyle='#536d67';ctx.font='18px Arial';ctx.fillText(m.cash?'Giá đã trừ khoản giảm tiền được nhận diện; chưa cộng ưu đãi có điều kiện.':'Giữ nguyên giá trong file; chưa trừ thêm các khoản khuyến mãi.',40,cv.height-55);ctx.fillText('Đối chiếu file Excel kèm theo để xem đầy đủ khuyến mãi, nguồn và tồn kho.',40,cv.height-25);
  const item=document.createElement('div');item.className='deal-image-item';item.append(cv);const b=document.createElement('button');b.className='btn btn-ac';b.textContent=`Tải ảnh ${i+1}/${parts}`;b.onclick=()=>cv.toBlob(blob=>{if(blob)download(blob,`Deal_Zalo_${m.day}_${i+1}.png`);});item.append(b);$('dealImages').append(item);
 }
}
$('dealMasterButton').onclick = () => $('dealMasterFile').click();
$('dealStockButton').onclick = () => window.switchMainTab('stock');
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
$('dealMetric').onchange=()=>{sort=$('dealMetric').value;dir=-1;page=0;render();};
for(const id of ['dealCategory','dealBrand','dealStock','dealGroup','dealTop'])$(id).onchange=()=>{page=0;render();};$('dealSearch').oninput=()=>{page=0;render();};
$('dealReset').onclick = () => {
  for (const id of ['dealSearch', 'dealCategory', 'dealBrand']) $(id).value = '';
  for (const id of ['dealStock', 'dealGroup', 'dealTop']) $(id).checked = false;
  page = 0;
  render();
};
$('dealAllColumns').onchange = () => {
  if (!$('dealAllColumns').checked && !primaryFields.includes(sort)) {
    sort = $('dealMetric').value;
    dir = -1;
  }
  render();
};
$('dealPrev').onclick=()=>{page--;render();};$('dealNext').onclick=()=>{page++;render();};$('dealExcel').onclick=()=>exportSheet();$('dealCsv').onclick=()=>exportSheet(true);$('dealPng').onclick=images;$('dealImageClose').onclick=()=>$('dealImageDialog').close();
$('dealText').onclick=async()=>{const m=exportMeta,text=`DEAL NGÀY ${m.day} — so với ${m.baseline==='listing'?'niêm yết':'hôm trước'}\n`+result.rows.map((r,i)=>`${i+1}. ${r.name} [${r.ma}]\nThực trả: ${money(r.finalPrice)} · Giảm: ${money(r.saving)}${r.percent===null?'':' ('+(r.percent*100).toFixed(2)+'%)'}${r.review.length?' · Có ưu đãi cần kiểm tra':''}`).join('\n\n')+'\n\nChưa cộng ưu đãi có điều kiện. Đối chiếu Excel kèm theo.';try{await navigator.clipboard.writeText(text);toast('Đã sao chép nội dung để gửi Zalo');}catch(e){download(new Blob([text],{type:'text/plain;charset=utf-8'}),`Deal_${m.day}.txt`);}};
window.addEventListener('price-sessions-updated', () => {
  const previousSource = $('dealSource').value;
  refreshSources();
  if (!previousSource && $('dealSource').value && !tab.classList.contains('hid')) load(true);
});
window.DealWorkspace={load,refreshSources,getRows:()=>result.rows};
refreshSources();render();
window.switchMainTab('deals');
})();
