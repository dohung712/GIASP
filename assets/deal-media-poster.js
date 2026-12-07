(function () {
  'use strict';

  const {box, text, rule, setText} = window.DealPoster.drawing;
  const {money, date} = window.DealExport;
  const width = 1080, height = 1350, edge = 56, right = width - edge, full = right - edge;
  const schemes = {
    gold: {dark: '#19160f', glow: '#302511', accent: '#ffdb47', paper: '#fff5cc',
      ink: '#241d0b', line: '#776332', muted: '#eee0a8', photo: '#fffae9'},
    blue: {dark: '#082449', glow: '#103e70', accent: '#ffdc55', paper: '#e4f2ff',
      ink: '#102d52', line: '#3c79b3', muted: '#c9e1fa', photo: '#ecf5ff'},
  };

  function fitted(ctx, value, x, y, size, limit, color) {
    setText(ctx, size, color, 700, 'left');
    const measured = ctx.measureText(value).width;
    text(ctx, value, x, y, {size: Math.min(size, Math.floor(size * limit / Math.max(1, measured))), color, weight: 700});
  }

  function titleLines(ctx, value, size, color) {
    setText(ctx, size, color, 700, 'left');
    const words = String(value || 'Sản phẩm').replace(/\s+/g, ' ').trim().split(' ');
    const lines = [];
    for (const word of words) {
      const last = lines.at(-1);
      if (last && ctx.measureText(last + ' ' + word).width <= full) lines[lines.length - 1] += ' ' + word;
      else lines.push(word);
    }
    if (lines.length === 2 && !lines[1].includes(' ')) {
      const first = lines[0].split(' ');
      const last = first.pop() + ' ' + lines[1];
      if (first.length && ctx.measureText(last).width <= full) return [first.join(' '), last];
    }
    return lines;
  }

  function drawTitle(ctx, name, photo, color) {
    let size = photo ? 55 : 76;
    let lines = titleLines(ctx, name, size, color);
    while (size > 36 && lines.length > 3) {
      size -= 3;
      lines = titleLines(ctx, name, size, color);
    }
    const visible = lines.slice(0, 3);
    if (lines.length > 3) visible[2] = lines.slice(2).join(' ');
    const lineHeight = size + 10;
    const top = (photo ? 208 : 273) - (visible.length * lineHeight) / 2;
    visible.forEach((line, index) => text(ctx, line, edge, top + index * lineHeight,
      {size, color, weight: 700, width: full}));
  }

  function background(ctx, theme) {
    ctx.fillStyle = theme.dark;
    ctx.fillRect(0, 0, width, height);
    ctx.fillStyle = theme.glow;
    ctx.beginPath();
    ctx.arc(1045, 220, 414, -Math.PI, Math.PI);
    ctx.fill();
    ctx.save();
    ctx.globalAlpha = 0.65;
    ctx.strokeStyle = theme.line;
    ctx.lineWidth = 2;
    for (const radius of [246, 302, 358, 414]) {
      ctx.beginPath();
      ctx.arc(1045, 220, radius, -Math.PI, Math.PI);
      ctx.stroke();
    }
    ctx.restore();
  }

  function photoPanel(ctx, photo, theme) {
    const y = 341, panelHeight = 398, inset = 16;
    box(ctx, edge, y, full, panelHeight, 25, theme.photo);
    const scale = Math.min((full - inset * 2) / photo.width, (panelHeight - inset * 2) / photo.height);
    const scaledWidth = photo.width * scale, scaledHeight = photo.height * scale;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(photo, edge + (full - scaledWidth) / 2, y + (panelHeight - scaledHeight) / 2, scaledWidth, scaledHeight);
  }

  function pricePanel(ctx, offer, theme, photo) {
    const y = photo ? 766 : 480, panelHeight = photo ? 330 : 463;
    const x = edge + 40, innerRight = right - 40;
    box(ctx, edge, y, full, panelHeight, 29, theme.paper);
    const label = offer.directDiscount ? 'GIÁ KHI CHỌN GIẢM TIỀN' : offer.saving ? 'GIÁ ƯU ĐÃI' : 'GIÁ BÁN';
    const hasDetails = Boolean(offer.listing || offer.directDiscount);
    const labelY = hasDetails ? y + 37 : y + (photo ? 65 : 105);
    text(ctx, label, x, labelY, {size: photo ? 23 : 26, color: theme.ink, weight: 700, width: full - 80});
    const priceY = labelY + (photo ? 40 : 76);
    fitted(ctx, money(offer.price), x, priceY, photo ? 90 : 112, full - 80, theme.ink);

    if (!hasDetails) return;
    const detailsY = photo ? y + 199 : y + 273;
    rule(ctx, x, innerRight, detailsY - 12, theme.line);
    if (offer.listing) {
      const label = 'Niêm yết';
      const old = money(offer.listing);
      text(ctx, label, x, detailsY + 14, {size: 25, color: theme.ink});
      const oldX = x + ctx.measureText(label).width + 12;
      text(ctx, old, oldX, detailsY + 14, {size: 25, color: theme.ink, width: 270});
      rule(ctx, oldX, oldX + Math.min(ctx.measureText(old).width, 270), detailsY + 29, theme.ink);

      const benefit = 'Tiết kiệm ' + money(offer.saving);
      setText(ctx, 25, theme.ink, 700, 'right');
      const pillWidth = Math.min(415, Math.ceil(ctx.measureText(benefit).width) + 38);
      box(ctx, innerRight - pillWidth, detailsY + 2, pillWidth, 51, 25, theme.accent);
      text(ctx, benefit, innerRight - 19, detailsY + 14,
        {size: 25, color: theme.ink, weight: 700, align: 'right', width: pillWidth - 38});
    }
    if (offer.directDiscount) {
      text(ctx, 'Đã gồm ' + money(offer.directDiscount) + ' giảm tiền trực tiếp.', x,
        detailsY + (offer.listing ? 71 : 17), {size: 24, color: theme.ink, width: full - 80});
    }
  }

  function render(canvas, row, metadata, {photo, store, theme: scheme}) {
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    const theme = schemes[scheme] || schemes.gold;
    background(ctx, theme);
    const name = store || row.brand;
    if (name) {
      box(ctx, edge, 67, 14, 14, 7, theme.accent);
      text(ctx, name, edge + 28, 58, {size: 27, color: '#ffffff', weight: 700, width: 530});
    }
    const dateLabel = metadata.fileDay ? 'Áp dụng ' + date(metadata.fileDay) :
      metadata.importDay ? 'Cập nhật giá ' + date(metadata.importDay) : '';
    if (dateLabel) text(ctx, dateLabel, right, 59, {size: 25, color: theme.muted, align: 'right', width: 350});
    rule(ctx, edge, right, 109, theme.line);
    drawTitle(ctx, row.name, Boolean(photo), '#ffffff');
    if (photo) photoPanel(ctx, photo, theme);
    pricePanel(ctx, row.offer, theme, Boolean(photo));

    const actionY = photo ? 1140 : 1063;
    box(ctx, edge, actionY, full, 82, 18, theme.accent);
    text(ctx, 'Nhắn tin để được tư vấn', edge + 32, actionY + 20, {size: 36, weight: 700, color: theme.ink, width: 790});
    text(ctx, '→', right - 30, actionY + 18, {size: 40, weight: 700, color: theme.ink, align: 'right'});
    text(ctx, 'Liên hệ để xác nhận giá và điều kiện áp dụng.', edge, actionY + 112,
      {size: 24, color: theme.muted, width: full});
    return canvas;
  }

  window.DealMediaPoster = {render};
})();
