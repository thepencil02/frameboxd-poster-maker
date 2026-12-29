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
    paletteSource: 'image', // 'image' | 'theme' | 'custom'
    imagePalette: ['#14181c', '#2b3540', '#6c8094'],
    themePalette: ['#14181c', '#2b3540', '#6c8094'],
    themePaletteLabel: 'Classic Letterboxd theme',
    customPalette: ['#14181c', '#2b3540', '#6c8094'],
    gradientStyle: 'linear',
    gradientAngle: 155,
    layout: 'framed',
    zoom: 1,
    focusX: 0.5,
    focusY: 0.5,
    grain: true,
    showColorBar: true,
    feedbackEnabled: true,
    width: 1200,
    height: 1800
  };

  // Subtle Web Audio API UI sounds + Android haptics
  let audioCtx = null;
  function playFeedback(kind = 'tap') {
    if (!state.feedbackEnabled) return;
    // Haptic vibration (Android Chrome / APK WebView)
    if (navigator.vibrate) {
      try {
        if (kind === 'success') navigator.vibrate([12, 30, 18]);
        else if (kind === 'download') navigator.vibrate([16, 24, 24]);
        else if (kind === 'switch') navigator.vibrate(10);
        else navigator.vibrate(8);
      } catch {
        // ignore unsupported vibrate
      }
    }
    // Synthesized soft UI sound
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

      if (kind === 'success') {
        osc.type = 'sine';
        osc.frequency.setValueAtTime(523.25, now);
        osc.frequency.exponentialRampToValueAtTime(659.25, now + 0.08);
        gain.gain.setValueAtTime(0.055, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.22);
        osc.start(now);
        osc.stop(now + 0.23);
      } else if (kind === 'download') {
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(440, now);
        osc.frequency.exponentialRampToValueAtTime(880, now + 0.14);
        gain.gain.setValueAtTime(0.06, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.26);
        osc.start(now);
        osc.stop(now + 0.27);
      } else if (kind === 'switch') {
        osc.type = 'sine';
        osc.frequency.setValueAtTime(340, now);
        osc.frequency.exponentialRampToValueAtTime(460, now + 0.045);
        gain.gain.setValueAtTime(0.032, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.06);
        osc.start(now);
        osc.stop(now + 0.065);
      } else {
        osc.type = 'sine';
        osc.frequency.setValueAtTime(300, now);
        gain.gain.setValueAtTime(0.025, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.045);
        osc.start(now);
        osc.stop(now + 0.05);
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
    feedbackToggle: $('feedbackToggle'),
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
    if (state.paletteSource === 'theme') return state.themePalette.slice(0, 3);
    return state.customPalette.slice(0, 3);
  }

  function setActivePalette(cols) {
    if (state.paletteSource === 'image') state.imagePalette = cols.slice();
    else if (state.paletteSource === 'theme') state.themePalette = cols.slice();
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
    els.color1.value = normalizeHex(cols[0]);
    els.color2.value = normalizeHex(cols[1] || cols[0]);
    els.color3.value = normalizeHex(cols[2] || cols[1] || cols[0]);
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
    } else if (state.paletteSource === 'theme') {
      els.paletteThemeNote.textContent = state.themePaletteLabel;
      els.paletteMeta.textContent = 'Movie Theme Gradient';
    } else {
      els.paletteThemeNote.textContent = 'Custom gradient colors — pick any swatches below.';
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
    if (!file || !file.type.startsWith('image/')) {
      showToast('Please select a valid image file (PNG, JPG, WebP).');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => loadImageFromDataUrl(reader.result);
    reader.readAsDataURL(file);
  }

  function blobToDataUrl(blob) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result);
      reader.onerror = reject;
      reader.readAsDataURL(blob);
    });
  }

  async function importImageFromLink(rawUrl, btnEl, inputEl) {
    const url = (rawUrl || '').trim();
    if (!url || !/^https?:\/\//i.test(url)) {
      const msg = 'Paste a valid link starting with https://';
      if (els.uploadLinkNote) {
        els.uploadLinkNote.textContent = msg;
        els.uploadLinkNote.classList.add('error');
      }
      showToast(msg);
      return;
    }

    const prevText = btnEl.textContent;
    btnEl.disabled = true;
    btnEl.innerHTML = '<span class="spinner"></span>';
    if (els.uploadLinkNote) {
      els.uploadLinkNote.classList.remove('error');
      els.uploadLinkNote.textContent = 'Fetching image from link…';
    }

    try {
      let dataUrl = null;

      // 1. If running via local server (start-server.ps1), use /api/fetch-image (zero CORS taint!)
      if (window.location.protocol !== 'file:') {
        const res = await fetch(`/api/fetch-image?url=${encodeURIComponent(url)}`);
        if (res.ok && (res.headers.get('content-type') || '').startsWith('image/')) {
          const blob = await res.blob();
          dataUrl = await blobToDataUrl(blob);
        } else {
          let errMsg = 'Could not extract an image from that link.';
          try {
            const errJson = await res.json();
            if (errJson && errJson.error) errMsg = errJson.error;
          } catch {}
          // Only stop here if it's not a Twitter/X link we can retry client-side
          if (!/(?:twitter\.com|x\.com)\/[^/]+\/status\/\d+/i.test(url)) {
            throw new Error(errMsg);
          }
        }
      }

      // 2. Client-side CORS fallback for X / Twitter status URLs (works in APK & file:// too!)
      if (!dataUrl) {
        const twMatch = url.match(/(?:twitter\.com|x\.com)\/([^/]+)\/status\/(\d+)/i);
        if (twMatch) {
          const apiRes = await fetch(`https://api.fxtwitter.com/${twMatch[1]}/status/${twMatch[2]}`);
          if (apiRes.ok) {
            const data = await apiRes.json();
            const photoUrl =
              data?.tweet?.media?.photos?.[0]?.url ||
              data?.tweet?.media?.videos?.[0]?.thumbnail_url;
            if (photoUrl) {
              const imgRes = await fetch(photoUrl);
              if (imgRes.ok) {
                dataUrl = await blobToDataUrl(await imgRes.blob());
              }
            }
          }
        } else if (/\.(jpg|jpeg|png|webp|gif)(\?.*)?$/i.test(url)) {
          const imgRes = await fetch(url);
          if (imgRes.ok) {
            dataUrl = await blobToDataUrl(await imgRes.blob());
          }
        }
      }

      if (!dataUrl) {
        throw new Error('Could not fetch an image from that link. For Instagram/Pinterest, run via start-server.ps1 or upload the saved image.');
      }

      loadImageFromDataUrl(dataUrl);
      if (inputEl) inputEl.value = '';
      if (els.uploadLinkNote) {
        els.uploadLinkNote.textContent = 'Image imported! Enter the title below.';
        els.uploadLinkNote.classList.remove('error');
      }
      showToast('Image loaded from link!');
    } catch (err) {
      const msg = err?.message || 'Failed to load image from that link.';
      if (els.uploadLinkNote) {
        els.uploadLinkNote.textContent = msg;
        els.uploadLinkNote.classList.add('error');
      }
      showToast(msg);
    } finally {
      btnEl.disabled = false;
      btnEl.textContent = prevText;
    }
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
    // Dropzone & file input
    els.dropzone.addEventListener('click', () => els.fileInput.click());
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

    // Palette source choice (Image Colors vs Movie Theme vs Custom)
    els.paletteSourceTabs.querySelectorAll('button').forEach((btn) => {
      btn.addEventListener('click', () => {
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
      playFeedback('tap');
      state.grain = els.grainToggle.checked;
      render();
    });
    els.barToggle.addEventListener('change', () => {
      playFeedback('tap');
      state.showColorBar = els.barToggle.checked;
      render();
    });
    if (els.feedbackToggle) {
      els.feedbackToggle.addEventListener('change', () => {
        state.feedbackEnabled = els.feedbackToggle.checked;
        if (state.feedbackEnabled) playFeedback('switch');
      });
    }

    // Downloads
    els.downloadBtn.addEventListener('click', () => { playFeedback('download'); downloadPoster(); });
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
