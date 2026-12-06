(function () {
  'use strict';

  const formatNumber = new Intl.NumberFormat('vi-VN');
  const formatPercent = new Intl.NumberFormat('vi-VN', {style: 'percent', maximumFractionDigits: 2});
  const colors = {
    forest: '142F27',
    green: '116744',
    mint: 'E1F2E5',
    surface: 'F1F6F2',
    white: 'FFFFFF',
    text: '1D3029',
    muted: '4F6359',
    line: 'D7E4DA',
    amber: '824213',
    paleAmber: 'FFF0DB',
    red: '932E36',
    paleRed: 'FCE9EA',
  };
  const currencyFormat = '#,##0" ₫";-#,##0" ₫";0" ₫"';
  const numberFormat = '#,##0;[Red]-#,##0;0';
  const excelScript = 'https://cdn.jsdelivr.net/npm/exceljs@4.4.0/dist/exceljs.min.js';
  let excelLibrary;

  function loadExcel() {
    if (window.ExcelJS) return Promise.resolve(window.ExcelJS);
    if (excelLibrary) return excelLibrary;
    excelLibrary = new Promise((resolve, reject) => {
      const script = document.createElement('script');
      script.src = excelScript;
      script.integrity = 'sha384-Pqp51FUN2/qzfxZxBCtF0stpc9ONI6MYZpVqmo8m20SoaQCzf+arZvACkLkirlPz';
      script.crossOrigin = 'anonymous';
      script.onload = () => window.ExcelJS ? resolve(window.ExcelJS) : reject(new Error('Chưa mở được bộ xuất Excel.'));
      script.onerror = () => {
        script.remove();
        reject(new Error('Chưa tải được bộ xuất Excel. Vui lòng kiểm tra mạng và thử lại.'));
      };
      document.head.append(script);
    }).catch(error => {
      excelLibrary = undefined;
      throw error;
    });
    return excelLibrary;
  }

  const money = value => Number.isFinite(value) ? formatNumber.format(value) + ' ₫' : 'Chưa có';
  const percent = value => Number.isFinite(value) ? formatPercent.format(value) : '';
  const date = iso => iso.split('-').reverse().join('/');
  const priceDayLabel = meta => {
    if (meta.daySource === 'session') return 'Ngày giá theo ngày lưu';
    if (meta.daySource === 'selected') return 'Ngày đang xét';
    return 'Giá áp dụng';
  };
  const baseline = meta => meta.baseline === 'previous' ? 'Giá hôm trước' : 'Niêm yết';
  const priceName = meta => meta.cash ? 'Thực trả' : 'Giá file';
  const metricName = config => config.metric === 'saving' ? 'tiền giảm' : '% giảm';

  function savingsLabel(row) {
    if (!Number.isFinite(row.finalPrice)) return 'Thiếu giá bán';
    if (!Number.isFinite(row.saving)) return 'Thiếu giá mốc';
    if (row.saving === 0) return 'Bằng giá mốc';
    return (row.saving > 0 ? 'Giảm ' : 'Tăng ') + percent(Math.abs(row.percent));
  }

  function stockLabel(row) {
    const name = row.variants > 1 ? 'Tồn model' : 'Tồn bán';
    return name + ' ' + (Number.isFinite(row.stock) ? formatNumber.format(row.stock) : 'chưa rõ');
  }

  function reviewLabel(row) {
    if (!Number.isFinite(row.finalPrice)) return 'Thiếu giá bán';
    if (row.review?.length) return 'Kiểm tra ưu đãi';
    if (!Number.isFinite(row.saving)) return 'Thiếu giá mốc';
    if (Number.isFinite(row.stock) && row.stock <= 0) return 'Hết hàng';
    if (row.saving < 0) return 'Cao hơn giá mốc';
    return row.saving > 0 ? 'Có giảm' : 'Bằng giá mốc';
  }

  function recommended(rows, config) {
    const stockPriority = row => row.stock > 0 ? 1 : 0;
    return rows.filter(row => row.saving > 0 && Number.isFinite(row.finalPrice) &&
      (row.stock == null || row.stock > 0))
      .sort((a, b) => stockPriority(b) - stockPriority(a) ||
        (b[config.metric] ?? 0) - (a[config.metric] ?? 0) ||
        b.saving - a.saving || String(a.ma).localeCompare(String(b.ma)))
      .slice(0, 3);
  }

  function designCsv(data, columns) {
    const metadata = ['Ngày giá', 'Cách so sánh', 'Nguồn file'];
    const readyToUse = ['Giá hiển thị', 'Nhãn mức giảm', 'Dòng giá đối chiếu', 'Tình trạng tồn', 'Lưu ý triển khai'];
    const header = columns.map(([, label]) => label).concat(metadata, readyToUse, ['Căn cứ ngày giá', 'Cập nhật phiên (giờ VN)']);
    const records = data.rows.map(row => columns.map(([field]) => {
      if (field === 'percent' && Number.isFinite(row.percent)) return (row.percent * 100).toFixed(2) + '%';
      return row[field] ?? '';
    }).concat([
      data.meta.day, data.meta.baseline === 'listing' ? 'Niêm yết' : 'Hôm trước', data.meta.source,
      money(row.finalPrice), savingsLabel(row), baseline(data.meta) + ' ' + money(row.baseline),
      stockLabel(row), reviewLabel(row), priceDayLabel(data.meta), data.meta.sessionTime ?? ''
    ]));
    // Keep numeric negatives numeric, and prevent spreadsheet formulas in workbook-sourced text.
    function quote(value) {
      let text = String(value);
      if (typeof value === 'string' && /^[\s\u0000-\u001f]*[=+@-]/u.test(text) &&
          !/^-\d+(?:\.\d+)?%$/.test(text)) text = "'" + text;
      return '"' + text.replace(/"/g, '""') + '"';
    }
    const csv = [header, ...records].map(record => record.map(quote).join(',')).join('\r\n');
    return new Blob(['\ufeff', csv], {type: 'text/csv;charset=utf-8'});
  }

  const color = rgb => ({argb: 'FF' + rgb});
  const fill = rgb => ({type: 'pattern', pattern: 'solid', fgColor: color(rgb)});
  const font = (rgb, size = 11, bold = false) => ({name: 'Calibri', size, bold, color: color(rgb)});
  const border = rgb => ({style: 'thin', color: color(rgb)});

  function style(cell, options = {}) {
    const {bg = colors.white, fg = colors.text, size = 11, bold = false, horizontal = 'left', wrap = false} = options;
    cell.font = font(fg, size, bold);
    cell.fill = fill(bg);
    cell.alignment = {horizontal, vertical: 'middle', wrapText: wrap, indent: horizontal === 'left' ? 1 : 0};
  }

  function band(sheet, row, start, end, value, options) {
    sheet.mergeCells(row, start, row, end);
    const cell = sheet.getCell(row, start);
    cell.value = value;
    style(cell, options);
    return cell;
  }

  function addSheet(book, name, widths, frozenRows, frozenColumns = 0) {
    const views = frozenRows ? [{state: 'frozen', ySplit: frozenRows, xSplit: frozenColumns, showGridLines: false}]
      : [{showGridLines: false}];
    const sheet = book.addWorksheet(name, {
      views,
      properties: {tabColor: color(colors.green)},
      pageSetup: {
        paperSize: 9, orientation: 'landscape', fitToPage: true, fitToWidth: 1, fitToHeight: 0,
        margins: {left: 0.28, right: 0.28, top: 0.38, bottom: 0.38, header: 0.15, footer: 0.15},
      },
    });
    sheet.columns = widths.map(width => ({width}));
    sheet.headerFooter.oddFooter = '&LGIASP · Triển khai nội bộ&RTrang &P/&N';
    return sheet;
  }

  function heading(sheet, width, title, subtitle) {
    band(sheet, 1, 1, width, title, {bg: colors.forest, fg: colors.white, size: 22, bold: true});
    band(sheet, 2, 1, width, subtitle, {bg: colors.forest, fg: 'CFE8D6', size: 11, wrap: true});
    sheet.getRow(1).height = 38;
    sheet.getRow(2).height = 30;
  }

  function tableHeader(sheet, index, labels, rows) {
    const header = sheet.getRow(index);
    header.values = labels;
    header.height = 27;
    header.eachCell(cell => style(cell, {bg: colors.forest, fg: colors.white, bold: true, wrap: true}));
    sheet.autoFilter = {from: {row: index, column: 1}, to: {row: index + rows, column: labels.length}};
    sheet.pageSetup.printTitlesRow = index + ':' + index;
  }

  function rowStyle(sheet, index, values, wrapIndexes = []) {
    const row = sheet.getRow(index);
    values.forEach((value, offset) => {
      const cell = row.getCell(offset + 1);
      cell.value = value ?? null;
      style(cell, {
        bg: index % 2 === 0 ? colors.surface : colors.white,
        horizontal: typeof value === 'number' ? 'right' : 'left',
        wrap: wrapIndexes.includes(offset + 1),
      });
      cell.border = {bottom: border(colors.line)};
    });
    return row;
  }

  function wrappedHeight(text, width) {
    return String(text ?? '').split(/\r?\n/).reduce(
      (lines, line) => lines + Math.max(1, Math.ceil(line.length / width)), 0) * 15 + 9;
  }

  function formatMovement(cell, value) {
    if (!Number.isFinite(value) || value === 0) return;
    const positive = value > 0;
    cell.font = font(positive ? colors.green : colors.red, 11, true);
    cell.fill = fill(positive ? colors.mint : colors.paleRed);
  }

  function mainSheet(book, data) {
    const {meta, rows, config} = data;
    const widths = [17, 44, 17, 17, 16, 12, 12, 24];
    const sheet = addSheet(book, 'Deal triển khai', widths, 8, 2);
    heading(sheet, widths.length, 'Bảng giá triển khai', [
      priceDayLabel(meta) + ' ' + date(meta.day), 'Cập nhật phiên (giờ VN) ' + (meta.sessionTime || 'chưa rõ'),
      'So với ' + baseline(meta).toLocaleLowerCase('vi-VN'),
    ].join('   •   '));
    sheet.getRow(3).height = 10;
    sheet.getRow(4).height = 20;
    sheet.getRow(5).height = 36;
    sheet.getRow(6).height = 9;
    const discounted = rows.filter(row => row.saving > 0);
    const best = discounted.reduce((max, row) => Math.max(max, row[config.metric] ?? 0), 0);
    const alerts = rows.filter(row => !Number.isFinite(row.saving) || row.review?.length ||
      (Number.isFinite(row.stock) && row.stock <= 0)).length;
    const stats = [
      ['SẢN PHẨM XUẤT', rows.length, numberFormat],
      ['CÓ GIẢM GIÁ', discounted.length, numberFormat],
      [config.metric === 'saving' ? 'TIỀN GIẢM CAO NHẤT' : '% GIẢM CAO NHẤT', best || '—',
        config.metric === 'saving' ? currencyFormat : '0.00%'],
      ['CẦN KIỂM TRA', alerts, numberFormat],
    ];
    stats.forEach(([label, value, numberStyle], index) => {
      const start = index * 2 + 1;
      const bg = index === 3 ? colors.paleAmber : colors.mint;
      const fg = index === 3 ? colors.amber : colors.green;
      band(sheet, 4, start, start + 1, label, {bg, fg, bold: true, size: 10});
      band(sheet, 5, start, start + 1, value, {bg, fg, bold: true, size: 23}).numFmt = numberStyle;
    });
    sheet.getRow(7).height = 23;
    band(sheet, 7, 1, widths.length,
      (config.top ? 'Top 20%   •   ' : '') + 'Theo bộ lọc đang xem   •   Chi tiết ưu đãi theo mã ở trang kế tiếp',
      {bg: colors.surface, fg: colors.muted});
    tableHeader(sheet, 8, ['Mã SP', 'Sản phẩm', priceName(meta), baseline(meta), 'Tiền giảm', '% giảm',
      'Tồn bán', 'Tình trạng'], rows.length);
    rows.forEach((product, index) => {
      const status = reviewLabel(product);
      const row = rowStyle(sheet, index + 9, [
        String(product.ma ?? ''), product.name, product.finalPrice, product.baseline,
        product.saving, product.percent, product.stock, status
      ], [2, 8]);
      row.height = Math.max(24, Math.min(60, wrappedHeight(product.name, 40)));
      row.getCell(1).numFmt = '@';
      for (const col of [3, 4, 5]) row.getCell(col).numFmt = currencyFormat;
      row.getCell(6).numFmt = '0.00%';
      row.getCell(7).numFmt = numberFormat;
      row.getCell(3).font = font(colors.forest, 12, true);
      row.getCell(3).fill = fill(colors.mint);
      formatMovement(row.getCell(5), product.saving);
      formatMovement(row.getCell(6), product.percent);
      if (/^(Thiếu|Kiểm tra|Hết hàng)/.test(status)) {
        row.getCell(8).fill = fill(colors.paleAmber);
        row.getCell(8).font = font(colors.amber, 10, true);
      }
    });
  }

  function detailSheet(book, data, columns) {
    const fields = ['ma', 'name', 'brand', 'model', 'category', 'filePrice', 'deduction', 'finalPrice',
      'baseline', 'saving', 'percent', 'stock', 'variants', 'deductionText', 'km', 'reviewText'];
    const widths = [17, 43, 15, 16, 20, 16, 16, 17, 17, 16, 12, 12, 13, 47, 64, 52];
    const labels = new Map(columns);
    labels.set('baseline', baseline(data.meta));
    labels.set('finalPrice', data.meta.cash ? 'Thực trả' : 'Giá đang xét');
    const sheet = addSheet(book, 'Chi tiết & ưu đãi', widths, 4, 2);
    heading(sheet, widths.length, 'Đối chiếu giá và ưu đãi theo mã', data.meta.source + '   •   ' +
      priceDayLabel(data.meta) + ' ' + date(data.meta.day));
    sheet.getRow(3).height = 9;
    tableHeader(sheet, 4, fields.map(field => labels.get(field)), data.rows.length);
    data.rows.forEach((product, index) => {
      const values = fields.map(field => product[field] ?? null);
      const row = rowStyle(sheet, index + 5, values, [2, 5, 14, 15, 16]);
      row.height = Math.min(320, Math.max(24, ...[2, 14, 15, 16].map(col => wrappedHeight(values[col - 1], widths[col - 1] - 5))));
      for (const col of [1, 4]) row.getCell(col).numFmt = '@';
      for (const col of [6, 7, 8, 9, 10]) row.getCell(col).numFmt = currencyFormat;
      row.getCell(11).numFmt = '0.00%';
      row.getCell(8).font = font(colors.green, 11, true);
      formatMovement(row.getCell(10), product.saving);
      formatMovement(row.getCell(11), product.percent);
      if (product.reviewText) row.getCell(16).fill = fill(colors.paleAmber);
    });
  }

  function notesSheet(book, data) {
    const {meta, config, stockNote, catalogFile, rules, sortLabel} = data;
    const sheet = addSheet(book, 'Nguồn & phạm vi', [28, 101], 0);
    heading(sheet, 2, 'Nguồn dữ liệu và phạm vi', 'Thông tin để đối chiếu bản triển khai');
    const filters = [
      config.category && 'Ngành hàng ' + config.category,
      config.brand && 'Hãng ' + config.brand,
      config.priceRange && priceName(meta) + ' ' + config.priceRange.label.toLocaleLowerCase('vi-VN'),
      config.q && 'Tìm ' + config.q,
      config.stock && 'Chỉ còn hàng',
      config.group && 'Gộp theo model',
      config.top && 'Top 20% theo ' + metricName(config),
      config.discountedOnly && 'Chỉ sản phẩm giảm giá',
    ].filter(Boolean).join('   •   ') || 'Toàn bộ phiên giá';
    const notes = [
      [priceDayLabel(meta), date(meta.day)],
      ['Cập nhật phiên (giờ VN)', meta.sessionTime || 'Chưa rõ'],
      ['File giá', meta.source],
      ['Giá so sánh', baseline(meta)],
      ['File hôm trước', meta.previous || '—'],
      ['Phạm vi xuất', filters],
      ['Thứ tự', sortLabel],
      ['Tồn kho', stockNote],
      ['Bảng mã model', catalogFile || '—'],
      ['Giá thực trả', meta.cash ? 'Giá file trừ khoản giảm tiền đọc được rõ ràng. Xem chi tiết khoản đã trừ và ưu đãi cần kiểm tra.' :
        'Dùng giá trong file theo cài đặt xuất.'],
      ['Ô trống', 'Chưa có giá hoặc tồn kho để đối chiếu. Số 0 cho biết giá trị bằng 0 trong dữ liệu.'],
      ['Quy tắc Top 20%', rules],
      ['Ghi chú phiên', meta.note],
    ];
    notes.forEach((values, index) => {
      const row = rowStyle(sheet, index + 4, values, [2]);
      row.height = Math.max(28, Math.min(150, wrappedHeight(values[1], 93)));
      row.getCell(1).font = font(colors.forest, 11, true);
    });
  }

  async function excel(data, columns) {
    const Excel = await loadExcel();
    const book = new Excel.Workbook();
    book.creator = 'GIASP';
    book.title = 'Bảng giá triển khai ' + date(data.meta.day);
    mainSheet(book, data);
    detailSheet(book, data, columns);
    notesSheet(book, data);
    return new Blob([await book.xlsx.writeBuffer()],
      {type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'});
  }

  window.DealExport = {money, percent, date, priceDayLabel, baseline, priceName, metricName, savingsLabel, stockLabel,
    reviewLabel, recommended, designCsv, excel};
})();
