// Curated cinematic Google Fonts + movie-accurate matching engine
(function (global) {
const FONT_LIBRARY = [
  {
    id: 'cinzel',
    family: 'Cinzel',
    label: 'Cinzel (Epic Serif)',
    category: 'Epic / Mythic / Period',
    weight: 600,
    style: 'normal',
    letterSpacing: 0.14,
    uppercase: true,
    googleSpec: 'Cinzel:wght@500;600;700',
    sample: 'DUNE'
  },
  {
    id: 'playfair',
    family: 'Playfair Display',
    label: 'Playfair Display (Classic Cinema)',
    category: 'Drama / Mafia / Classics',
    weight: 700,
    style: 'normal',
    letterSpacing: 0.03,
    uppercase: false,
    googleSpec: 'Playfair+Display:ital,wght@0,500;0,700;1,500;1,700',
    sample: 'The Godfather'
  },
  {
    id: 'playfair-italic',
    family: 'Playfair Display',
    label: 'Playfair Italic (Romantic Noir)',
    category: 'Romance / Arthouse',
    weight: 500,
    style: 'italic',
    letterSpacing: 0.02,
    uppercase: false,
    googleSpec: 'Playfair+Display:ital,wght@0,500;0,700;1,500;1,700',
    sample: 'In the Mood for Love'
  },
  {
    id: 'cormorant',
    family: 'Cormorant Garamond',
    label: 'Cormorant Garamond (Criterion Serif)',
    category: 'Prestige / A24 / Indie Drama',
    weight: 600,
    style: 'normal',
    letterSpacing: 0.06,
    uppercase: true,
    googleSpec: 'Cormorant+Garamond:ital,wght@0,400;0,600;0,700;1,400;1,600',
    sample: 'PARASITE'
  },
  {
    id: 'eb-garamond',
    family: 'EB Garamond',
    label: 'EB Garamond (Literary Vintage)',
    category: 'Period / Mystery / Literary',
    weight: 600,
    style: 'normal',
    letterSpacing: 0.04,
    uppercase: false,
    googleSpec: 'EB+Garamond:ital,wght@0,500;0,600;1,500',
    sample: 'Past Lives'
  },
  {
    id: 'orbitron',
    family: 'Orbitron',
    label: 'Orbitron (Cyberpunk Sci-Fi)',
    category: 'Sci-Fi / Cyberpunk / Futuristic',
    weight: 700,
    style: 'normal',
    letterSpacing: 0.12,
    uppercase: true,
    googleSpec: 'Orbitron:wght@500;700;800',
    sample: 'BLADE RUNNER 2049'
  },
  {
    id: 'michroma',
    family: 'Michroma',
    label: 'Michroma (Space Odyssey Wide)',
    category: 'Space / Hard Sci-Fi',
    weight: 400,
    style: 'normal',
    letterSpacing: 0.18,
    uppercase: true,
    googleSpec: 'Michroma',
    sample: 'INTERSTELLAR'
  },
  {
    id: 'bebas',
    family: 'Bebas Neue',
    label: 'Bebas Neue (Condensed Poster)',
    category: 'Action / Thriller / Blockbuster',
    weight: 400,
    style: 'normal',
    letterSpacing: 0.08,
    uppercase: true,
    googleSpec: 'Bebas+Neue',
    sample: 'WHIPLASH'
  },
  {
    id: 'anton',
    family: 'Anton',
    label: 'Anton (Bold Pulp Impact)',
    category: 'Crime / Pulp / Neo-Noir',
    weight: 400,
    style: 'normal',
    letterSpacing: 0.03,
    uppercase: true,
    googleSpec: 'Anton',
    sample: 'PULP FICTION'
  },
  {
    id: 'archivo-black',
    family: 'Archivo Black',
    label: 'Archivo Black (Anime Street Bold)',
    category: 'Anime / Action / Streetwear',
    weight: 400,
    style: 'normal',
    letterSpacing: 0.04,
    uppercase: true,
    googleSpec: 'Archivo+Black',
    sample: 'AKIRA'
  },
  {
    id: 'oswald',
    family: 'Oswald',
    label: 'Oswald (TV Prestige Condensed)',
    category: 'TV Drama / Thriller / Crime',
    weight: 600,
    style: 'normal',
    letterSpacing: 0.09,
    uppercase: true,
    googleSpec: 'Oswald:wght@400;500;600;700',
    sample: 'BREAKING BAD'
  },
  {
    id: 'montserrat',
    family: 'Montserrat',
    label: 'Montserrat (Clean Modern Wide)',
    category: 'Modern / Sci-Fi / Minimal',
    weight: 600,
    style: 'normal',
    letterSpacing: 0.18,
    uppercase: true,
    googleSpec: 'Montserrat:wght@400;500;600;700;800',
    sample: 'INCEPTION'
  },
  {
    id: 'josefin',
    family: 'Josefin Sans',
    label: 'Josefin Sans (Deco / Musical)',
    category: 'Musical / Retro / Art Deco',
    weight: 600,
    style: 'normal',
    letterSpacing: 0.14,
    uppercase: true,
    googleSpec: 'Josefin+Sans:wght@400;600;700',
    sample: 'LA LA LAND'
  },
  {
    id: 'shippori',
    family: 'Shippori Mincho',
    label: 'Shippori Mincho (Japanese Anime Serif)',
    category: 'Anime / Fantasy / Ghibli',
    weight: 600,
    style: 'normal',
    letterSpacing: 0.08,
    uppercase: false,
    googleSpec: 'Shippori+Mincho:wght@500;600;700',
    sample: 'Spirited Away'
  },
  {
    id: 'tenor',
    family: 'Tenor Sans',
    label: 'Tenor Sans (Poetic Anime / Indie)',
    category: 'Anime Romance / Dreamy Indie',
    weight: 400,
    style: 'normal',
    letterSpacing: 0.1,
    uppercase: true,
    googleSpec: 'Tenor+Sans',
    sample: 'YOUR NAME'
  },
  {
    id: 'share-tech',
    family: 'Share Tech Mono',
    label: 'Share Tech Mono (Terminal / Hacker)',
    category: 'Cyber / Tech / Dystopian',
    weight: 400,
    style: 'normal',
    letterSpacing: 0.09,
    uppercase: true,
    googleSpec: 'Share+Tech+Mono',
    sample: 'THE MATRIX'
  },
  {
    id: 'creepster-alt',
    family: 'Syne',
    label: 'Syne (Avant-Garde / Horror / Indie)',
    category: 'Horror / Psychological / Experimental',
    weight: 700,
    style: 'normal',
    letterSpacing: 0.04,
    uppercase: true,
    googleSpec: 'Syne:wght@600;700;800',
    sample: 'MIDSOMMAR'
  },
  {
    id: 'yellowtail',
    family: 'Yellowtail',
    label: 'Yellowtail (80s Neon Script)',
    category: 'Synthwave / Retro Noir / Neon',
    weight: 400,
    style: 'normal',
    letterSpacing: 0.01,
    uppercase: false,
    googleSpec: 'Yellowtail',
    sample: 'Drive'
  },
  {
    id: 'righteous',
    family: 'Righteous',
    label: 'Righteous (Retro Funk / Groovy)',
    category: 'Retro Sci-Fi / Anime Jazz',
    weight: 400,
    style: 'normal',
    letterSpacing: 0.07,
    uppercase: true,
    googleSpec: 'Righteous',
    sample: 'COWBOY BEBOP'
  },
  {
    id: 'lora',
    family: 'Lora',
    label: 'Lora (Warm Editorial Serif)',
    category: 'Warm Drama / Coming-of-Age',
    weight: 600,
    style: 'normal',
    letterSpacing: 0.02,
    uppercase: false,
    googleSpec: 'Lora:ital,wght@0,500;0,600;1,500',
    sample: 'Portrait of a Lady'
  }
];

const BODY_FONT_FAMILY = 'Inter';

// Exact iconic title -> font id mappings
const TITLE_FONT_MAP = {
  'dune': 'cinzel',
  'dune: part two': 'cinzel',
  'the lord of the rings': 'cinzel',
  'gladiator': 'cinzel',
  'oppenheimer': 'montserrat',
  'interstellar': 'michroma',
  'arrival': 'michroma',
  '2001: a space odyssey': 'michroma',
  'inception': 'montserrat',
  'tenet': 'montserrat',
  'blade runner': 'orbitron',
  'blade runner 2049': 'orbitron',
  'the matrix': 'share-tech',
  'mr. robot': 'share-tech',
  'serial experiments lain': 'share-tech',
  'the godfather': 'playfair',
  'the godfather part ii': 'playfair',
  'goodfellas': 'anton',
  'pulp fiction': 'anton',
  'taxi driver': 'anton',
  'fight club': 'bebas',
  'se7en': 'bebas',
  'whiplash': 'bebas',
  'drive': 'yellowtail',
  'parasite': 'cormorant',
  'memories of murder': 'cormorant',
  'oldboy': 'oswald',
  'in the mood for love': 'playfair-italic',
  'chungking express': 'playfair-italic',
  'call me by your name': 'playfair-italic',
  'past lives': 'eb-garamond',
  'the grand budapest hotel': 'josefin',
  'la la land': 'josefin',
  'the great gatsby': 'josefin',
  'spirited away': 'shippori',
  'princess mononoke': 'shippori',
  'howl\'s moving castle': 'shippori',
  'my neighbor totoro': 'shippori',
  'the boy and the heron': 'shippori',
  'your name': 'tenor',
  'your name.': 'tenor',
  'weathering with you': 'tenor',
  'suzume': 'tenor',
  'akira': 'archivo-black',
  'neon genesis evangelion': 'shippori',
  'attack on titan': 'cinzel',
  'cowboy bebop': 'righteous',
  'samurai champloo': 'righteous',
  'spider-man: into the spider-verse': 'archivo-black',
  'everything everywhere all at once': 'creepster-alt',
  'midsommar': 'creepster-alt',
  'hereditary': 'cormorant',
  'the lighthouse': 'cormorant',
  'poor things': 'eb-garamond',
  'breaking bad': 'oswald',
  'better call saul': 'oswald',
  'succession': 'playfair',
  'the bear': 'archivo-black',
  'severance': 'montserrat',
  'stranger things': 'playfair',
  'true detective': 'oswald',
  'twin peaks': 'lora',
  'arcane': 'cinzel',
  'death note': 'cinzel',
  'jujutsu kaisen': 'archivo-black',
  'demon slayer': 'shippori',
  'vinland saga': 'cinzel',
  'perfect blue': 'creepster-alt',
  'paprika': 'righteous'
};

function getFontById(id) {
  return FONT_LIBRARY.find((f) => f.id === id) || FONT_LIBRARY[0];
}

function matchFontForMedia({ title = '', genres = [], mediaType = 'movie', year = '' }) {
  const normalized = title.toLowerCase().trim();

  // 1. Exact iconic title match
  if (TITLE_FONT_MAP[normalized]) {
    const id = TITLE_FONT_MAP[normalized];
    const font = getFontById(id);
    return {
      font,
      reason: `Matched iconic title style for "${title}"`
    };
  }

  // 2. Partial match on iconic titles
  for (const [key, id] of Object.entries(TITLE_FONT_MAP)) {
    if (key.length > 4 && (normalized.includes(key) || key.includes(normalized))) {
      return {
        font: getFontById(id),
        reason: `Inspired by "${key}" title typography`
      };
    }
  }

  // 3. Genre / media type heuristic match
  const genreText = genres.join(' ').toLowerCase();
  const numYear = parseInt(year, 10) || 2000;

  if (mediaType === 'anime') {
    if (/cyber|sci-fi|mecha|space/.test(genreText)) {
      return { font: getFontById('orbitron'), reason: 'Matched Sci-Fi Anime display style' };
    }
    if (/action|shonen|sports|fighting/.test(genreText)) {
      return { font: getFontById('archivo-black'), reason: 'Matched Bold Action Anime lettering' };
    }
    if (/romance|slice of life|drama|school/.test(genreText)) {
      return { font: getFontById('tenor'), reason: 'Matched Poetic Anime typography' };
    }
    if (/horror|psychological|mystery/.test(genreText)) {
      return { font: getFontById('creepster-alt'), reason: 'Matched Psychological Anime style' };
    }
    return { font: getFontById('shippori'), reason: 'Matched Classic Japanese Mincho serif' };
  }

  if (/sci-fi|science fiction|cyberpunk/.test(genreText)) {
    if (/space|galaxy|interstellar|mars|moon/.test(normalized + ' ' + genreText)) {
      return { font: getFontById('michroma'), reason: 'Matched Space Sci-Fi wide typography' };
    }
    return { font: getFontById('orbitron'), reason: 'Matched Sci-Fi futuristic display' };
  }
  if (/horror|thriller|supernatural/.test(genreText)) {
    return { font: getFontById('creepster-alt'), reason: 'Matched Horror / Psychological display' };
  }
  if (/crime|mafia|gangster|noir/.test(genreText)) {
    return { font: getFontById(numYear < 1985 ? 'playfair' : 'anton'), reason: 'Matched Crime & Neo-Noir poster style' };
  }
  if (/romance|love/.test(genreText)) {
    return { font: getFontById('playfair-italic'), reason: 'Matched Romantic Cinema italic serif' };
  }
  if (/musical|music|jazz/.test(genreText)) {
    return { font: getFontById('josefin'), reason: 'Matched Musical / Art Deco style' };
  }
  if (/fantasy|adventure|epic|history|war|myth/.test(genreText)) {
    return { font: getFontById('cinzel'), reason: 'Matched Epic / Period serif typography' };
  }
  if (/action|spy|heist/.test(genreText)) {
    return { font: getFontById('bebas'), reason: 'Matched Condensed Action poster display' };
  }
  if (/comedy|indie|documentary/.test(genreText)) {
    return { font: getFontById('lora'), reason: 'Matched Warm Editorial Indie serif' };
  }
  if (mediaType === 'show') {
    return { font: getFontById('oswald'), reason: 'Matched Prestige TV Series title style' };
  }
  if (numYear < 1975) {
    return { font: getFontById('eb-garamond'), reason: 'Matched Classic Era serif typography' };
  }
  return { font: getFontById('cormorant'), reason: 'Matched Prestige Cinema serif' };
}

// Preload all Google Fonts used by the studio so Canvas export uses exact fonts
let fontsLoadedPromise = null;
function ensureGoogleFontsLoaded() {
  if (fontsLoadedPromise) return fontsLoadedPromise;

  const specs = Array.from(new Set(FONT_LIBRARY.map((f) => f.googleSpec)));
  const url = `https://fonts.googleapis.com/css2?family=Inter:wght@300;400;500;600;700&${specs.map((s) => `family=${s}`).join('&')}&display=swap`;

  const link = document.createElement('link');
  link.rel = 'stylesheet';
  link.href = url;
  document.head.appendChild(link);

  fontsLoadedPromise = new Promise((resolve) => {
    link.addEventListener('load', () => {
      if (document.fonts && document.fonts.ready) {
        document.fonts.ready.then(resolve).catch(resolve);
      } else {
        resolve();
      }
    });
    link.addEventListener('error', () => resolve());
    // Safety timeout in case offline
    setTimeout(resolve, 2500);
  });

  return fontsLoadedPromise;
}

async function waitForFont(fontObj) {
  if (!document.fonts || !document.fonts.load) return;
  try {
    const spec = `${fontObj.style === 'italic' ? 'italic ' : ''}${fontObj.weight} 48px "${fontObj.family}"`;
    await Promise.race([
      document.fonts.load(spec),
      new Promise((resolve) => setTimeout(resolve, 1800))
    ]);
  } catch {
    // gracefully fall back
  }
}

global.PosterFonts = {
  FONT_LIBRARY,
  BODY_FONT_FAMILY,
  getFontById,
  matchFontForMedia,
  ensureGoogleFontsLoaded,
  waitForFont
};
})(window);
