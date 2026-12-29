(function (global) {
const { BODY_FONT_FAMILY, waitForFont } = global.PosterFonts;
const { drawCanvasGradient, getContrastingTextColor } = global.PosterPalettes;

// Subtle reusable noise canvas for film grain overlay
let cachedGrainCanvas = null;
function getGrainCanvas() {
  if (cachedGrainCanvas) return cachedGrainCanvas;
  const c = document.createElement('canvas');
  c.width = 240;
  c.height = 240;
  const gctx = c.getContext('2d');
  const img = gctx.createImageData(c.width, c.height);
  for (let i = 0; i < img.data.length; i += 4) {
    const v = Math.floor(Math.random() * 255);
    img.data[i] = v;
    img.data[i + 1] = v;
    img.data[i + 2] = v;
    img.data[i + 3] = 22;
  }
  gctx.putImageData(img, 0, 0);
  cachedGrainCanvas = c;
  return c;
}

function drawRoundedRect(ctx, x, y, w, h, r) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

function drawImageCover(ctx, img, x, y, w, h, focusY = 0.5, focusX = 0.5, zoom = 1) {
  const safeZoom = Math.max(1, Math.min(3, zoom || 1));
  const imgRatio = img.naturalWidth / img.naturalHeight;
  const boxRatio = w / h;
  let baseW = img.naturalWidth;
  let baseH = img.naturalHeight;
  if (imgRatio > boxRatio) {
    baseW = img.naturalHeight * boxRatio;
  } else {
    baseH = img.naturalWidth / boxRatio;
  }
  const sw = baseW / safeZoom;
  const sh = baseH / safeZoom;
  const maxSx = Math.max(0, img.naturalWidth - sw);
  const maxSy = Math.max(0, img.naturalHeight - sh);
  const sx = maxSx * Math.max(0, Math.min(1, focusX));
  const sy = maxSy * Math.max(0, Math.min(1, focusY));
  ctx.drawImage(img, sx, sy, sw, sh, x, y, w, h);
}

// Draw text with custom letter-spacing (supports center or left align)
function drawSpacedText(ctx, text, x, y, letterSpacingPx, align = 'center') {
  if (!letterSpacingPx || letterSpacingPx === 0) {
    ctx.textAlign = align;
    ctx.fillText(text, x, y);
    return;
  }
  const chars = Array.from(text);
  const widths = chars.map((ch) => ctx.measureText(ch).width);
  const totalWidth = widths.reduce((a, b) => a + b, 0) + letterSpacingPx * Math.max(0, chars.length - 1);

  let cursorX = x;
  if (align === 'center') cursorX = x - totalWidth / 2;
  else if (align === 'right') cursorX = x - totalWidth;

  ctx.textAlign = 'left';
  chars.forEach((ch, i) => {
    ctx.fillText(ch, cursorX, y);
    cursorX += widths[i] + letterSpacingPx;
  });
}

function measureSpacedText(ctx, text, letterSpacingPx) {
  const chars = Array.from(text);
  const base = ctx.measureText(text).width;
  return base + letterSpacingPx * Math.max(0, chars.length - 1);
}

// Wrap text cleanly without chopping off mid-sentence with ellipsis when possible
function wrapLines(ctx, text, maxWidth, maxLines = 6, allowEllipsis = true) {
  const words = (text || '').trim().split(/\s+/).filter(Boolean);
  if (!words.length) return [];
  const lines = [];
  let current = '';

  for (let i = 0; i < words.length; i++) {
    const word = words[i];
    const test = current ? `${current} ${word}` : word;
    if (ctx.measureText(test).width <= maxWidth) {
      current = test;
    } else {
      if (current) lines.push(current);
      if (allowEllipsis && lines.length === maxLines - 1) {
        const rest = [word, ...words.slice(i + 1)].join(' ');
        let finalLine = rest;
        while (ctx.measureText(finalLine).width > maxWidth && finalLine.length > 3) {
          finalLine = finalLine.slice(0, -1);
        }
        if (finalLine !== rest) {
          finalLine = finalLine.replace(/[\s,.;:\-]+$/, '') + '…';
        }
        lines.push(finalLine);
        return lines;
      }
      current = word;
    }
  }
  if (current) lines.push(current);
  return allowEllipsis ? lines.slice(0, maxLines) : lines;
}

// Dynamically fit title size to available width (supports 1 or 2 lines gracefully)
function computeTitleLayout(ctx, rawTitle, font, maxWidth, baseSize, maxLines = 2) {
  const text = font.uppercase ? rawTitle.toUpperCase() : rawTitle;
  const words = text.trim().split(/\s+/).filter(Boolean);
  if (!words.length) return { lines: ['UNTITLED'], size: baseSize, spacing: 0 };

  let size = baseSize;
  const minSize = Math.round(baseSize * 0.48);

  while (size >= minSize) {
    const weightPrefix = font.style === 'italic' ? 'italic ' : '';
    ctx.font = `${weightPrefix}${font.weight} ${size}px "${font.family}", Georgia, serif`;
    const spacing = Math.round(size * (font.letterSpacing || 0));

    if (measureSpacedText(ctx, text, spacing) <= maxWidth) {
      return { lines: [text], size, spacing };
    }

    // Try 2-line split when longer than 1 word
    if (maxLines >= 2 && words.length >= 2) {
      let bestSplit = null;
      let bestDiff = Infinity;
      for (let i = 1; i < words.length; i++) {
        const l1 = words.slice(0, i).join(' ');
        const l2 = words.slice(i).join(' ');
        const w1 = measureSpacedText(ctx, l1, spacing);
        const w2 = measureSpacedText(ctx, l2, spacing);
        if (w1 <= maxWidth && w2 <= maxWidth) {
          const diff = Math.abs(w1 - w2);
          if (diff < bestDiff) {
            bestDiff = diff;
            bestSplit = [l1, l2];
          }
        }
      }
      if (bestSplit) {
        return { lines: bestSplit, size, spacing };
      }
    }
    size -= 3;
  }

  return {
    lines: [text],
    size: minSize,
    spacing: Math.round(minSize * (font.letterSpacing || 0))
  };
}

async function renderPosterToCanvas(canvas, state) {
  const {
    width = 1200,
    height = 1800,
    image,
    title = 'YOUR TITLE',
    originalTitle = '',
    year = '',
    director = '',
    directorLabel = 'DIRECTED BY',
    description = '',
    font,
    paletteColors = ['#14181C', '#2B3540', '#6C8094'],
    gradientStyle = 'linear',
    gradientAngle = 155,
    layout = 'framed',
    focusX = 0.5,
    focusY = 0.5,
    zoom = 1,
    grain = false,
    showColorBar = false,
    genres = [],
    showRating = false,
    rating = 4.5,
    vignette = false,
    quoteMode = false
  } = state;

  await waitForFont(font);
  // Ensure complex-script fonts finish loading so Devanagari / JP / KR render crisply
  if (originalTitle && originalTitle.trim() && document.fonts && document.fonts.load) {
    const loads = [];
    if (/[\u0900-\u097F]/.test(originalTitle)) loads.push(document.fonts.load('500 28px "Noto Sans Devanagari"', originalTitle));
    if (/[\u3040-\u9FFF]/.test(originalTitle)) loads.push(document.fonts.load('500 28px "Noto Sans JP"', originalTitle));
    if (/[\uAC00-\uD7AF]/.test(originalTitle)) loads.push(document.fonts.load('500 28px "Noto Sans KR"', originalTitle));
    if (loads.length) {
      await Promise.race([Promise.all(loads).catch(() => {}), new Promise((r) => setTimeout(r, 1500))]);
    }
  }

  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');

  // 1. Background gradient
  drawCanvasGradient(ctx, width, height, paletteColors, gradientStyle, gradientAngle);

  // Automatic readable ink color based on gradient luminance (Polaroid uses warm paper card!)
  const sampleForInk = layout === 'fade' ? [paletteColors[0], paletteColors[1] || paletteColors[0]] : paletteColors;
  let ink = getContrastingTextColor(sampleForInk);
  let isDarkBg = ink === '#F5F6F8';
  let mutedInk = isDarkBg ? 'rgba(245, 246, 248, 0.72)' : 'rgba(16, 18, 22, 0.68)';
  let subtleLine = isDarkBg ? 'rgba(245, 246, 248, 0.22)' : 'rgba(16, 18, 22, 0.18)';
  const wmInk = ink;

  const padX = Math.round(width * 0.08);
  const contentW = width - padX * 2;
  const scale = width / 1200;
  const aspect = height / width; // 1.0 (1:1), 1.25 (4:5), 1.5 (2:3)
  const isSquare = aspect <= 1.1;
  const isPortrait45 = aspect > 1.1 && aspect < 1.38;
  const vScale = Math.min(scale, height / 1500);

  // Helper: draw color palette bar centered at the top (adapts to every aspect ratio)
  const drawTopPaletteBar = (centerY) => {
    if (!showColorBar || paletteColors.length < 2) return 0;
    const cols = paletteColors.slice(0, 4);
    const barH = Math.max(6, Math.round(10 * vScale));
    const swW = Math.round((isSquare ? 44 : 52) * scale);
    const gap = Math.round(10 * scale);
    const totalW = cols.length * swW + (cols.length - 1) * gap;
    const startX = (width - totalW) / 2;
    const topY = centerY - barH / 2;

    // Subtle backing pill in fade mode so swatches stay crisp over bright images
    if (layout === 'fade') {
      ctx.save();
      drawRoundedRect(
        ctx,
        startX - Math.round(12 * scale),
        topY - Math.round(8 * vScale),
        totalW + Math.round(24 * scale),
        barH + Math.round(16 * vScale),
        Math.round(10 * vScale)
      );
      ctx.fillStyle = 'rgba(0, 0, 0, 0.34)';
      ctx.fill();
      ctx.restore();
    }

    cols.forEach((col, i) => {
      ctx.save();
      drawRoundedRect(ctx, startX + i * (swW + gap), topY, swW, barH, Math.round(3 * vScale));
      ctx.fillStyle = col;
      ctx.fill();
      ctx.strokeStyle = isDarkBg ? 'rgba(255,255,255,0.22)' : 'rgba(0,0,0,0.18)';
      ctx.lineWidth = Math.max(1, 1.2 * vScale);
      ctx.stroke();
      ctx.restore();
    });
    return barH;
  };

  let textStartY = 0;

  if (layout === 'framed') {
    // Classic gallery framed image with ambient shadow
    const topBarCenterY = showColorBar && paletteColors.length >= 2 ? Math.round(height * (isSquare ? 0.036 : 0.034)) : 0;
    const imgTop = showColorBar && paletteColors.length >= 2
      ? Math.round(height * (isSquare ? 0.068 : 0.064))
      : Math.round(height * 0.055);
    const imgH = Math.round(height * (isSquare ? 0.49 : isPortrait45 ? 0.54 : 0.57));
    const cornerR = Math.round(18 * scale);

    if (showColorBar && paletteColors.length >= 2) {
      drawTopPaletteBar(topBarCenterY);
    }

    ctx.save();
    ctx.shadowColor = vignette ? hexToRgba(paletteColors[2] || paletteColors[1] || '#00E054', 0.45) : 'rgba(0, 0, 0, 0.42)';
    ctx.shadowBlur = Math.round((vignette ? 74 : 52) * scale);
    ctx.shadowOffsetY = Math.round(24 * scale);
    drawRoundedRect(ctx, padX, imgTop, contentW, imgH, cornerR);
    ctx.fillStyle = '#0D1014';
    ctx.fill();
    ctx.restore();

    ctx.save();
    drawRoundedRect(ctx, padX, imgTop, contentW, imgH, cornerR);
    ctx.clip();
    if (image) {
      drawImageCover(ctx, image, padX, imgTop, contentW, imgH, focusY, focusX, zoom);
      if (vignette) {
        const vg = ctx.createRadialGradient(
          padX + contentW / 2,
          imgTop + imgH / 2,
          Math.min(contentW, imgH) * 0.28,
          padX + contentW / 2,
          imgTop + imgH / 2,
          Math.max(contentW, imgH) * 0.68
        );
        vg.addColorStop(0, 'rgba(0,0,0,0)');
        vg.addColorStop(1, 'rgba(0,0,0,0.46)');
        ctx.fillStyle = vg;
        ctx.fillRect(padX, imgTop, contentW, imgH);
      }
    } else {
      ctx.fillStyle = 'rgba(0,0,0,0.28)';
      ctx.fillRect(padX, imgTop, contentW, imgH);
    }
    ctx.restore();

    // Subtle crisp inner frame border
    ctx.save();
    drawRoundedRect(ctx, padX, imgTop, contentW, imgH, cornerR);
    ctx.strokeStyle = isDarkBg ? 'rgba(255,255,255,0.14)' : 'rgba(0,0,0,0.12)';
    ctx.lineWidth = Math.max(1.5, 2 * scale);
    ctx.stroke();
    ctx.restore();

    textStartY = imgTop + imgH + Math.round(height * (isSquare ? 0.042 : 0.048));
  } else if (layout === 'fade') {
    // Full-bleed hero image fading seamlessly into the gradient backdrop
    const imgH = Math.round(height * (isSquare ? 0.58 : isPortrait45 ? 0.62 : 0.66));
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, 0, width, imgH);
    ctx.clip();
    if (image) {
      drawImageCover(ctx, image, 0, 0, width, imgH, focusY, focusX, zoom);
    }
    ctx.restore();

    // Top color palette bar centered over hero image
    if (showColorBar && paletteColors.length >= 2) {
      drawTopPaletteBar(Math.round(height * (isSquare ? 0.042 : 0.036)));
    }

    // Smooth atmospheric dissolve into primary dark/base gradient tone
    const fadeColor = paletteColors[0] || '#14181C';
    const fadeGrad = ctx.createLinearGradient(0, imgH * 0.42, 0, imgH + Math.round(height * 0.03));
    fadeGrad.addColorStop(0, 'rgba(0,0,0,0)');
    fadeGrad.addColorStop(0.68, hexToRgba(fadeColor, 0.72));
    fadeGrad.addColorStop(1, fadeColor);
    ctx.fillStyle = fadeGrad;
    ctx.fillRect(0, imgH * 0.4, width, imgH * 0.68);

    // Fill lower canvas cleanly with gradient continuation
    const lowerGrad = ctx.createLinearGradient(0, imgH, 0, height);
    lowerGrad.addColorStop(0, fadeColor);
    lowerGrad.addColorStop(1, paletteColors[1] || fadeColor);
    ctx.fillStyle = lowerGrad;
    ctx.fillRect(0, imgH - 2, width, height - imgH + 2);

    textStartY = Math.round(height * (isSquare ? 0.56 : isPortrait45 ? 0.60 : 0.635));
  } else if (layout === 'editorial') {
    // Minimalist Editorial (A24 / Criterion vibe)
    const inset = Math.round(Math.min(width, height) * 0.05);
    ctx.save();
    ctx.strokeStyle = subtleLine;
    ctx.lineWidth = Math.max(1.5, 2 * scale);
    ctx.strokeRect(inset, inset, width - inset * 2, height - inset * 2);
    ctx.restore();

    const imgX = inset + Math.round(width * 0.025);
    const imgW = width - imgX * 2;
    const topBarOffset = showColorBar && paletteColors.length >= 2 ? Math.round(height * 0.042) : 0;
    if (showColorBar && paletteColors.length >= 2) {
      drawTopPaletteBar(inset + Math.round(height * 0.026));
    }
    const imgTop = inset + Math.round(height * 0.02) + topBarOffset;
    const imgH = Math.round(height * (isSquare ? 0.45 : isPortrait45 ? 0.50 : 0.54));

    ctx.save();
    ctx.beginPath();
    ctx.rect(imgX, imgTop, imgW, imgH);
    ctx.clip();
    if (image) {
      drawImageCover(ctx, image, imgX, imgTop, imgW, imgH, focusY, focusX, zoom);
    }
    ctx.restore();

    textStartY = imgTop + imgH + Math.round(height * (isSquare ? 0.036 : 0.042));
  } else if (layout === 'polaroid') {
    // Classic Polaroid instant-film card floating on gradient backdrop
    const cardPadX = Math.round(width * 0.075);
    const cardTop = showColorBar && paletteColors.length >= 2
      ? Math.round(height * (isSquare ? 0.068 : 0.064))
      : Math.round(height * 0.05);
    const cardBottom = height - Math.round(height * (isSquare ? 0.068 : 0.064));
    const cardW = width - cardPadX * 2;
    const cardH = cardBottom - cardTop;

    if (showColorBar && paletteColors.length >= 2) {
      drawTopPaletteBar(Math.round(height * (isSquare ? 0.034 : 0.032)));
    }

    ctx.save();
    ctx.shadowColor = 'rgba(0, 0, 0, 0.36)';
    ctx.shadowBlur = Math.round(48 * scale);
    ctx.shadowOffsetY = Math.round(22 * scale);
    drawRoundedRect(ctx, cardPadX, cardTop, cardW, cardH, Math.round(12 * scale));
    ctx.fillStyle = '#F4F1EA';
    ctx.fill();
    ctx.restore();

    const innerPad = Math.round(width * 0.04);
    const imgX = cardPadX + innerPad;
    const imgY = cardTop + innerPad;
    const imgW = cardW - innerPad * 2;
    const imgH = Math.round(cardH * (isSquare ? 0.56 : isPortrait45 ? 0.59 : 0.61));

    ctx.save();
    drawRoundedRect(ctx, imgX, imgY, imgW, imgH, Math.round(6 * scale));
    ctx.clip();
    if (image) {
      drawImageCover(ctx, image, imgX, imgY, imgW, imgH, focusY, focusX, zoom);
    }
    ctx.restore();

    // Switch text colors to dark charcoal on the cream Polaroid chin
    ink = '#17191C';
    isDarkBg = false;
    mutedInk = 'rgba(23, 25, 28, 0.66)';
    subtleLine = 'rgba(23, 25, 28, 0.16)';
    textStartY = imgY + imgH + Math.round(height * (isSquare ? 0.028 : 0.034));
  } else if (layout === 'noirstrip') {
    // Widescreen cinema strip with subtle letterbox bars
    const topBarCenterY = showColorBar && paletteColors.length >= 2 ? Math.round(height * 0.032) : 0;
    if (showColorBar && paletteColors.length >= 2) {
      drawTopPaletteBar(topBarCenterY);
    }
    const stripTop = showColorBar && paletteColors.length >= 2
      ? Math.round(height * (isSquare ? 0.072 : 0.08))
      : Math.round(height * 0.06);
    const barThickness = Math.round(height * (isSquare ? 0.022 : 0.026));
    const imgH = Math.round(height * (isSquare ? 0.43 : isPortrait45 ? 0.46 : 0.48));

    // Top & bottom cinema letterbox bars
    ctx.fillStyle = '#090B0E';
    ctx.fillRect(0, stripTop, width, barThickness);
    ctx.fillRect(0, stripTop + barThickness + imgH, width, barThickness);

    ctx.save();
    ctx.beginPath();
    ctx.rect(0, stripTop + barThickness, width, imgH);
    ctx.clip();
    if (image) {
      drawImageCover(ctx, image, 0, stripTop + barThickness, width, imgH, focusY, focusX, zoom);
    }
    ctx.restore();

    textStartY = stripTop + barThickness * 2 + imgH + Math.round(height * (isSquare ? 0.04 : 0.05));
  } else if (layout === 'criterion') {
    // Classic Criterion / Art-House double hairline gallery poster
    const outerInset = Math.round(Math.min(width, height) * 0.036);
    const innerInset = outerInset + Math.round(Math.min(width, height) * 0.012);

    ctx.save();
    ctx.strokeStyle = subtleLine;
    ctx.lineWidth = Math.max(1.5, 2 * vScale);
    ctx.strokeRect(outerInset, outerInset, width - outerInset * 2, height - outerInset * 2);
    ctx.globalAlpha = 0.55;
    ctx.lineWidth = Math.max(1, 1.2 * vScale);
    ctx.strokeRect(innerInset, innerInset, width - innerInset * 2, height - innerInset * 2);
    ctx.restore();

    const topBarY = innerInset + Math.round(height * (isSquare ? 0.028 : 0.026));
    if (showColorBar && paletteColors.length >= 2) {
      drawTopPaletteBar(topBarY);
    }

    const imgX = innerInset + Math.round(width * 0.045);
    const imgW = width - imgX * 2;
    const imgTop = innerInset + Math.round(height * (showColorBar && paletteColors.length >= 2 ? 0.062 : 0.032));
    const imgH = Math.round(height * (isSquare ? 0.44 : isPortrait45 ? 0.49 : 0.53));

    ctx.save();
    ctx.shadowColor = 'rgba(0, 0, 0, 0.34)';
    ctx.shadowBlur = Math.round(36 * scale);
    ctx.shadowOffsetY = Math.round(14 * scale);
    ctx.fillStyle = '#0D1014';
    ctx.fillRect(imgX, imgTop, imgW, imgH);
    ctx.restore();

    ctx.save();
    ctx.beginPath();
    ctx.rect(imgX, imgTop, imgW, imgH);
    ctx.clip();
    if (image) {
      drawImageCover(ctx, image, imgX, imgTop, imgW, imgH, focusY, focusX, zoom);
    }
    ctx.restore();

    // Subtle crisp border hugging the artwork
    ctx.save();
    ctx.strokeStyle = isDarkBg ? 'rgba(255,255,255,0.18)' : 'rgba(0,0,0,0.16)';
    ctx.lineWidth = Math.max(1, 1.5 * vScale);
    ctx.strokeRect(imgX, imgTop, imgW, imgH);
    ctx.restore();

    textStartY = imgTop + imgH + Math.round(height * (isSquare ? 0.034 : 0.042));
  }

  // Reserve dedicated bottom zone for the AKSHAY PATGAR watermark so NOTHING ever overlaps it
  const wmSize = Math.max(12, Math.round(18 * vScale));
  const wmY = height - Math.round(height * (isSquare ? 0.034 : 0.03));
  const textMaxBottom = layout === 'polaroid'
    ? height - Math.round(height * (isSquare ? 0.082 : 0.078))
    : wmY - wmSize - Math.round(height * (isSquare ? 0.026 : 0.022));
  const totalTextBudget = Math.max(Math.round(120 * vScale), textMaxBottom - textStartY);

  const align = layout === 'editorial' ? 'left' : 'center';
  const anchorX = layout === 'editorial' ? padX : width / 2;

  // Title typography — capped proportionally to available vertical space so 2-line titles never crowd the footer
  const rawBaseTitleSize = Math.round((layout === 'editorial' ? 84 : 92) * (isSquare ? 0.72 * scale : isPortrait45 ? 0.86 * scale : scale));
  const maxTitleSizeByBudget = description && description.trim()
    ? Math.round(totalTextBudget * 0.25)
    : Math.round(totalTextBudget * 0.34);
  const baseTitleSize = Math.min(rawBaseTitleSize, Math.max(Math.round(38 * scale), maxTitleSizeByBudget));

  const titleInfo = computeTitleLayout(
    ctx,
    title || 'UNTITLED',
    font,
    contentW * (layout === 'editorial' ? 0.96 : 0.94),
    baseTitleSize,
    2
  );

  const weightPrefix = font.style === 'italic' ? 'italic ' : '';
  ctx.font = `${weightPrefix}${font.weight} ${titleInfo.size}px "${font.family}", Georgia, serif`;
  ctx.fillStyle = ink;
  ctx.textBaseline = 'top';

  const lineHeight = Math.round(titleInfo.size * 1.08);
  let cursorY = textStartY;
  titleInfo.lines.forEach((line) => {
    drawSpacedText(ctx, line, anchorX, cursorY, titleInfo.spacing, align);
    cursorY += lineHeight;
  });

  // Optional Original Language Title below English title (native shaping for Devanagari, Arabic, CJK, etc.)
  if (originalTitle && originalTitle.trim() && originalTitle.trim().toLowerCase() !== (title || '').trim().toLowerCase()) {
    const origText = originalTitle.trim();
    const isComplexScript = /[\u0900-\u0DFF\u0600-\u06FF\u0E00-\u0E7F\u3000-\u9FFF\uAC00-\uD7AF]/.test(origText);
    const origSize = Math.max(15, Math.round(titleInfo.size * (isComplexScript ? 0.38 : 0.34)));
    ctx.save();
    ctx.font = `500 ${origSize}px "Noto Sans Devanagari", "Noto Sans JP", "Noto Sans KR", "${BODY_FONT_FAMILY}", system-ui, sans-serif`;
    ctx.fillStyle = mutedInk;
    ctx.textAlign = align;
    ctx.textBaseline = 'top';
    cursorY += Math.round(8 * vScale);
    if (isComplexScript) {
      // NEVER split complex scripts character-by-character so conjuncts/matras stay intact!
      ctx.fillText(origText, anchorX, cursorY);
    } else {
      drawSpacedText(ctx, origText, anchorX, cursorY, Math.round(1.4 * vScale), align);
    }
    cursorY += Math.round(origSize * 1.24);
    ctx.restore();
  }

  // Gap + subtle horizontal rule
  cursorY += Math.round(16 * vScale);

  ctx.save();
  ctx.strokeStyle = subtleLine;
  ctx.lineWidth = Math.max(1, 2 * vScale);
  const ruleW = layout === 'editorial' ? contentW : Math.round(width * 0.14);
  const ruleX = layout === 'editorial' ? padX : width / 2 - ruleW / 2;
  ctx.beginPath();
  ctx.moveTo(ruleX, cursorY);
  ctx.lineTo(ruleX + ruleW, cursorY);
  ctx.stroke();
  ctx.restore();

  cursorY += Math.round(20 * vScale);

  // Year badge + Director line
  const metaParts = [];
  if (year) metaParts.push(year.trim());
  if (director) metaParts.push(`${directorLabel.toUpperCase()} ${director.toUpperCase()}`);
  const metaText = metaParts.join('   •   ');

  if (metaText) {
    const metaSize = Math.max(13, Math.round(22 * vScale));
    ctx.font = `600 ${metaSize}px "${BODY_FONT_FAMILY}", system-ui, sans-serif`;
    ctx.fillStyle = mutedInk;
    // Shrink meta line slightly if very long on narrow widths
    let spacing = Math.round(2.8 * vScale);
    let activeMetaSize = metaSize;
    while (measureSpacedText(ctx, metaText, spacing) > contentW * 0.96 && activeMetaSize > 12) {
      activeMetaSize -= 1;
      spacing = Math.max(1, spacing - 0.3);
      ctx.font = `600 ${activeMetaSize}px "${BODY_FONT_FAMILY}", system-ui, sans-serif`;
    }
    drawSpacedText(ctx, metaText, anchorX, cursorY, spacing, align);
    cursorY += Math.round(activeMetaSize + 14 * vScale);
  }

  // Optional Letterboxd-style 5-star rating (toggleable, off by default)
  if (showRating) {
    const starSize = Math.max(14, Math.round(24 * vScale));
    const starGap = Math.round(7 * vScale);
    const totalStarsW = 5 * starSize + 4 * starGap;
    const sx = align === 'left' ? anchorX : anchorX - totalStarsW / 2;
    const sy = cursorY + Math.round(starSize * 0.5);
    const filledColor = isDarkBg ? '#00E054' : '#00A83F';
    const emptyColor = isDarkBg ? 'rgba(245, 246, 248, 0.2)' : 'rgba(16, 18, 22, 0.16)';

    for (let i = 1; i <= 5; i++) {
      const cx = sx + (i - 1) * (starSize + starGap) + starSize / 2;
      const drawStarPath = () => {
        ctx.beginPath();
        for (let p = 0; p < 10; p++) {
          const r = p % 2 === 0 ? starSize * 0.48 : starSize * 0.21;
          const a = (Math.PI / 5) * p - Math.PI / 2;
          const px = cx + Math.cos(a) * r;
          const py = sy + Math.sin(a) * r;
          if (p === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.closePath();
      };
      ctx.save();
      drawStarPath();
      ctx.fillStyle = emptyColor;
      ctx.fill();
      if (rating >= i) {
        drawStarPath();
        ctx.fillStyle = filledColor;
        ctx.fill();
      } else if (rating >= i - 0.5) {
        ctx.save();
        ctx.beginPath();
        ctx.rect(cx - starSize / 2, sy - starSize / 2, starSize / 2, starSize);
        ctx.clip();
        drawStarPath();
        ctx.fillStyle = filledColor;
        ctx.fill();
        ctx.restore();
      }
      ctx.restore();
    }
    cursorY += Math.round(starSize + 14 * vScale);
  }

  // Fixed genre line sourced automatically from movie/show/anime metadata
  const cleanGenres = (genres || []).filter(Boolean).slice(0, 3);
  if (cleanGenres.length) {
    const genreText = cleanGenres.join('  •  ').toUpperCase();
    const gSize = Math.max(11, Math.round(15 * vScale));
    ctx.font = `600 ${gSize}px "${BODY_FONT_FAMILY}", system-ui, sans-serif`;
    ctx.fillStyle = isDarkBg ? 'rgba(245, 246, 248, 0.56)' : 'rgba(16, 18, 22, 0.56)';
    drawSpacedText(ctx, genreText, anchorX, cursorY, Math.round(2.2 * vScale), align);
    cursorY += Math.round(gSize + 16 * vScale);
  }

  // Complete-sentence description or italic Quote Card — strictly bounded above textMaxBottom
  if (description && description.trim()) {
    const displayDesc = quoteMode ? `“${description.trim().replace(/^["“]|["”]$/g, '')}”` : description;
    const descFontPrefix = quoteMode ? 'italic 500' : '400';
    const descFontFamily = quoteMode ? '"Playfair Display", Georgia, serif' : `"${BODY_FONT_FAMILY}", system-ui, sans-serif`;
    const descWidth = layout === 'editorial' ? contentW * 0.94 : contentW * 0.88;
    const availableH = Math.max(Math.round(32 * vScale), textMaxBottom - cursorY);

    let descSize = Math.round((quoteMode ? 32 : 26) * vScale);
    const minDescSize = Math.round(13 * vScale);
    let descLines = [];
    let descLH = Math.round(descSize * 1.4);
    let fitFound = false;

    while (descSize >= minDescSize) {
      ctx.font = `${descFontPrefix} ${descSize}px ${descFontFamily}`;
      descLH = Math.round(descSize * 1.4);
      const wrapped = wrapLines(ctx, displayDesc, descWidth, 12, false);
      if (wrapped.length * descLH <= availableH) {
        descLines = wrapped;
        fitFound = true;
        break;
      }
      descSize -= 1.25;
    }

    if (!fitFound) {
      ctx.font = `${descFontPrefix} ${minDescSize}px ${descFontFamily}`;
      descLH = Math.round(minDescSize * 1.38);
      const sentences = displayDesc.match(/[^.!?]+[.!?]+/g) || [displayDesc];
      let chosen = sentences[0].trim();
      for (let i = 1; i < sentences.length; i++) {
        const next = `${chosen} ${sentences[i].trim()}`;
        if (wrapLines(ctx, next, descWidth, 12, false).length * descLH <= availableH) {
          chosen = next;
        } else {
          break;
        }
      }
      descLines = wrapLines(ctx, chosen, descWidth, 12, false);
    }

    ctx.fillStyle = isDarkBg ? 'rgba(245, 246, 248, 0.86)' : 'rgba(16, 18, 22, 0.84)';
    descLines.forEach((ln) => {
      if (cursorY + descLH > textMaxBottom + 2) return;
      ctx.textAlign = align;
      ctx.fillText(ln, anchorX, cursorY);
      cursorY += descLH;
    });
  }

  // Subtle centered watermark at bottom (Times New Roman, 50% opacity)
  ctx.save();
  ctx.font = `400 ${wmSize}px "Times New Roman", Times, serif`;
  ctx.fillStyle = wmInk;
  ctx.globalAlpha = 0.5;
  ctx.textBaseline = 'middle';
  drawSpacedText(ctx, 'AKSHAY PATGAR', width / 2, wmY, Math.round(2.5 * vScale), 'center');
  ctx.restore();

  // Film grain overlay for tactile print texture
  if (grain) {
    const pattern = ctx.createPattern(getGrainCanvas(), 'repeat');
    if (pattern) {
      ctx.save();
      ctx.globalAlpha = isDarkBg ? 0.52 : 0.34;
      ctx.fillStyle = pattern;
      ctx.fillRect(0, 0, width, height);
      ctx.restore();
    }
  }
}

function hexToRgba(hex, alpha) {
  const clean = hex.replace('#', '');
  const r = parseInt(clean.substring(0, 2), 16) || 20;
  const g = parseInt(clean.substring(2, 4), 16) || 24;
  const b = parseInt(clean.substring(4, 6), 16) || 28;
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

global.PosterRenderer = {
  renderPosterToCanvas
};
})(window);
