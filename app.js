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
    searchSuggestions,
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
    credits: { 'DIRECTED BY': '', 'CREATED BY': '', 'STUDIO': '' },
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
    grain: false,
    showColorBar: false,
    vignette: false,
    quoteMode: false,
    showRating: false,
    rating: 4.5,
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
    if (navigator.userActivation && !navigator.userActivation.hasBeenActive) return;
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
    vignetteToggle: $('vignetteToggle'),
    quoteModeToggle: $('quoteModeToggle'),
    genresToggle: $('genresToggle'),
    genreLineRow: $('genreLineRow'),
    genreLineField: $('genreLineField'),
    ratingToggle: $('ratingToggle'),
    ratingRow: $('ratingRow'),
    ratingSlider: $('ratingSlider'),
    ratingStarsLabel: $('ratingStarsLabel'),
    ratingVal: $('ratingVal'),
    shuffleVibeBtn: $('shuffleVibeBtn'),
    modalSuggestions: $('modalSuggestions'),
    sidebarSuggestions: $('sidebarSuggestions'),
    recentDraftsSection: $('recentDraftsSection'),
    recentDraftsList: $('recentDraftsList'),
    clearDraftsBtn: $('clearDraftsBtn'),
    mediaPickerModal: $('mediaPickerModal'),
    mediaPickerGrid: $('mediaPickerGrid'),
    mediaPickerCancelBtn: $('mediaPickerCancelBtn'),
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

  function hexToRgbaCss(hex, alpha) {
    const h = normalizeHex(hex).slice(1);
    const r = parseInt(h.slice(0, 2), 16) || 20;
    const g = parseInt(h.slice(2, 4), 16) || 24;
    const b = parseInt(h.slice(4, 6), 16) || 28;
    return `rgba(${r}, ${g}, ${b}, ${alpha})`;
  }

  function updateAmbientBackdrop(cols) {
    const c1 = cols[0] || '#14181c';
    const c2 = cols[1] || c1;
    const c3 = cols[2] || c2;
    document.documentElement.style.setProperty('--ambient-1', hexToRgbaCss(c3, 0.22));
    document.documentElement.style.setProperty('--ambient-2', hexToRgbaCss(c2, 0.22));
    document.documentElement.style.setProperty('--ambient-3', hexToRgbaCss(c1, 0.35));
  }

  let rafPending = false;
  function scheduleRender() {
    if (rafPending) return;
    rafPending = true;
    requestAnimationFrame(() => {
      rafPending = false;
      render();
    });
  }

  let renderToken = 0;
  async function render() {
    const token = ++renderToken;
    const font = getFontById(state.fontId);
    const cols = getActivePalette();

    updateAmbientBackdrop(cols);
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
      showColorBar: state.showColorBar,
      genres: state.genres,
      showRating: state.showRating,
      rating: state.rating,
      vignette: state.vignette,
      quoteMode: state.quoteMode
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

  async function performLookup(rawQuery, openStudio = false, preferredYear = '') {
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
    if (els.modalSuggestions) els.modalSuggestions.classList.add('hidden');
    if (els.sidebarSuggestions) els.sidebarSuggestions.classList.add('hidden');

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
      const [info] = await Promise.all([lookupMediaInfo(query, state.mediaType, preferredYear), minAnimDelay]);
      if (info) {
        state.title = info.title || query;
        state.originalTitle = info.originalTitle || '';
        state.year = info.year || '';
        state.director = info.director || '';
        state.directorLabel = info.directorLabel || 'DIRECTED BY';
        state.credits = info.credits || {
          'DIRECTED BY': state.directorLabel === 'DIRECTED BY' ? state.director : '',
          'CREATED BY': state.directorLabel === 'CREATED BY' ? state.director : '',
          'STUDIO': state.directorLabel === 'STUDIO' ? state.director : ''
        };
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

        if (info.source === 'Manual Entry') {
          showToast('No exact match found — edit details directly!');
        }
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
      if (state.credits) state.credits[state.directorLabel] = state.director;
      render();
    });
    els.directorLabelSelect.addEventListener('change', () => {
      state.directorLabel = els.directorLabelSelect.value;
      const mapped = (state.credits && state.credits[state.directorLabel]) || '';
      if (mapped) {
        state.director = mapped;
        els.directorField.value = mapped;
        showToast(`Switched to ${state.directorLabel.toLowerCase()}: ${mapped}`);
      } else {
        showToast(`No ${state.directorLabel.toLowerCase()} listed — type it manually if needed.`);
      }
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

  // ---- NEW WEB POLISH FEATURES ----
  const DRAFTS_KEY = 'frameboxd_recent_drafts_v1';

  function loadDrafts() {
    try {
      return JSON.parse(localStorage.getItem(DRAFTS_KEY) || '[]');
    } catch {
      return [];
    }
  }

  function saveCurrentDraft() {
    if (!state.image || !state.title) return;
    try {
      const thumbCanvas = document.createElement('canvas');
      thumbCanvas.width = 160;
      thumbCanvas.height = 240;
      const tctx = thumbCanvas.getContext('2d');
      tctx.drawImage(els.posterCanvas, 0, 0, 160, 240);
      const thumbUrl = thumbCanvas.toDataURL('image/jpeg', 0.72);

      const drafts = loadDrafts().filter((d) => d.title !== state.title);
      drafts.unshift({
        title: state.title,
        originalTitle: state.originalTitle,
        year: state.year,
        director: state.director,
        directorLabel: state.directorLabel,
        description: state.description,
        fontId: state.fontId,
        layout: state.layout,
        gradientStyle: state.gradientStyle,
        gradientAngle: state.gradientAngle,
        paletteSource: state.paletteSource,
        customPalette: getActivePalette(),
        genres: state.genres,
        thumbUrl,
        savedAt: Date.now()
      });
      localStorage.setItem(DRAFTS_KEY, JSON.stringify(drafts.slice(0, 6)));
      renderDraftsStrip();
    } catch {
      // ignore storage quota errors
    }
  }

  function renderDraftsStrip() {
    if (!els.recentDraftsSection || !els.recentDraftsList) return;
    const drafts = loadDrafts();
    if (!drafts.length) {
      els.recentDraftsSection.classList.add('hidden');
      return;
    }
    els.recentDraftsSection.classList.remove('hidden');
    els.recentDraftsList.innerHTML = '';
    drafts.forEach((d) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'draft-card';
      btn.innerHTML = `<img src="${d.thumbUrl}" alt="${d.title}" /><span>${d.title}</span>`;
      btn.addEventListener('click', () => {
        state.title = d.title || '';
        state.originalTitle = d.originalTitle || '';
        state.year = d.year || '';
        state.director = d.director || '';
        state.directorLabel = d.directorLabel || 'DIRECTED BY';
        state.description = d.description || '';
        state.fontId = d.fontId || 'cinzel';
        state.layout = d.layout || 'framed';
        state.gradientStyle = d.gradientStyle || 'linear';
        state.gradientAngle = d.gradientAngle || 155;
        state.genres = d.genres || [];
        if (d.customPalette) {
          state.customPalette = d.customPalette.slice(0, 3);
          state.paletteSource = 'custom';
        }
        populateTextFields();
        syncColorControls();
        showToast(`Loaded draft "${d.title}" — upload/paste image to edit!`);
      });
      els.recentDraftsList.appendChild(btn);
    });
  }

  if (els.clearDraftsBtn) {
    els.clearDraftsBtn.addEventListener('click', () => {
      localStorage.removeItem(DRAFTS_KEY);
      renderDraftsStrip();
      showToast('Recent drafts cleared.');
    });
  }
  renderDraftsStrip();

  // Save draft whenever user downloads a poster
  if (els.downloadBtn) {
    els.downloadBtn.addEventListener('click', () => setTimeout(saveCurrentDraft, 120));
  }

  // Extras toggles (Vignette/Glow, Quote Mode, Genres/Runtime, Letterboxd 5-Star Rating)
  if (els.vignetteToggle) {
    els.vignetteToggle.addEventListener('change', () => {
      state.vignette = els.vignetteToggle.checked;
      scheduleRender();
    });
  }
  if (els.quoteModeToggle) {
    els.quoteModeToggle.addEventListener('change', () => {
      state.quoteMode = els.quoteModeToggle.checked;
      scheduleRender();
    });
  }
  if (els.genresToggle && els.genreLineRow && els.genreLineField) {
    els.genresToggle.addEventListener('change', () => {
      state.showGenres = els.genresToggle.checked;
      els.genreLineRow.classList.toggle('hidden', !state.showGenres);
      if (state.showGenres && !els.genreLineField.value && state.genres.length) {
        els.genreLineField.value = state.genres.slice(0, 3).join(' • ').toUpperCase();
        state.genreLine = els.genreLineField.value;
      }
      scheduleRender();
    });
    els.genreLineField.addEventListener('input', () => {
      state.genreLine = els.genreLineField.value;
      scheduleRender();
    });
  }
  if (els.ratingToggle && els.ratingRow && els.ratingSlider) {
    els.ratingToggle.addEventListener('change', () => {
      state.showRating = els.ratingToggle.checked;
      els.ratingRow.classList.toggle('hidden', !state.showRating);
      scheduleRender();
    });
    els.ratingSlider.addEventListener('input', () => {
      state.rating = parseFloat(els.ratingSlider.value);
      if (els.ratingStarsLabel) els.ratingStarsLabel.textContent = `${state.rating} ★`;
      if (els.ratingVal) els.ratingVal.textContent = `${state.rating}/5`;
      scheduleRender();
    });
  }

  // One-tap Shuffle Vibe (fresh layout + gradient style + angle + font)
  if (els.shuffleVibeBtn) {
    els.shuffleVibeBtn.addEventListener('click', () => {
      const layouts = ['framed', 'fade', 'editorial', 'polaroid', 'noirstrip', 'criterion'];
      const styles = ['linear', 'radial', 'mesh'];
      state.layout = layouts[Math.floor(Math.random() * layouts.length)];
      state.gradientStyle = styles[Math.floor(Math.random() * styles.length)];
      state.gradientAngle = Math.floor(Math.random() * 360);
      state.fontId = FONT_LIBRARY[Math.floor(Math.random() * FONT_LIBRARY.length)].id;
      state.fontReason = 'Shuffled vibe';

      els.fontSelect.value = state.fontId;
      els.angleSlider.value = state.gradientAngle;
      els.angleVal.textContent = `${state.gradientAngle}°`;
      els.layoutTabs.querySelectorAll('button').forEach((b) =>
        b.classList.toggle('active', b.dataset.layout === state.layout)
      );
      els.gradientStyleTabs.querySelectorAll('button').forEach((b) =>
        b.classList.toggle('active', b.dataset.style === state.gradientStyle)
      );
      triggerHaptic(12);
      syncColorControls();
      render();
      showToast('Shuffled poster vibe!');
    });
  }

  // Direct drag-to-pan on #posterCanvas (mouse & touch)
  let dragging = false;
  let dragStartX = 0;
  let dragStartY = 0;
  let startFocusX = 0.5;
  let startFocusY = 0.5;

  els.posterCanvas.addEventListener('pointerdown', (e) => {
    if (!state.image) return;
    dragging = true;
    dragStartX = e.clientX;
    dragStartY = e.clientY;
    startFocusX = state.focusX;
    startFocusY = state.focusY;
    els.posterCanvas.classList.add('dragging');
    els.posterCanvas.setPointerCapture(e.pointerId);
  });

  els.posterCanvas.addEventListener('pointermove', (e) => {
    if (!dragging) return;
    const rect = els.posterCanvas.getBoundingClientRect();
    const dx = (e.clientX - dragStartX) / Math.max(1, rect.width);
    const dy = (e.clientY - dragStartY) / Math.max(1, rect.height);
    const sensitivity = 1.6 / Math.max(1, state.zoom * 0.7);
    state.focusX = Math.max(0, Math.min(1, startFocusX - dx * sensitivity));
    state.focusY = Math.max(0, Math.min(1, startFocusY - dy * sensitivity));
    if (els.focusXSlider) {
      els.focusXSlider.value = Math.round(state.focusX * 100);
      els.focusXVal.textContent = `${Math.round(state.focusX * 100)}%`;
    }
    if (els.focusYSlider) {
      els.focusYSlider.value = Math.round(state.focusY * 100);
      els.focusYVal.textContent = `${Math.round(state.focusY * 100)}%`;
    }
    scheduleRender();
  });

  const endDrag = () => {
    dragging = false;
    els.posterCanvas.classList.remove('dragging');
  };
  els.posterCanvas.addEventListener('pointerup', endDrag);
  els.posterCanvas.addEventListener('pointercancel', endDrag);

  // Real-time progressive Title Search Autocomplete (triggers after 3 letters, max 4 results)
  function wireAutocomplete(inputEl, listEl, openStudioOnPick) {
    if (!inputEl || !listEl || !searchSuggestions) return;
    let debounceTimer = null;
    let reqSeq = 0;
    const esc = (s) => s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

    const renderList = (items, val) => {
      listEl.innerHTML = '';
      items.slice(0, 4).forEach((item) => {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'autocomplete-item';
        const idx = item.title.toLowerCase().indexOf(val.toLowerCase());
        const highlighted =
          idx >= 0
            ? `${esc(item.title.slice(0, idx))}<mark class="ac-match">${esc(item.title.slice(idx, idx + val.length))}</mark>${esc(item.title.slice(idx + val.length))}`
            : esc(item.title);
        btn.innerHTML = `<span class="ac-title">${highlighted}</span><span class="autocomplete-meta">${item.year ? item.year + ' · ' : ''}${item.source}</span>`;
        btn.addEventListener('click', () => {
          inputEl.value = item.title;
          listEl.classList.add('hidden');
          performLookup(item.title, openStudioOnPick, item.year || '');
        });
        listEl.appendChild(btn);
      });
      listEl.classList.remove('hidden');
    };

    inputEl.addEventListener('input', () => {
      clearTimeout(debounceTimer);
      const val = inputEl.value.trim();
      if (val.length < 3 || /^https?:\/\//i.test(val)) {
        listEl.classList.add('hidden');
        return;
      }
      const seq = ++reqSeq;
      debounceTimer = setTimeout(async () => {
        const finalItems = await searchSuggestions(val, state.mediaType, (partial) => {
          if (seq === reqSeq && inputEl.value.trim() === val && partial.length) {
            renderList(partial, val);
          }
        });
        if (seq !== reqSeq || inputEl.value.trim() !== val) return;
        if (!finalItems.length) {
          listEl.classList.add('hidden');
        } else {
          renderList(finalItems, val);
        }
      }, 80);
    });
    document.addEventListener('click', (e) => {
      if (!inputEl.contains(e.target) && !listEl.contains(e.target)) {
        listEl.classList.add('hidden');
      }
    });
  }
  wireAutocomplete(els.modalTitleInput, els.modalSuggestions, true);
  wireAutocomplete(els.lookupInput, els.sidebarSuggestions, false);

  // Multi-photo & social link importer (Instagram, X/Twitter, Pinterest, direct image URLs)
  const uploadLinkInput = $('uploadLinkInput');
  const uploadLinkBtn = $('uploadLinkBtn');
  const uploadLinkNote = $('uploadLinkNote');
  const sidebarImageLinkInput = $('sidebarImageLinkInput');
  const sidebarImageLinkBtn = $('sidebarImageLinkBtn');

  function blobToDataUrl(blob) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result);
      reader.onerror = reject;
      reader.readAsDataURL(blob);
    });
  }

  async function loadResolvedImageUrl(imageUrl, isLocalProxy) {
    const fetchUrl = isLocalProxy
      ? `/api/fetch-image?url=${encodeURIComponent(imageUrl)}`
      : imageUrl;
    const res = await fetch(fetchUrl);
    if (!res.ok) throw new Error('Could not download the selected image.');
    const blob = await res.blob();
    const dataUrl = await blobToDataUrl(blob);
    loadImageFromDataUrl(dataUrl);
  }

  function openMediaPicker(urls, isLocalProxy) {
    if (!els.mediaPickerModal || !els.mediaPickerGrid) return;
    els.mediaPickerGrid.innerHTML = '';
    urls.forEach((imgUrl) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'media-picker-item';
      const previewSrc = isLocalProxy ? `/api/fetch-image?url=${encodeURIComponent(imgUrl)}` : imgUrl;
      btn.innerHTML = `<img src="${previewSrc}" alt="Post photo option" loading="lazy" />`;
      btn.addEventListener('click', async () => {
        els.mediaPickerModal.classList.add('hidden');
        showToast('Loading selected photo…');
        try {
          await loadResolvedImageUrl(imgUrl, isLocalProxy);
          showToast('Image loaded!');
        } catch {
          showToast('Could not load that photo.');
        }
      });
      els.mediaPickerGrid.appendChild(btn);
    });
    els.mediaPickerModal.classList.remove('hidden');
  }

  async function importImageFromLink(rawUrl, btnEl, inputEl) {
    const url = (rawUrl || '').trim();
    if (!url || !/^https?:\/\//i.test(url)) {
      const msg = 'Paste a valid link starting with https://';
      if (uploadLinkNote) {
        uploadLinkNote.textContent = msg;
        uploadLinkNote.classList.add('error');
      }
      showToast(msg);
      return;
    }

    const prevText = btnEl.textContent;
    btnEl.disabled = true;
    btnEl.innerHTML = '<span class="spinner"></span>';
    if (uploadLinkNote) {
      uploadLinkNote.classList.remove('error');
      uploadLinkNote.textContent = 'Checking link for photos…';
    }

    try {
      let urls = [];
      let useLocalProxy = window.location.protocol !== 'file:';

      if (useLocalProxy) {
        const res = await fetch(`/api/resolve-media?url=${encodeURIComponent(url)}`);
        if (res.ok) {
          const data = await res.json();
          if (data && Array.isArray(data.images) && data.images.length) {
            urls = data.images;
          }
        }
      }

      if (!urls.length) {
        const twMatch = url.match(/(?:twitter\.com|x\.com)\/([^/]+)\/status\/(\d+)/i);
        if (twMatch) {
          const apiRes = await fetch(`https://api.fxtwitter.com/${twMatch[1]}/status/${twMatch[2]}`);
          if (apiRes.ok) {
            const data = await apiRes.json();
            const photos = (data?.tweet?.media?.photos || []).map((p) => p.url).filter(Boolean);
            const videos = (data?.tweet?.media?.videos || []).map((v) => v.thumbnail_url).filter(Boolean);
            urls = photos.length ? photos : videos;
            useLocalProxy = false;
          }
        } else if (/\.(jpg|jpeg|png|webp|gif)(\?.*)?$/i.test(url)) {
          urls = [url];
          useLocalProxy = false;
        }
      }

      if (!urls.length) {
        throw new Error('Could not extract photos from that link. Try a public post URL or upload the saved image.');
      }

      if (urls.length > 1) {
        openMediaPicker(urls, useLocalProxy);
        if (uploadLinkNote) {
          uploadLinkNote.textContent = `Found ${urls.length} photos — pick your favorite!`;
          uploadLinkNote.classList.remove('error');
        }
      } else {
        await loadResolvedImageUrl(urls[0], useLocalProxy);
        if (uploadLinkNote) {
          uploadLinkNote.textContent = 'Image imported! Enter the title below.';
          uploadLinkNote.classList.remove('error');
        }
        showToast('Image loaded from link!');
      }
      if (inputEl) inputEl.value = '';
    } catch (err) {
      const msg = err?.message || 'Failed to load image from link.';
      if (uploadLinkNote) {
        uploadLinkNote.textContent = msg;
        uploadLinkNote.classList.add('error');
      }
      showToast(msg);
    } finally {
      btnEl.disabled = false;
      btnEl.textContent = prevText;
    }
  }

  if (uploadLinkBtn && uploadLinkInput) {
    uploadLinkBtn.addEventListener('click', () =>
      importImageFromLink(uploadLinkInput.value, uploadLinkBtn, uploadLinkInput)
    );
    uploadLinkInput.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        e.preventDefault();
        importImageFromLink(uploadLinkInput.value, uploadLinkBtn, uploadLinkInput);
      }
    });
  }
  if (sidebarImageLinkBtn && sidebarImageLinkInput) {
    sidebarImageLinkBtn.addEventListener('click', () =>
      importImageFromLink(sidebarImageLinkInput.value, sidebarImageLinkBtn, sidebarImageLinkInput)
    );
    sidebarImageLinkInput.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        e.preventDefault();
        importImageFromLink(sidebarImageLinkInput.value, sidebarImageLinkBtn, sidebarImageLinkInput);
      }
    });
  }

  // Multi-photo picker cancel
  if (els.mediaPickerCancelBtn && els.mediaPickerModal) {
    els.mediaPickerCancelBtn.addEventListener('click', () => {
      els.mediaPickerModal.classList.add('hidden');
    });
  }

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
