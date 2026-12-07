(function(root){
'use strict';
const norm=s=>String(s??'').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/đ/g,'d');
function amount(text,unit=''){
 const raw=String(text).trim();
 if(/trieu|triệu|^tr$/.test(unit))return Math.round(Number(raw.replace(',','.'))*1e6);
 if(/nghin|nghìn|^k$/.test(unit))return Math.round(Number(raw.replace(',','.'))*1e3);
 return /^\d+(?:[.,]\d{3})*$/.test(raw)?Number(raw.replace(/[.,]/g,'')):null;
}
function cashDiscount(km){
 const lines=String(km||'').split(/[\n•;]+/).map(s=>s.trim()).filter(Boolean);
 const found=[],review=[];
 for(const line of lines){
  const n=norm(line);
  if(!/giam/.test(n))continue;
  if(/thu cu|tro gia|hs\s*[-–]?\s*sv|hoc sinh|sinh vien|tra cham|tra gop|finance|thanh toan|ngan hang|vnpay|momo|zalopay|payoo|epay|evo|visa|mastercard|bao hanh|roi vo|doi tra|mua kem|mua combo|lan dau|khach hang|thanh vien|hoi vien|online|coupon|ma giam|toi da|den\s+\d|khong ap dung|chi ap dung|ap dung cho|khi |neu |voi don/.test(n)){
   if(/giam\s+(?:them\s+|ngay\s+)?\d/.test(n)&&!/\d\s*%/.test(n))review.push(line);
   continue;
  }
  const hits=[...n.matchAll(/giam\s+(?:them\s+|ngay\s+|truc tiep\s+)?(\d+(?:[.,]\d+)*)\s*(trieu|tr\b|nghin|k\b|đ|d\b)?/g)];
  if(hits.length!==1){if(hits.length)review.push(line);continue;}
  const h=hits[0],tail=n.slice(h.index+h[0].length);
  if(/^\s*%/.test(tail)||/\d\s*[-–]\s*\d/.test(n)){review.push(line);continue;}
  const value=amount(h[1],h[2]||'');
  if(value>0)found.push({amount:value,source:line});else review.push(line);
 }
 // Multiple separate cash offers may be mutually exclusive: require review.
 if(found.length>1)return {amount:0,sources:[],review:review.concat(found.map(x=>x.source))};
 return {amount:found[0]?.amount||0,sources:found.map(x=>x.source),review};
}
function effectiveDay(data){
 const days=new Set();
 for(const row of data||[]){
  const m=/ngày áp dụng\s*:\s*(\d{2})\/(\d{2})\/(\d{4})/i.exec(String(row?.[4]||''));
  if(m){const d=`${m[3]}-${m[2]}-${m[1]}`;if(validDay(d))days.add(d);}
 }
 return days.size===1?[...days][0]:null;
}
function validDay(day){return /^\d{4}-\d{2}-\d{2}$/.test(day)&&!isNaN(Date.parse(day))&&new Date(day+'T12:00:00Z').toISOString().slice(0,10)===day;}
function previousDay(day){if(!validDay(day))throw Error('Ngày giá không hợp lệ');const d=new Date(day+'T12:00:00Z');d.setUTCDate(d.getUTCDate()-1);return d.toISOString().slice(0,10);}
const vietnamClock = new Intl.DateTimeFormat('en-GB', {
 timeZone: 'Asia/Ho_Chi_Minh', year: 'numeric', month: '2-digit', day: '2-digit',
 hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
});
function vietnamTime(timestamp) {
 if (!Number.isFinite(timestamp) || Number.isNaN(new Date(timestamp).getTime())) return null;
 const {year, month, day, hour, minute} = Object.fromEntries(vietnamClock.formatToParts(timestamp)
  .map(({type, value}) => [type, value]));
 return {day: `${year}-${month}-${day}`, label: `${hour}:${minute}, ${day}/${month}/${year}`};
}
function importDays(sessions) {
 return [...new Set(sessions.map(session => vietnamTime(session.createdAt)?.day).filter(Boolean))].sort().reverse();
}
function filterSessions(sessions, {day = '', category = '', q = ''} = {}) {
 const group = norm(category).trim();
 const search = norm(q).trim();
 return sessions.filter(session => {
  const imported = vietnamTime(session.createdAt);
  if (day && imported?.day !== day) return false;
  if (group && norm(session.category).trim() !== group) return false;
  return !search || norm([session.fileName, session.label, session.category, imported?.label].join(' ')).includes(search);
 }).sort((a, b) => b.createdAt - a.createdAt || String(b.id).localeCompare(String(a.id)));
}
function previousSession(sessions, current, day) {
 const wantedDay = previousDay(day);
 return sessions.filter(s => s.id !== current.id && s.category === current.category &&
  (s.effectiveDate || vietnamTime(s.createdAt)?.day) === wantedDay)
  .sort((a, b) => b.createdAt - a.createdAt || b.id.localeCompare(a.id))[0] || null;
}
function validateA7(data){
 const seen=new Map(),conflicts=new Set();let duplicates=0;
 for(const row of data||[]){const sku=String(row?.[6]||'').replace(/\D/g,'').padStart(13,'0');if(!/^\d{13}$/.test(sku)||sku==='0000000000000')continue;
  const v=JSON.stringify([row[0],row[18],row[20],row[7]]);
  if(seen.has(sku)){duplicates++;if(seen.get(sku)!==v)conflicts.add(sku);}else seen.set(sku,v);
 }
 return {duplicates,conflicts:[...conflicts]};
}
function priceInfo(r,cash=true){
 const filePrice=Number.isFinite(r.filePrice)?r.filePrice:(r.gi>0?r.gi:r.gg>0?r.gg:null);
 const listing=r.noGg?null:(r.gg>0?r.gg:null);
 const d=cash?cashDiscount(r.km):{amount:0,sources:[],review:[]};
 const invalid=d.amount>0&&(filePrice===null||d.amount>=filePrice);
 return {filePrice,listing,deduction:invalid?0:d.amount,finalPrice:filePrice===null?null:filePrice-(invalid?0:d.amount),deductionText:d.sources.join(' • '),review:d.review.concat(invalid?['Khoản giảm lớn hơn hoặc bằng giá trong file']:[])};
}
function analyze(records,previous={},options={}){
 return Object.values(records).map(r=>{
  const p=priceInfo(r,options.cash!==false),old=previous[r.ma]?priceInfo(previous[r.ma],options.cash!==false):null;
  const base=options.baseline==='previous'?(old?.finalPrice??null):p.listing;
  const saving=base>0&&p.finalPrice!==null?base-p.finalPrice:null;
  return {...r,...p,baseline:base,saving,percent:saving!==null?saving/base:null,variants:1,stock:null,model:'',category:options.category||''};
 });
}
function mediaOffer(row) {
 if (!Number.isFinite(row.filePrice) || row.filePrice <= 0) return null;
 const direct = row.deduction > 0 && row.finalPrice > 0 && row.finalPrice === row.filePrice - row.deduction;
 const needsReview = Boolean(row.review?.length);
 const directDiscount = direct && !needsReview ? row.deduction : 0;
 const price = row.filePrice - directDiscount;
 const listing = Number.isFinite(row.listing) && row.listing > price ? row.listing : null;
 return {price, listing, saving: listing ? listing - price : null, directDiscount, usesFilePrice: direct && needsReview};
}
function compare(a,b,dir=1){
 if(a==null||a==='')return b==null||b===''?0:1;
 if(b==null||b==='')return -1;
 return (typeof a==='number'&&typeof b==='number'?a-b:String(a).localeCompare(String(b),'vi',{numeric:true}))*dir;
}
function select(rows, {q = '', category = '', brand = '', priceRange = null, discountedOnly = false,
 stock = false, group = false, top = false, metric = 'percent', sort = metric, dir = -1} = {}) {
 const search = norm(q).trim();
 const wantedBrand = norm(brand).trim();
 let list = rows.filter(row => {
  if (search && !norm(row.name + ' ' + row.ma + ' ' + row.model).includes(search)) return false;
  if (category && row.category !== category) return false;
  if (wantedBrand && norm(row.brand).trim() !== wantedBrand) return false;
  if (stock && !(row.stock > 0)) return false;
  if (discountedOnly && !(row.saving > 0)) return false;
  if (!priceRange) return true;
  const price = row.finalPrice;
  return Number.isFinite(price) && price >= priceRange.min && (priceRange.max == null || price < priceRange.max);
 }).map(row => ({...row}));
 const missingModel=list.filter(r=>!r.model).length;
 if(group){const groups=new Map();for(const r of list){const key=r.category+'|'+(r.model||'sku:'+r.ma),old=groups.get(key);if(!old){groups.set(key,r);continue;}const best=compare(old[metric],r[metric],-1)<=0?old:r;groups.set(key,{...best,variants:old.variants+1,stock:old.stock==null||r.stock==null?null:old.stock+r.stock});}list=[...groups.values()];}
 const eligible=list.filter(r=>r.saving>0),count=Math.ceil(eligible.length*.2);
 if(top)list=eligible.sort((a,b)=>compare(a[metric],b[metric],-1)||compare(a.saving,b.saving,-1)||a.ma.localeCompare(b.ma)).slice(0,count);
 list.sort((a,b)=>compare(a[sort],b[sort],dir)||a.ma.localeCompare(b.ma));
 return {rows:list,eligible:eligible.length,topCount:count,missingModel};
}
const api={norm,amount,cashDiscount,effectiveDay,previousDay,vietnamTime,importDays,filterSessions,previousSession,priceInfo,analyze,mediaOffer,select,compare,validateA7};
if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.DealCore=api;
})(typeof window!=='undefined'?window:globalThis);
