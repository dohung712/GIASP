(function () {
  'use strict';

  const {money, date, baseline, priceDayLabel, priceName, stockLabel, savingsLabel} = window.DealExport;
  const palette = {
    paper: '#edf2ed',
    white: '#ffffff',
    night: '#102d24',
    ink: '#18382b',
    subtle: '#52675c',
    line: '#d3e0d6',
    mist: '#f1f7f0',
    lime: '#d8f1ad',
    green: '#12633e',
    mint: '#e0f3e8',
    amber: '#78471a',
    cream: '#ffeed8',
  };
  const fontFamily = 'Inter, Arial, sans-serif';
  const canvasWidth = 1080;
  const margin = 54;
  const cardWidth = canvasWidth - 2 * margin;
  const left = margin + 32;
  const right = canvasWidth - left;

  function box(ctx, x, y, width, height, radius, fill, stroke) {
    ctx.beginPath();
    ctx.moveTo(x + radius, y);
    ctx.arcTo(x + width, y, x + width, y + height, radius);
    ctx.arcTo(x + width, y + height, x, y + height, radius);
    ctx.arcTo(x, y + height, x, y, radius);
    ctx.arcTo(x, y, x + width, y, radius);
    ctx.closePath();
    ctx.fillStyle = fill;
    ctx.fill();
    if (stroke) {
      ctx.strokeStyle = stroke;
      ctx.lineWidth = 1.5;
      ctx.stroke();
    }
  }

  function setText(ctx, size, color, weight, align) {
    ctx.fillStyle = color;
    ctx.font = weight + ' ' + size + 'px ' + fontFamily;
    ctx.textBaseline = 'top';
    ctx.textAlign = align;
  }

  function shorten(ctx, text, width) {
    if (ctx.measureText(text).width <= width) return text;
    const chars = Array.from(text);
    while (chars.length && ctx.measureText(chars.join('') + '…').width > width) chars.pop();
    return chars.join('').trimEnd() + '…';
  }

  function text(ctx, value, x, y, options = {}) {
    const {size = 24, color = palette.ink, weight = 400, align = 'left', width = Infinity} = options;
    setText(ctx, size, color, weight, align);
    ctx.fillText(shorten(ctx, String(value), width), x, y);
  }

  function productName(ctx, value, y, featured) {
    const size = featured ? 43 : 32;
    const lineHeight = size + 4;
    const name = String(value ?? '').replace(/\s+/g, ' ').trim();
    const words = name.split(' ');
    const width = right - left;
    setText(ctx, size, palette.ink, 700, 'left');
    let first = words.shift() || '';
    while (words.length && ctx.measureText(first + ' ' + words[0]).width <= width) first += ' ' + words.shift();
    ctx.fillText(shorten(ctx, first, width), left, y);
    if (words.length) ctx.fillText(shorten(ctx, words.join(' '), width), left, y + lineHeight);
  }

  function rule(ctx, x1, x2, y, color = palette.line) {
    ctx.beginPath();
    ctx.moveTo(x1, y + 0.5);
    ctx.lineTo(x2, y + 0.5);
    ctx.strokeStyle = color;
    ctx.lineWidth = 1;
    ctx.stroke();
  }

  function pill(ctx, label, y, fill, color) {
    setText(ctx, 26, color, 700, 'right');
    const width = Math.ceil(ctx.measureText(label).width) + 38;
    box(ctx, right - width, y, width, 47, 23, fill);
    text(ctx, label, right - 19, y + 10, {size: 26, color, weight: 700, align: 'right'});
  }

  function header(ctx, meta, title) {
    const gradient = ctx.createLinearGradient(0, 0, canvasWidth, 290);
    gradient.addColorStop(0, palette.night);
    gradient.addColorStop(1, '#254e3a');
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, canvasWidth, 264);
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, 0, canvasWidth, 264);
    ctx.clip();
    for (const radius of [118, 158, 198]) {
      ctx.beginPath();
      ctx.arc(1010, 220, radius, 0, Math.PI * 2);
      ctx.strokeStyle = '#45694f';
      ctx.lineWidth = 1.5;
      ctx.stroke();
    }
    ctx.restore();

    box(ctx, margin, 52, 12, 12, 6, palette.lime);
    text(ctx, 'GIASP', margin + 26, 45, {size: 25, weight: 700, color: '#f6fff3'});
    text(ctx, 'TRIỂN KHAI NỘI BỘ', margin + 129, 48, {size: 20, weight: 600, color: '#c0dcc8'});
    text(ctx, priceDayLabel(meta) + ' ' + date(meta.day), canvasWidth - margin, 35,
      {size: 26, weight: 700, color: '#f6fff3', align: 'right', width: 600});
    text(ctx, 'Cập nhật phiên ' + (meta.sessionTime ? meta.sessionTime + ' (giờ VN)' : 'chưa rõ'), canvasWidth - margin, 72,
      {size: 21, color: '#c0dcc8', align: 'right', width: 600});
    text(ctx, title, margin, 101, {size: 68, weight: 700, color: '#ffffff', width: cardWidth});
    text(ctx, 'So với ' + baseline(meta).toLocaleLowerCase('vi-VN'), margin, 202,
      {size: 26, color: '#d6ebda'});
    ctx.fillStyle = palette.lime;
    ctx.fillRect(0, 261, canvasWidth, 3);
  }

  function productCard(ctx, row, meta, y, height, featured, single) {
    const hasDiscount = row.saving > 0;
    const moveLabel = savingsLabel(row);
    const priceY = y + (featured ? 174 : 150);
    const detailsY = y + (featured ? 253 : 210);

    box(ctx, margin, y, cardWidth, height, 25, featured ? '#fcfef9' : palette.white, palette.line);
    text(ctx, row.brand || 'Sản phẩm', left, y + 23, {size: 22, weight: 700, color: palette.green, width: 540});
    text(ctx, 'Mã ' + row.ma + (row.variants > 1 ? '  ·  ' + row.variants + ' biến thể' : ''),
      right, y + 23, {size: 21, color: palette.subtle, align: 'right', width: 380});
    productName(ctx, row.name, y + 56, featured);

    text(ctx, priceName(meta).toLocaleUpperCase('vi-VN'), left, priceY - 21,
      {size: 16, weight: 700, color: palette.green});
    text(ctx, money(row.finalPrice), left, priceY, {size: featured ? 61 : 47, weight: 700, width: 570});
    pill(ctx, moveLabel, priceY + (featured ? 7 : 0),
      hasDiscount ? palette.mint : row.saving < 0 ? palette.cream : palette.mist,
      hasDiscount ? palette.green : row.saving < 0 ? palette.amber : palette.subtle);

    text(ctx, baseline(meta) + '  ' + money(row.baseline), left, detailsY,
      {size: 25, color: palette.subtle, width: 520});
    if (Number.isFinite(row.saving) && row.saving !== 0) {
      text(ctx, (hasDiscount ? 'Tiết kiệm ' : 'Tăng ') + money(Math.abs(row.saving)), right, detailsY,
        {size: 24, weight: 600, align: 'right', color: hasDiscount ? palette.green : palette.amber, width: 374});
    }

    const noteY = y + (featured ? 299 : 242);
    text(ctx, stockLabel(row), left, noteY, {size: 21, color: palette.subtle, width: 500});
    if (row.review?.length) {
      text(ctx, 'Xem điều kiện ưu đãi trong Excel', right, noteY,
        {size: 21, weight: 600, align: 'right', color: palette.amber, width: 385});
    }

    if (single) {
      rule(ctx, left, right, y + 357);
      text(ctx, 'GIÁ TRONG FILE', left, y + 382, {size: 20, weight: 600, color: palette.subtle});
      text(ctx, money(row.filePrice), left, y + 417, {size: 34, weight: 700, width: 435});
      text(ctx, 'GIẢM THÊM ĐÃ TÍNH', left + 455, y + 382, {size: 20, weight: 600, color: palette.subtle});
      text(ctx, money(row.deduction), left + 455, y + 417, {size: 34, weight: 700, width: 435});
    }
  }

  function render(canvas, rows, meta, {featured, page, pages, top}) {
    const single = rows.length === 1;
    const posterHeight = single ? 960 : rows.length === 2 ? 1080 : 1350;
    canvas.width = canvasWidth;
    canvas.height = posterHeight;
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = palette.paper;
    ctx.fillRect(0, 0, canvasWidth, posterHeight);
    header(ctx, meta, featured ? 'Deal nổi bật' : top ? 'Top 20% deal' : 'Bảng giá triển khai');

    let y = 286;
    for (const [index, row] of rows.entries()) {
      const lead = index === 0;
      const height = single ? 488 : lead ? 342 : 274;
      productCard(ctx, row, meta, y, height, lead, single);
      y += height + 16;
    }

    const footerY = posterHeight - 105;
    rule(ctx, margin, canvasWidth - margin, footerY - 12);
    text(ctx, priceName(meta) + (meta.cash ? ' theo khoản giảm tiền đã đọc từ file.' : ' theo bảng giá đã tải.'), margin, footerY,
      {size: 23, color: palette.subtle, width: 810});
    text(ctx, 'Tồn kho và ưu đãi có điều kiện xem trong Excel.', margin, footerY + 34,
      {size: 23, color: palette.subtle, width: 810});
    text(ctx, page + ' / ' + pages, canvasWidth - margin, footerY + 16, {size: 24, color: palette.ink, weight: 700, align: 'right'});
    return canvas;
  }

  window.DealPoster = {render, pageSize: 3, drawing: {box, text, rule, setText}};
})();
