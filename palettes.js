// Color palette engine:
(function (global) {
// 1. Extract dominant harmonious colors directly from the uploaded image
// 2. Suggest authentic movie / genre theme color gradients

function rgbToHex(r, g, b) {
  return (
    '#' +
    [r, g, b]
      .map((v) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0'))
      .join('')
  );
}

function rgbToHsl(r, g, b) {
  r /= 255;
  g /= 255;
  b /= 255;
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  let h = 0;
  let s = 0;
  const l = (max + min) / 2;
  if (max !== min) {
    const d = max - min;
    s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
    switch (max) {
      case r:
        h = (g - b) / d + (g < b ? 6 : 0);
        break;
      case g:
        h = (b - r) / d + 2;
        break;
      case b:
        h = (r - g) / d + 4;
        break;
    }
    h /= 6;
  }
  return { h: h * 360, s, l };
}

function colorDist(a, b) {
  return Math.sqrt(
    (a[0] - b[0]) ** 2 + (a[1] - b[1]) ** 2 + (a[2] - b[2]) ** 2
  );
}

function hexLuminance(hex) {
  const clean = hex.replace('#', '');
  const r = parseInt(clean.substring(0, 2), 16) / 255;
  const g = parseInt(clean.substring(2, 4), 16) / 255;
  const b = parseInt(clean.substring(4, 6), 16) / 255;
  const toLin = (c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
  return 0.2126 * toLin(r) + 0.7152 * toLin(g) + 0.0722 * toLin(b);
}

function getContrastingTextColor(colors) {
  const avgLum = colors.reduce((acc, c) => acc + hexLuminance(c), 0) / Math.max(1, colors.length);
  return avgLum > 0.52 ? '#101216' : '#F5F6F8';
}

// Fast k-means color extraction from an HTMLImageElement
function extractPaletteFromImage(imgElement, count = 4) {
  const size = 96;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  ctx.drawImage(imgElement, 0, 0, size, size);

  const data = ctx.getImageData(0, 0, size, size).data;
  const samples = [];
  for (let i = 0; i < data.length; i += 4) {
    const a = data[i + 3];
    if (a < 180) continue;
    const r = data[i];
    const g = data[i + 1];
    const b = data[i + 2];
    samples.push([r, g, b]);
  }

  if (samples.length < count) {
    return ['#1B2432', '#3A4A64', '#8B6F5E', '#E3C2A3'];
  }

  // Deterministic spread initialization
  const centroids = [];
  const step = Math.floor(samples.length / count);
  for (let i = 0; i < count; i++) {
    centroids.push([...samples[(i * step + Math.floor(step / 2)) % samples.length]]);
  }

  // 8 iterations of k-means
  for (let iter = 0; iter < 8; iter++) {
    const sums = Array.from({ length: count }, () => [0, 0, 0, 0]);
    for (let s = 0; s < samples.length; s += 2) {
      const p = samples[s];
      let best = 0;
      let bestD = Infinity;
      for (let c = 0; c < count; c++) {
        const d = colorDist(p, centroids[c]);
        if (d < bestD) {
          bestD = d;
          best = c;
        }
      }
      sums[best][0] += p[0];
      sums[best][1] += p[1];
      sums[best][2] += p[2];
      sums[best][3] += 1;
    }
    for (let c = 0; c < count; c++) {
      if (sums[c][3] > 0) {
        centroids[c] = [
          sums[c][0] / sums[c][3],
          sums[c][1] / sums[c][3],
          sums[c][2] / sums[c][3]
        ];
      }
    }
  }

  // Score centroids so we sort nicely from rich dark base -> vibrant accent
  const enriched = centroids.map((rgb) => {
    const hsl = rgbToHsl(rgb[0], rgb[1], rgb[2]);
    return {
      hex: rgbToHex(rgb[0], rgb[1], rgb[2]),
      lum: hsl.l,
      sat: hsl.s
    };
  });

  enriched.sort((a, b) => a.lum - b.lum);

  // Pick a deep anchor + rich midtone + vibrant accent for gorgeous gradients
  const base = enriched[0].hex;
  const mid = enriched[Math.min(1, enriched.length - 1)].hex;
  const accent = enriched
    .slice()
    .sort((a, b) => b.sat - a.sat)[0].hex;
  const highlight = enriched[enriched.length - 1].hex;

  return Array.from(new Set([base, mid, accent, highlight])).length >= 3
    ? [base, mid, accent, highlight]
    : [base, mid, highlight];
}

// Curated iconic movie / show / anime theme palettes
const TITLE_THEME_MAP = {
  'dune': ['#1B130B', '#6A3F1B', '#C98A42'],
  'dune: part two': ['#181008', '#804116', '#E09D4B'],
  'blade runner 2049': ['#0F1921', '#B85118', '#F28B30'],
  'blade runner': ['#090D16', '#1D3E68', '#E06B3C'],
  'interstellar': ['#080B10', '#1E2D3B', '#B89B72'],
  'oppenheimer': ['#0E0B0A', '#7A2411', '#E57C23'],
  'parasite': ['#0D1614', '#223A32', '#90A88D'],
  'in the mood for love': ['#1E090C', '#7D1924', '#D49A4A'],
  'la la land': ['#130B2E', '#5A2D7C', '#E07AA4'],
  'the grand budapest hotel': ['#2F1623', '#994769', '#E6B2B8'],
  'drive': ['#0B0F26', '#2B1F4A', '#F0539C'],
  'the matrix': ['#050D07', '#0E3B1D', '#2EF06E'],
  'pulp fiction': ['#1A0B0A', '#8C1D18', '#E6B422'],
  'the godfather': ['#0B0908', '#2C1C14', '#A67C4E'],
  'whiplash': ['#0B0B0C', '#3A2C16', '#D4A039'],
  'spirited away': ['#121828', '#335370', '#C95A49'],
  'your name': ['#0C1430', '#384E8A', '#F28FA4'],
  'your name.': ['0C1430', '#384E8A', '#F28FA4'],
  'akira': ['#12080A', '#7D1418', '#E83A28'],
  'cowboy bebop': ['#120F1D', '#3B2852', '#E27A3F'],
  'attack on titan': ['#14100E', '#4F3021', '#B36339'],
  'neon genesis evangelion': ['#120A24', '#51287A', '#3CE07A'],
  'breaking bad': ['#0E140B', '#28451C', '#B89E28'],
  'succession': ['#0C0F14', '#263040', '#A8967B'],
  'midsommar': ['#2E3F4F', '#6B8FB8', '#F2C94C'],
  'everything everywhere all at once': ['#150E24', '#3D2A68', '#E8A54B'],
  'spider-man: into the spider-verse': ['#110A26', '#B31B4B', '#29A8E8'],
  'past lives': ['#0E1624', '#2E4361', '#A8B9CE'],
  'oldboy': ['#120D14', '#3D1E3B', '#8FA37E'],
  'se7en': ['#0B0D0B', '#293024', '#7A7B52']
};

// Normalize accidental missing #
for (const k of Object.keys(TITLE_THEME_MAP)) {
  TITLE_THEME_MAP[k] = TITLE_THEME_MAP[k].map((c) => (c.startsWith('#') ? c : '#' + c));
}

function getMovieThemePalette({ title = '', genres = [], mediaType = 'movie' }) {
  const norm = title.toLowerCase().trim();
  if (TITLE_THEME_MAP[norm]) {
    return {
      colors: TITLE_THEME_MAP[norm],
      label: `Iconic "${title}" palette`
    };
  }
  for (const [k, cols] of Object.entries(TITLE_THEME_MAP)) {
    if (k.length > 4 && (norm.includes(k) || k.includes(norm))) {
      return { colors: cols, label: `Inspired by "${k}" theme` };
    }
  }

  const g = genres.join(' ').toLowerCase();
  if (/cyber|sci-fi|science fiction/.test(g)) {
    return { colors: ['#08101C', '#163A59', '#3FA9C9'], label: 'Sci-Fi Atmospheric theme' };
  }
  if (/horror|mystery/.test(g)) {
    return { colors: ['#0A0B0E', '#2B161B', '#7A2E35'], label: 'Dark Thriller / Horror theme' };
  }
  if (/romance|love/.test(g)) {
    return { colors: ['#1F0C18', '#6B2446', '#D97B8A'], label: 'Velvet Romance theme' };
  }
  if (/crime|mafia|noir|thriller/.test(g)) {
    return { colors: ['#0D0E12', '#262C38', '#9C7B48'], label: 'Neo-Noir Amber theme' };
  }
  if (/fantasy|adventure|epic|history/.test(g)) {
    return { colors: ['#14110D', '#3D3021', '#B8925A'], label: 'Epic Golden theme' };
  }
  if (/action|war/.test(g)) {
    return { colors: ['#140C0A', '#5C2218', '#D46A34'], label: 'Cinema Action theme' };
  }
  if (mediaType === 'anime') {
    return { colors: ['#11152A', '#3B4278', '#E08BA8'], label: 'Anime Twilight theme' };
  }
  if (/comedy|indie|drama/.test(g)) {
    return { colors: ['#14191F', '#324452', '#8FA9B5'], label: 'Indie Slate theme' };
  }
  return { colors: ['#14181C', '#2B3540', '#6C8094'], label: 'Classic Letterboxd theme' };
}

function buildCssGradient(colors, style = 'linear', angle = 155) {
  const c1 = colors[0] || '#14181C';
  const c2 = colors[1] || colors[0] || '#2C3440';
  const c3 = colors[2] || colors[1] || '#455464';

  if (style === 'radial') {
    return `radial-gradient(circle at 50% 25%, ${c3} 0%, ${c2} 45%, ${c1} 100%)`;
  }
  if (style === 'mesh') {
    return `radial-gradient(circle at 18% 18%, ${c3} 0%, transparent 55%), radial-gradient(circle at 82% 76%, ${c2} 0%, transparent 60%), linear-gradient(${angle}deg, ${c1} 0%, ${c2} 100%)`;
  }
  if (style === 'split') {
    return `linear-gradient(180deg, ${c3} 0%, ${c2} 52%, ${c1} 100%)`;
  }
  return `linear-gradient(${angle}deg, ${c1} 0%, ${c2} 52%, ${c3} 100%)`;
}

function drawCanvasGradient(ctx, width, height, colors, style = 'linear', angle = 155) {
  const c1 = colors[0] || '#14181C';
  const c2 = colors[1] || colors[0] || '#2C3440';
  const c3 = colors[2] || colors[1] || '#455464';

  if (style === 'radial') {
    const grad = ctx.createRadialGradient(
      width * 0.5,
      height * 0.28,
      width * 0.05,
      width * 0.5,
      height * 0.45,
      height * 0.78
    );
    grad.addColorStop(0, c3);
    grad.addColorStop(0.5, c2);
    grad.addColorStop(1, c1);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, width, height);
    return;
  }

  if (style === 'mesh') {
    ctx.fillStyle = c1;
    ctx.fillRect(0, 0, width, height);

    const g1 = ctx.createRadialGradient(width * 0.16, height * 0.18, 0, width * 0.16, height * 0.18, width * 0.85);
    g1.addColorStop(0, c3);
    g1.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g1;
    ctx.fillRect(0, 0, width, height);

    const g2 = ctx.createRadialGradient(width * 0.85, height * 0.75, 0, width * 0.85, height * 0.75, width * 0.9);
    g2.addColorStop(0, c2);
    g2.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g2;
    ctx.fillRect(0, 0, width, height);
    return;
  }

  const rad = ((angle - 90) * Math.PI) / 180;
  const cx = width / 2;
  const cy = height / 2;
  const len = Math.sqrt(width * width + height * height) / 2;
  const x0 = cx - Math.cos(rad) * len;
  const y0 = cy - Math.sin(rad) * len;
  const x1 = cx + Math.cos(rad) * len;
  const y1 = cy + Math.sin(rad) * len;

  const grad = ctx.createLinearGradient(x0, y0, x1, y1);
  grad.addColorStop(0, c1);
  grad.addColorStop(0.52, c2);
  grad.addColorStop(1, c3);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, width, height);
}

global.PosterPalettes = {
  hexLuminance,
  getContrastingTextColor,
  extractPaletteFromImage,
  getMovieThemePalette,
  buildCssGradient,
  drawCanvasGradient
};
})(window);
