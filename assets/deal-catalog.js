// The phone code workbook groups colour variants under a reference model.
(function () {
  const key = 'giasp.dealCatalog.v1';
  let catalog = {file: '', products: {}};
  try {
    const saved = JSON.parse(localStorage.getItem(key));
    if (saved?.products && typeof saved.products === 'object') catalog = saved;
  } catch {}

  async function importFile(file) {
    const book = XLSX.read(await file.arrayBuffer(), {type: 'array'});
    const sheet = book.Sheets[book.SheetNames[0]];
    const rows = XLSX.utils.sheet_to_json(sheet, {header: 1, raw: false, defval: ''});
    const normalize = text => DealCore.norm(text).trim();
    const headerRow = rows.findIndex(row => row.some(cell => normalize(cell) === 'ma san pham'));
    const headers = (rows[headerRow] || []).map(normalize);
    const fields = ['ma san pham', 'ma tham chieu', 'nganh hang', 'hang'].map(name => headers.indexOf(name));
    if (fields.includes(-1)) throw Error('Cần các cột Mã sản phẩm, Mã tham chiếu, Ngành hàng và Hãng trong sheet đầu tiên.');
    const products = {};
    for (const row of rows.slice(headerRow + 1)) {
      const [sku, model, category, brand] = fields.map(index => String(row[index] || '').trim());
      if (!/^\d{12,13}$/.test(sku) || !model) continue;
      const id = sku.padStart(13, '0');
      if (products[id] && products[id].model !== model) throw Error('Một mã có hai mã tham chiếu: ' + id);
      products[id] = {model, category, brand};
    }
    if (!Object.keys(products).length) throw Error('Không tìm thấy mã sản phẩm có mã tham chiếu.');
    const next = {file: file.name, products};
    localStorage.setItem(key, JSON.stringify(next));
    catalog = next;
  }

  window.DealCatalog = {importFile, current: () => catalog};
})();
