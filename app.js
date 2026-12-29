(function () {
  const {
    FONT_LIBRARY,
    getFontById,
    matchFontForMedia,
    ensureGoogleFontsLoaded
  } = window.PosterFonts;

  const {
    extractPaletteFromImage,
    getMovieThemePalette,
    buildCssGradient
  } = window.PosterPalettes;

  const {
    lookupMediaInfo,
    buildLetterboxdUrl,
    buildLetterboxdSearchUrl
  } = window.PosterMetadata;

  const { renderPosterToCanvas } = window.PosterRenderer;

  // App state
  const state = {
    image: null,
    imageUrl: '',
    mediaType: 'auto',
    title: '',
    originalTitle: '',
    year: '',
    director: '',
    directorLabel: 'DIRECTED BY',
    genres: [],
    description: '',
    letterboxdUrl: 'https://letterboxd.com/',
    source: 'Ready',
    fontId: 'cinzel',
    fontReason: 'Auto-matched to your title',
    paletteSource: 'image', // 'image' | 'random' | 'custom'
    imagePalette: ['#14181c', '#2b3540', '#6c8094'],
    randomPalette: ['#111528', '#3c2e68', '#d9789c'],
    customPalette: ['#14181c', '#2b3540', '#6c8094'],
    gradientStyle: 'linear',
    gradientAngle: 155,
    layout: 'framed',
    zoom: 1,
    focusX: 0.5,
    focusY: 0.5,
    grain: true,
    showColorBar: true,
    width: 1200,
    height: 1800
  };

  // Curated harmonious cinema palettes for Randomize
  const RANDOM_GRADIENT_PRESETS = [
    ['#0b132b', '#1c2541', '#5bc0be'],
    ['#1b130b', '#6a3f1b', '#c98a42'],
    ['#130b2e', '#5a2d7c', '#e07aa4'],
    ['#0d1614', '#223a32', '#90a88d'],
    ['#1e090c', '#7d1924', '#d49a4a'],
    ['#0f1921', '#b85118', '#f28b30'],
    ['#0b0f26', '#2b1f4a', '#f0539c'],
    ['#050d07', '#0e3b1d', '#2ef06e'],
    ['#14181c', '#2d4059', '#ea5455'],
    ['#1a1423', '#684756', '#ab8476'],
    ['#081c15', '#1b4332', '#74c69d'],
    ['#231942', '#5e548e', '#e0b1cb'],
    ['#10002b', '#3c096c', '#9d4edd'],
    ['#1b263b', '#415a77', '#e0e1dd'],
    ['#1f0c18', '#6b2446', '#d97b8a'],
    ['#140c0a', '#5c2218', '#d46a34']
  ];
  let lastRandomIdx = -1;

  function generateRandomPalette() {
    let idx = Math.floor(Math.random() * RANDOM_GRADIENT_PRESETS.length);
    if (idx === lastRandomIdx) idx = (idx + 1) % RANDOM_GRADIENT_PRESETS.length;
    lastRandomIdx = idx;
    return RANDOM_GRADIENT_PRESETS[idx].slice();
  }

  // Global touch haptics (whole app) + sound chimes ONLY on image upload & download
  let audioCtx = null;
  function triggerHaptic(pattern = 10) {
    if (!navigator.vibrate) return;
    try {
      navigator.vibrate(pattern);
    } catch {
      // ignore unsupported vibrate
    }
  }

  function playFeedback(kind) {
    if (kind === 'upload') {
      triggerHaptic([14, 28, 18]);
    } else if (kind === 'download') {
      triggerHaptic([18, 26, 26]);
    } else {
      return;
    }

    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      if (!audioCtx) audioCtx = new AC();
      if (audioCtx.state === 'suspended') audioCtx.resume().catch(() => {});

      const now = audioCtx.currentTime;
      const osc = audioCtx.createOscillator();
      const gain = audioCtx.createGain();
      osc.connect(gain);
      gain.connect(audioCtx.destination);

      if (kind === 'upload') {
        osc.type = 'sine';
        osc.frequency.setValueAtTime(392, now);
        osc.frequency.exponentialRampToValueAtTime(587.33, now + 0.11);
        gain.gain.setValueAtTime(0.055, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.26);
        osc.start(now);
        osc.stop(now + 0.27);
      } else if (kind === 'download') {
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(523.25, now);
        osc.frequency.exponentialRampToValueAtTime(783.99, now + 0.1);
        osc.frequency.exponentialRampToValueAtTime(1046.5, now + 0.2);
        gain.gain.setValueAtTime(0.06, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.34);
        osc.start(now);
        osc.stop(now + 0.35);
      }
    } catch {
      // ignore blocked audio
    }
  }

  // DOM helpers
  const $ = (id) => document.getElementById(id);

  const els = {
    uploadStage: $('uploadStage'),
    dropzone: $('dropzone'),
    fileInput: $('fileInput'),
    promptModal: $('promptModal'),
    modalThumb: $('modalThumb'),
    modalTitleInput: $('modalTitleInput'),
    modalTypePills: $('modalTypePills'),
    modalCancelBtn: $('modalCancelBtn'),
    modalSubmitBtn: $('modalSubmitBtn'),
    modalSubmitLabel: $('modalSubmitLabel'),
    studio: $('studio'),
    changeImageTopBtn: $('changeImageTopBtn'),
    downloadTopBtn: $('downloadTopBtn'),
    modalSearchLoader: $('modalSearchLoader'),
    modalSearchText: $('modalSearchText'),
    posterSearchOverlay: $('posterSearchOverlay'),
    posterSearchText: $('posterSearchText'),
    swapImageBtn: $('swapImageBtn'),
    sidebarTypePills: $('sidebarTypePills'),
    lookupInput: $('lookupInput'),
    lookupBtn: $('lookupBtn'),
    sourceBadge: $('sourceBadge'),
    letterboxdLink: $('letterboxdLink'),
    titleField: $('titleField'),
    originalTitleField: $('originalTitleField'),
    yearField: $('yearField'),
    directorField: $('directorField'),
    directorLabelSelect: $('directorLabelSelect'),
    descField: $('descField'),
    fontSelect: $('fontSelect'),
    fontReason: $('fontReason'),
    autoFontBtn: $('autoFontBtn'),
    paletteSourceTabs: $('paletteSourceTabs'),
    paletteThemeNote: $('paletteThemeNote'),
    color1: $('color1'),
    color2: $('color2'),
    color3: $('color3'),
    color1Dot: $('color1Dot'),
    color2Dot: $('color2Dot'),
    color3Dot: $('color3Dot'),
    color1Hex: $('color1Hex'),
    color2Hex: $('color2Hex'),
    color3Hex: $('color3Hex'),
    reverseColorsBtn: $('reverseColorsBtn'),
    gradientPreviewBar: $('gradientPreviewBar'),
    gradientStyleTabs: $('gradientStyleTabs'),
    angleRow: $('angleRow'),
    angleSlider: $('angleSlider'),
    angleVal: $('angleVal'),
    layoutTabs: $('layoutTabs'),
    zoomSlider: $('zoomSlider'),
    zoomVal: $('zoomVal'),
    focusXSlider: $('focusXSlider'),
    focusXVal: $('focusXVal'),
    focusYSlider: $('focusYSlider'),
    focusYVal: $('focusYVal'),
    aspectSelect: $('aspectSelect'),
    grainToggle: $('grainToggle'),
    barToggle: $('barToggle'),
    downloadBtn: $('downloadBtn'),
    posterCanvas: $('posterCanvas'),
    sizeMeta: $('sizeMeta'),
    fontMeta: $('fontMeta'),
    paletteMeta: $('paletteMeta'),
    toast: $('toast')
  };

  let toastTimer = null;
  function showToast(msg) {
    els.toast.textContent = msg;
    els.toast.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => els.toast.classList.remove('show'), 2600);
  }

  function getActivePalette() {
    if (state.paletteSource === 'image') return state.imagePalette.slice(0, 3);
    if (state.paletteSource === 'random') return state.randomPalette.slice(0, 3);
    return state.customPalette.slice(0, 3);
  }

  function setActivePalette(cols) {
    if (state.paletteSource === 'image') state.imagePalette = cols.slice();
    else if (state.paletteSource === 'random') state.randomPalette = cols.slice();
    else state.customPalette = cols.slice();
  }

  function populateFontSelect() {
    els.fontSelect.innerHTML = FONT_LIBRARY.map(
      (f) => `<option value="${f.id}">${f.label} — ${f.category}</option>`
    ).join('');
    els.fontSelect.value = state.fontId;
  }

  function syncMediaTypePills(type) {
    state.mediaType = type;
    [els.modalTypePills, els.sidebarTypePills].forEach((container) => {
      container.querySelectorAll('button').forEach((btn) => {
        btn.classList.toggle('active', btn.dataset.type === type);
      });
    });
  }

  function syncColorControls() {
    const cols = getActivePalette();
    const h1 = normalizeHex(cols[0]);
    const h2 = normalizeHex(cols[1] || cols[0]);
    const h3 = normalizeHex(cols[2] || cols[1] || cols[0]);

    els.color1.value = h1;
    els.color2.value = h2;
    els.color3.value = h3;
    if (els.color1Dot) els.color1Dot.style.background = h1;
    if (els.color2Dot) els.color2Dot.style.background = h2;
    if (els.color3Dot) els.color3Dot.style.background = h3;
    if (els.color1Hex) els.color1Hex.textContent = h1.toUpperCase();
    if (els.color2Hex) els.color2Hex.textContent = h2.toUpperCase();
    if (els.color3Hex) els.color3Hex.textContent = h3.toUpperCase();

    els.gradientPreviewBar.style.background = buildCssGradient(
      cols,
      state.gradientStyle,
      state.gradientAngle
    );
    els.angleRow.style.opacity = state.gradientStyle === 'radial' ? '0.4' : '1';

    els.paletteSourceTabs.querySelectorAll('button').forEach((b) => {
      b.classList.toggle('active', b.dataset.source === state.paletteSource);
    });

    if (state.paletteSource === 'image') {
      els.paletteThemeNote.textContent = 'Extracted directly from your uploaded image.';
      els.paletteMeta.textContent = 'Image Gradient';
    } else if (state.paletteSource === 'random') {
      els.paletteThemeNote.textContent = 'Tap Randomize again for a fresh cinema gradient.';
      els.paletteMeta.textContent = 'Randomized Gradient';
    } else {
      els.paletteThemeNote.textContent = 'Tap any color stop below to fine-tune.';
      els.paletteMeta.textContent = 'Custom Gradient';
    }
  }

  function normalizeHex(hex) {
    if (!hex || typeof hex !== 'string') return '#14181c';
    const clean = hex.trim();
    if (/^#[0-9a-fA-F]{6}$/.test(clean)) return clean;
    return '#14181c';
  }

  let renderToken = 0;
  async function render() {
    const token = ++renderToken;
    const font = getFontById(state.fontId);
    const cols = getActivePalette();

    els.fontMeta.textContent = `Font: ${font.family}`;
    els.sizeMeta.textContent = `${state.width} × ${state.height} px`;
    els.fontReason.textContent = state.fontReason;

    if (token !== renderToken) return;
    await renderPosterToCanvas(els.posterCanvas, {
      width: state.width,
      height: state.height,
      image: state.image,
      title: state.title,
      originalTitle: state.originalTitle,
      year: state.year,
      director: state.director,
      directorLabel: state.directorLabel,
      description: state.description,
      font,
      paletteColors: cols,
      gradientStyle: state.gradientStyle,
      gradientAngle: state.gradientAngle,
      layout: state.layout,
      zoom: state.zoom,
      focusX: state.focusX,
      focusY: state.focusY,
      grain: state.grain,
      showColorBar: state.showColorBar
    });
  }

  function applyAutoFont() {
    const match = matchFontForMedia({
      title: state.title,
      genres: state.genres,
      mediaType: state.mediaType,
      year: state.year
    });
    state.fontId = match.font.id;
    state.fontReason = match.reason;
    els.fontSelect.value = state.fontId;
  }

  function applyThemePalette() {
    const theme = getMovieThemePalette({
      title: state.title,
      genres: state.genres,
      mediaType: state.mediaType
    });
    state.themePalette = theme.colors.slice(0, 3);
    state.themePaletteLabel = theme.label;
  }

  function updateSourceBadge() {
    els.sourceBadge.textContent = state.source;
    els.sourceBadge.classList.toggle('manual', state.source === 'Manual Entry');
    const url = state.title ? (state.letterboxdUrl || buildLetterboxdUrl(state.title)) : buildLetterboxdSearchUrl('');
    els.letterboxdLink.href = url;
  }

  function populateTextFields() {
    els.lookupInput.value = state.title;
    els.titleField.value = state.title;
    if (els.originalTitleField) els.originalTitleField.value = state.originalTitle || '';
    els.yearField.value = state.year;
    els.directorField.value = state.director;
    els.directorLabelSelect.value = state.directorLabel;
    els.descField.value = state.description;
  }

  function loadImageFromDataUrl(dataUrl) {
    const img = new Image();
    img.onload = () => {
      state.image = img;
      state.imageUrl = dataUrl;
      // Extract dominant color gradient palette from the image immediately
      const extracted = extractPaletteFromImage(img, 4);
      state.imagePalette = extracted.slice(0, 3);
      state.customPalette = extracted.slice(0, 3);

      // Show Step 2 modal asking for the movie / show / anime name
      playFeedback('upload');
      els.modalThumb.src = dataUrl;
      els.modalTitleInput.value = state.title || '';
      els.promptModal.classList.remove('hidden');
      setTimeout(() => els.modalTitleInput.focus(), 60);

      if (!els.studio.classList.contains('hidden')) {
        syncColorControls();
        render();
      }
    };
    img.onerror = () => {
      showToast('Could not decode that image.');
    };
    img.src = dataUrl;
  }

  function handleImageFile(file) {
    if (!file) return;
    if (file.type && !file.type.startsWith('image/')) {
      showToast('Please select a valid image file (PNG, JPG, WebP).');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => loadImageFromDataUrl(reader.result);
    reader.onerror = () => showToast('Could not read the selected image.');
    reader.readAsDataURL(file);
  }

  async function performLookup(rawQuery, openStudio = false) {
    const query = rawQuery.trim();
    if (!query) {
      showToast('Enter a movie, show, or anime name first.');
      return;
    }

    const prevModalText = els.modalSubmitLabel.textContent;
    const searchLabel =
      state.mediaType === 'anime'
        ? `Searching MyAnimeList for “${query}”…`
        : state.mediaType === 'show'
        ? `Searching shows for “${query}”…`
        : `Searching Letterboxd for “${query}”…`;

    els.modalSubmitBtn.disabled = true;
    els.modalSubmitLabel.innerHTML = '<span class="spinner"></span> Searching…';
    els.lookupBtn.disabled = true;
    els.lookupBtn.textContent = '…';

    // Show smooth cinematic searching animation
    if (els.modalSearchLoader) {
      els.modalSearchText.textContent = searchLabel;
      els.modalSearchLoader.classList.remove('hidden');
    }
    if (!openStudio && els.posterSearchOverlay) {
      els.posterSearchText.textContent = searchLabel;
      els.posterSearchOverlay.classList.remove('hidden');
    }

    // Ensure at least a brief smooth animation beat even for instant local matches
    const minAnimDelay = new Promise((resolve) => setTimeout(resolve, 650));

    try {
      const [info] = await Promise.all([lookupMediaInfo(query, state.mediaType), minAnimDelay]);
      if (info) {
        state.title = info.title || query;
        state.originalTitle = info.originalTitle || '';
        state.year = info.year || '';
        state.director = info.director || '';
        state.directorLabel = info.directorLabel || 'DIRECTED BY';
        state.genres = info.genres || [];
        state.description = info.description || '';
        state.letterboxdUrl = info.letterboxdUrl || buildLetterboxdUrl(state.title);
        state.source = info.source || 'Lookup';

        if (els.modalSearchText && openStudio) {
          els.modalSearchText.textContent = 'Matching title font & gradient palette…';
        }

        // Auto-match font and movie theme palette
        applyAutoFont();
        applyThemePalette();
        populateTextFields();
        updateSourceBadge();
        syncColorControls();

        if (openStudio) {
          els.promptModal.classList.add('hidden');
          els.uploadStage.classList.add('hidden');
          els.studio.classList.remove('hidden');
        }

        await render();
        els.posterCanvas.classList.remove('poster-pop');
        void els.posterCanvas.offsetWidth;
        els.posterCanvas.classList.add('poster-pop');
        playFeedback('success');

        showToast(
          info.source === 'Manual Entry'
            ? 'No exact match found — edit details directly!'
            : `Loaded from ${info.source}`
        );
      }
    } finally {
      if (els.modalSearchLoader) els.modalSearchLoader.classList.add('hidden');
      if (els.posterSearchOverlay) els.posterSearchOverlay.classList.add('hidden');
      els.modalSubmitBtn.disabled = false;
      els.modalSubmitLabel.textContent = prevModalText;
      els.lookupBtn.disabled = false;
      els.lookupBtn.textContent = 'Fetch';
    }
  }

  function getSafePosterFilename() {
    const safeName = (state.title || 'poster')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '');
    return `${safeName || 'movie'}-poster.png`;
  }

  function downloadPoster() {
    if (!state.image) {
      showToast('Upload an image first!');
      return;
    }
    const fileName = getSafePosterFilename();
    const dataUrl = els.posterCanvas.toDataURL('image/png');

    // Inside Android APK: save natively via MediaStore so it appears immediately in Gallery
    if (window.AndroidPosterBridge && typeof window.AndroidPosterBridge.saveToGallery === 'function') {
      try {
        const raw = window.AndroidPosterBridge.saveToGallery(dataUrl, fileName);
        const res = JSON.parse(raw || '{}');
        if (res.ok) {
          showToast(res.message || 'Saved to Gallery (Pictures/FrameBoxd)!');
        } else {
          showToast(res.error || 'Could not save to Gallery.');
        }
      } catch {
        showToast('Could not save image to Gallery.');
      }
      return;
    }

    // Web browser fallback (PC + Chrome Android)
    const link = document.createElement('a');
    link.download = fileName;
    link.href = dataUrl;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    showToast('Poster downloaded as high-res PNG!');
  }

  // Event wiring
  function bindEvents() {
    // Dropzone & file input (native <label for="fileInput"> handles click/tap cleanly without double-triggering)
    els.dropzone.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        els.fileInput.click();
      }
    });
    ['dragenter', 'dragover'].forEach((evt) => {
      els.dropzone.addEventListener(evt, (e) => {
        e.preventDefault();
        els.dropzone.classList.add('dragover');
      });
    });
    ['dragleave', 'drop'].forEach((evt) => {
      els.dropzone.addEventListener(evt, (e) => {
        e.preventDefault();
        els.dropzone.classList.remove('dragover');
      });
    });
    els.dropzone.addEventListener('drop', (e) => {
      const file = e.dataTransfer?.files?.[0];
      if (file) handleImageFile(file);
    });
    els.fileInput.addEventListener('change', (e) => {
      const file = e.target.files?.[0];
      if (file) handleImageFile(file);
      e.target.value = '';
    });

    // Replace image button
    if (els.changeImageTopBtn) els.changeImageTopBtn.addEventListener('click', () => els.fileInput.click());
    els.swapImageBtn.addEventListener('click', () => { playFeedback('tap'); els.fileInput.click(); });

    // Media type pills (modal & sidebar stay synced)
    [els.modalTypePills, els.sidebarTypePills].forEach((container) => {
      container.querySelectorAll('button').forEach((btn) => {
        btn.addEventListener('click', () => syncMediaTypePills(btn.dataset.type));
      });
    });

    // Prompt modal actions
    els.modalCancelBtn.addEventListener('click', () => {
      els.promptModal.classList.add('hidden');
      if (els.studio.classList.contains('hidden')) {
        els.fileInput.click();
      }
    });
    els.modalSubmitBtn.addEventListener('click', () => {
      performLookup(els.modalTitleInput.value, true);
    });
    els.modalTitleInput.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        e.preventDefault();
        performLookup(els.modalTitleInput.value, true);
      }
    });

    // Sidebar lookup
    els.lookupBtn.addEventListener('click', () => performLookup(els.lookupInput.value, false));
    els.lookupInput.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        e.preventDefault();
        performLookup(els.lookupInput.value, false);
      }
    });

    // Inline text editing
    els.titleField.addEventListener('input', () => {
      state.title = els.titleField.value;
      state.letterboxdUrl = buildLetterboxdUrl(state.title);
      updateSourceBadge();
      applyThemePalette();
      syncColorControls();
      render();
    });
    if (els.originalTitleField) {
      els.originalTitleField.addEventListener('input', () => {
        state.originalTitle = els.originalTitleField.value;
        render();
      });
    }
    els.yearField.addEventListener('input', () => {
      state.year = els.yearField.value;
      render();
    });
    els.directorField.addEventListener('input', () => {
      state.director = els.directorField.value;
      render();
    });
    els.directorLabelSelect.addEventListener('change', () => {
      state.directorLabel = els.directorLabelSelect.value;
      render();
    });
    els.descField.addEventListener('input', () => {
      state.description = els.descField.value;
      render();
    });

    // Font selection
    els.fontSelect.addEventListener('change', () => {
      state.fontId = els.fontSelect.value;
      const f = getFontById(state.fontId);
      state.fontReason = `Selected manually: ${f.category}`;
      render();
    });
    els.autoFontBtn.addEventListener('click', () => {
      applyAutoFont();
      render();
      showToast('Matched font to title aesthetic!');
    });

    // Palette source choice (Image Colors vs Randomize vs Custom)
    els.paletteSourceTabs.querySelectorAll('button').forEach((btn) => {
      btn.addEventListener('click', () => {
        if (btn.dataset.source === 'random') {
          state.randomPalette = generateRandomPalette();
        }
        state.paletteSource = btn.dataset.source;
        syncColorControls();
        render();
      });
    });

    // Color swatch pickers
    [els.color1, els.color2, els.color3].forEach((input, idx) => {
      input.addEventListener('input', () => {
        const cols = getActivePalette();
        cols[idx] = input.value;
        state.customPalette = cols.slice();
        state.paletteSource = 'custom';
        syncColorControls();
        render();
      });
    });

    els.reverseColorsBtn.addEventListener('click', () => {
      const reversed = getActivePalette().reverse();
      setActivePalette(reversed);
      syncColorControls();
      render();
    });

    // Gradient style & angle
    els.gradientStyleTabs.querySelectorAll('button').forEach((btn) => {
      btn.addEventListener('click', () => {
        state.gradientStyle = btn.dataset.style;
        els.gradientStyleTabs.querySelectorAll('button').forEach((b) =>
          b.classList.toggle('active', b === btn)
        );
        syncColorControls();
        render();
      });
    });

    els.angleSlider.addEventListener('input', () => {
      state.gradientAngle = parseInt(els.angleSlider.value, 10);
      els.angleVal.textContent = `${state.gradientAngle}°`;
      syncColorControls();
      render();
    });

    // Layout tabs
    els.layoutTabs.querySelectorAll('button').forEach((btn) => {
      btn.addEventListener('click', () => {
        playFeedback('switch');
        state.layout = btn.dataset.layout;
        els.layoutTabs.querySelectorAll('button').forEach((b) =>
          b.classList.toggle('active', b === btn)
        );
        render();
      });
    });

    // Image Zoom & Pan controls
    if (els.zoomSlider) {
      els.zoomSlider.addEventListener('input', () => {
        const v = parseInt(els.zoomSlider.value, 10);
        state.zoom = v / 100;
        els.zoomVal.textContent = `${v}%`;
        render();
      });
    }
    if (els.focusXSlider) {
      els.focusXSlider.addEventListener('input', () => {
        const v = parseInt(els.focusXSlider.value, 10);
        state.focusX = v / 100;
        els.focusXVal.textContent = `${v}%`;
        render();
      });
    }
    els.focusYSlider.addEventListener('input', () => {
      const v = parseInt(els.focusYSlider.value, 10);
      state.focusY = v / 100;
      els.focusYVal.textContent = `${v}%`;
      render();
    });

    // Export aspect ratio
    els.aspectSelect.addEventListener('change', () => {
      playFeedback('switch');
      const [w, h] = els.aspectSelect.value.split('x').map(Number);
      state.width = w;
      state.height = h;
      render();
    });

    // Finishing toggles
    els.grainToggle.addEventListener('change', () => {
      state.grain = els.grainToggle.checked;
      render();
    });
    els.barToggle.addEventListener('change', () => {
      state.showColorBar = els.barToggle.checked;
      render();
    });

    // Global subtle touch haptics across the whole app
    document.addEventListener('pointerdown', (e) => {
      if (e.target.closest('button, .pill, .dropzone, .color-chip, .toggle-row, select, input[type="checkbox"]')) {
        triggerHaptic(10);
      }
    }, { passive: true });

    // Downloads (with completion sound & haptic)
    els.downloadBtn.addEventListener('click', () => {
      playFeedback('download');
      downloadPoster();
    });
    if (els.downloadTopBtn) els.downloadTopBtn.addEventListener('click', downloadPoster);
  }

  // Initialize
  populateFontSelect();
  bindEvents();
  ensureGoogleFontsLoaded();

  // Native Android APK Share Sheet OR Web Share API (Chrome Android / Mobile)
  const shareBtn = document.getElementById('shareBtn');
  const hasNativeShareBridge =
    window.AndroidPosterBridge && typeof window.AndroidPosterBridge.shareImage === 'function';
  const hasWebShare = !!(navigator.share && navigator.canShare);

  if (shareBtn && (hasNativeShareBridge || hasWebShare)) {
    shareBtn.classList.remove('hidden');
    shareBtn.addEventListener('click', async () => {
      if (!state.image) {
        showToast('Upload an image first!');
        return;
      }
      const fileName = getSafePosterFilename();

      if (hasNativeShareBridge) {
        try {
          const dataUrl = els.posterCanvas.toDataURL('image/png');
          const raw = window.AndroidPosterBridge.shareImage(dataUrl, fileName);
          const res = JSON.parse(raw || '{}');
          if (!res.ok) showToast(res.error || 'Could not open Share Sheet.');
        } catch {
          showToast('Could not share poster.');
        }
        return;
      }

      els.posterCanvas.toBlob(async (blob) => {
        if (!blob) return;
        const file = new File([blob], fileName, { type: 'image/png' });
        if (navigator.canShare({ files: [file] })) {
          try {
            await navigator.share({
              files: [file],
              title: state.title || 'Movie Poster'
            });
          } catch {
            // user cancelled share sheet
          }
        } else {
          downloadPoster();
        }
      }, 'image/png');
    });
  }

  // PWA Service Worker & Install App button
  if ('serviceWorker' in navigator && window.location.protocol !== 'file:') {
    navigator.serviceWorker.register('./sw.js').catch(() => {});
  }
  let deferredInstallPrompt = null;
  const installAppBtn = document.getElementById('installAppBtn');
  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    deferredInstallPrompt = e;
    if (installAppBtn) installAppBtn.classList.remove('hidden');
  });
  if (installAppBtn) {
    installAppBtn.addEventListener('click', async () => {
      if (!deferredInstallPrompt) return;
      deferredInstallPrompt.prompt();
      await deferredInstallPrompt.userChoice;
      deferredInstallPrompt = null;
      installAppBtn.classList.add('hidden');
    });
  }
})();
