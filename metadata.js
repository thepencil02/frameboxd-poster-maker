// Metadata lookup engine with Letterboxd support:
(function (global) {
// 1. Optional local proxy (/api/letterboxd) when running start-server.ps1 (real Letterboxd scrape)
// 2. Live CORS APIs: Jikan (Anime), TVMaze (Shows), iTunes Search (Movies), Wikipedia (Fallback)
// 3. Curated iconic Letterboxd catalog for instant offline-ready matches
// 4. Smart Letterboxd URL / snippet parser

function slugifyLetterboxd(title) {
  return title
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/['’]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

function buildLetterboxdUrl(title, year = '') {
  const slug = slugifyLetterboxd(title);
  if (!slug) return 'https://letterboxd.com/';
  return `https://letterboxd.com/film/${slug}/`;
}

function buildLetterboxdSearchUrl(title) {
  return `https://letterboxd.com/search/${encodeURIComponent(title.trim())}/`;
}

function stripHtml(html = '') {
  const tmp = document.createElement('div');
  tmp.innerHTML = html;
  return (tmp.textContent || tmp.innerText || '').replace(/\s+/g, ' ').trim();
}

// Produce a meaningful overview that ALWAYS ends on a complete sentence (like a Google Knowledge card)
function toCompleteSentenceDescription(rawText, maxChars = 280) {
  if (!rawText) return '';
  const clean = stripHtml(rawText)
    .replace(/\[[^\]]*\]/g, '') // strip [Written by ...] and [1] citations
    .replace(/\(Source:.*?\)/gi, '')
    .replace(/\s+/g, ' ')
    .trim();

  if (!clean) return '';

  // Split into sentences while avoiding common abbreviations like "Dr.", "Mr.", "J."
  const protectedText = clean
    .replace(/\b(Mr|Mrs|Ms|Dr|Prof|Sr|Jr|St|No|Vol|vs)\./gi, '$1__DOT__')
    .replace(/\b([A-Z])\./g, '$1__DOT__');

  const rawSentences = protectedText
    .match(/[^.!?]+[.!?]+(?:\s|$)/g)
    ?.map((s) => s.replace(/__DOT__/g, '.').trim())
    .filter((s) => s.length > 18) || [];

  if (!rawSentences.length) {
    // Ensure it ends cleanly with a period
    return /[.!?]$/.test(clean) ? clean : clean.replace(/[,;:\s]+$/, '') + '.';
  }

  let result = '';
  for (const sentence of rawSentences) {
    const candidate = result ? `${result} ${sentence}` : sentence;
    if (candidate.length <= maxChars) {
      result = candidate;
    } else if (!result) {
      // Always keep at least the full first sentence so it stays meaningful & ends correctly
      result = sentence;
      break;
    } else {
      break;
    }
  }

  return result.trim();
}

function cleanDescription(rawText) {
  return toCompleteSentenceDescription(rawText, 280);
}

// Keep alias for backwards compatibility
function toTwoLineDescription(rawText) {
  return toCompleteSentenceDescription(rawText, 280);
}

// Built-in instant curated catalog (movies, shows, anime)
const CURATED_CATALOG = [
  {
    title: 'Interstellar',
    year: '2014',
    director: 'Christopher Nolan',
    directorLabel: 'DIRECTED BY',
    mediaType: 'movie',
    genres: ['Science Fiction', 'Drama', 'Adventure'],
    description: 'When Earth becomes uninhabitable, a team of explorers travels through a wormhole in search of a new home for humanity.',
    letterboxdSlug: 'interstellar',
    source: 'Letterboxd Curated'
  },
  {
    title: 'Blade Runner 2049',
    year: '2017',
    director: 'Denis Villeneuve',
    directorLabel: 'DIRECTED BY',
    mediaType: 'movie',
    genres: ['Science Fiction', 'Neo-Noir', 'Mystery'],
    description: 'A young blade runner’s discovery of a long-buried secret leads him to track down former blade runner Rick Deckard.',
    letterboxdSlug: 'blade-runner-2049',
    source: 'Letterboxd Curated'
  },
  {
    title: 'Dune',
    year: '2021',
    director: 'Denis Villeneuve',
    directorLabel: 'DIRECTED BY',
    mediaType: 'movie',
    genres: ['Science Fiction', 'Adventure', 'Epic'],
    description: 'A gifted young noble must travel to the most dangerous planet in the universe to ensure the future of his family and people.',
    letterboxdSlug: 'dune-2021',
    source: 'Letterboxd Curated'
  },
  {
    title: 'Dune: Part Two',
    year: '2024',
    director: 'Denis Villeneuve',
    directorLabel: 'DIRECTED BY',
    mediaType: 'movie',
    genres: ['Science Fiction', 'Adventure', 'Epic'],
    description: 'Paul Atreides unites with the Fremen on a path of revenge against the conspirators who destroyed his family.',
    letterboxdSlug: 'dune-part-two',
    source: 'Letterboxd Curated'
  },
  {
    title: 'Parasite',
    originalTitle: '기생충',
    year: '2019',
    director: 'Bong Joon-ho',
    directorLabel: 'DIRECTED BY',
    mediaType: 'movie',
    genres: ['Thriller', 'Drama', 'Comedy'],
    description: 'Greed and class discrimination threaten the newly formed symbiotic relationship between a wealthy family and a struggling clan.',
    letterboxdSlug: 'parasite-2019',
    source: 'Letterboxd Curated'
  },
  {
    title: 'In the Mood for Love',
    originalTitle: '花樣年華',
    year: '2000',
    director: 'Wong Kar-wai',
    directorLabel: 'DIRECTED BY',
    mediaType: 'movie',
    genres: ['Romance', 'Drama'],
    description: 'Two neighbors in 1962 Hong Kong form a deep bond after both suspect their spouses of extramarital affairs.',
    letterboxdSlug: 'in-the-mood-for-love',
    source: 'Letterboxd Curated'
  },
  {
    title: 'Spirited Away',
    originalTitle: '千と千尋の神隠し',
    year: '2001',
    director: 'Hayao Miyazaki',
    directorLabel: 'DIRECTED BY',
    mediaType: 'anime',
    genres: ['Anime', 'Fantasy', 'Adventure'],
    description: 'A sullen young girl wanders into a world ruled by gods and spirits, where humans are transformed into beasts.',
    letterboxdSlug: 'spirited-away',
    source: 'Letterboxd Curated'
  },
  {
    title: 'Your Name.',
    originalTitle: '君の名は。',
    year: '2016',
    director: 'Makoto Shinkai',
    directorLabel: 'DIRECTED BY',
    mediaType: 'anime',
    genres: ['Anime', 'Romance', 'Fantasy'],
    description: 'Two strangers find themselves inexplicably swapping bodies across distance and time as a comet approaches Earth.',
    letterboxdSlug: 'your-name',
    source: 'Letterboxd Curated'
  },
  {
    title: 'Akira',
    originalTitle: 'アキラ',
    year: '1988',
    director: 'Katsuhiro Otomo',
    directorLabel: 'DIRECTED BY',
    mediaType: 'anime',
    genres: ['Anime', 'Cyberpunk', 'Action', 'Sci-Fi'],
    description: 'In dystopian Neo-Tokyo, a biker gang member’s latent telekinetic powers threaten to plunge the city into chaos.',
    letterboxdSlug: 'akira',
    source: 'Letterboxd Curated'
  },
  {
    title: 'Cowboy Bebop',
    originalTitle: 'カウボーイビバップ',
    year: '1998',
    director: 'Shinichiro Watanabe',
    directorLabel: 'DIRECTED BY',
    mediaType: 'anime',
    genres: ['Anime', 'Sci-Fi', 'Noir', 'Action'],
    description: 'A ragtag crew of bounty hunters drifts through the solar system chasing criminals and outrunning their own pasts.',
    letterboxdSlug: 'cowboy-bebop',
    source: 'Letterboxd Curated'
  },
  {
    title: 'Neon Genesis Evangelion',
    originalTitle: '新世紀エヴァンゲリオン',
    year: '1995',
    director: 'Hideaki Anno',
    directorLabel: 'DIRECTED BY',
    mediaType: 'anime',
    genres: ['Anime', 'Sci-Fi', 'Psychological', 'Mecha'],
    description: 'Reluctant teenagers pilot giant biomechanical machines to defend Tokyo-3 from enigmatic beings called Angels.',
    letterboxdSlug: 'neon-genesis-evangelion',
    source: 'Letterboxd Curated'
  },
  {
    title: 'Attack on Titan',
    originalTitle: '進撃の巨人',
    year: '2013',
    director: 'Tetsuro Araki',
    directorLabel: 'DIRECTED BY',
    mediaType: 'anime',
    genres: ['Anime', 'Action', 'Dark Fantasy'],
    description: 'Humanity fights for survival behind towering walls against colossal man-eating Titans lurking beyond.',
    letterboxdSlug: 'attack-on-titan',
    source: 'Letterboxd Curated'
  },
  {
    title: 'The Godfather',
    year: '1972',
    director: 'Francis Ford Coppola',
    directorLabel: 'DIRECTED BY',
    mediaType: 'movie',
    genres: ['Crime', 'Drama', 'Mafia'],
    description: 'The aging patriarch of an organized crime dynasty transfers control of his clandestine empire to his reluctant son.',
    letterboxdSlug: 'the-godfather',
    source: 'Letterboxd Curated'
  },
  {
    title: 'Pulp Fiction',
    year: '1994',
    director: 'Quentin Tarantino',
    directorLabel: 'DIRECTED BY',
    mediaType: 'movie',
    genres: ['Crime', 'Drama', 'Thriller'],
    description: 'The lives of two mob hitmen, a boxer, and a pair of diner bandits intertwine in four tales of violence and redemption.',
    letterboxdSlug: 'pulp-fiction',
    source: 'Letterboxd Curated'
  },
  {
    title: 'Drive',
    year: '2011',
    director: 'Nicolas Winding Refn',
    directorLabel: 'DIRECTED BY',
    mediaType: 'movie',
    genres: ['Crime', 'Neo-Noir', 'Thriller'],
    description: 'A mysterious Hollywood stuntman and getaway driver gets pulled into a brutal heist to protect his neighbor.',
    letterboxdSlug: 'drive-2011',
    source: 'Letterboxd Curated'
  },
  {
    title: 'La La Land',
    year: '2016',
    director: 'Damien Chazelle',
    directorLabel: 'DIRECTED BY',
    mediaType: 'movie',
    genres: ['Musical', 'Romance', 'Drama'],
    description: 'A jazz pianist and an aspiring actress chase their dreams in Los Angeles while fighting to keep their love alive.',
    letterboxdSlug: 'la-la-land',
    source: 'Letterboxd Curated'
  },
  {
    title: 'Whiplash',
    year: '2014',
    director: 'Damien Chazelle',
    directorLabel: 'DIRECTED BY',
    mediaType: 'movie',
    genres: ['Drama', 'Music', 'Thriller'],
    description: 'A young jazz drummer enrolls at a ruthless conservatory where an abusive instructor pushes him to the edge of sanity.',
    letterboxdSlug: 'whiplash-2014',
    source: 'Letterboxd Curated'
  },
  {
    title: 'The Grand Budapest Hotel',
    year: '2014',
    director: 'Wes Anderson',
    directorLabel: 'DIRECTED BY',
    mediaType: 'movie',
    genres: ['Comedy', 'Drama', 'Indie'],
    description: 'A legendary concierge and his young lobby boy become entangled in the theft of a priceless Renaissance painting.',
    letterboxdSlug: 'the-grand-budapest-hotel',
    source: 'Letterboxd Curated'
  },
  {
    title: 'Oppenheimer',
    year: '2023',
    director: 'Christopher Nolan',
    directorLabel: 'DIRECTED BY',
    mediaType: 'movie',
    genres: ['History', 'Drama', 'Biography'],
    description: 'The story of physicist J. Robert Oppenheimer and his pivotal role in developing the first atomic bomb.',
    letterboxdSlug: 'oppenheimer-2023',
    source: 'Letterboxd Curated'
  },
  {
    title: 'The Matrix',
    year: '1999',
    director: 'Lana & Lilly Wachowski',
    directorLabel: 'DIRECTED BY',
    mediaType: 'movie',
    genres: ['Science Fiction', 'Action', 'Cyberpunk'],
    description: 'A computer hacker learns the world he knows is a simulated reality and joins a rebellion against the machines.',
    letterboxdSlug: 'the-matrix',
    source: 'Letterboxd Curated'
  },
  {
    title: 'Midsommar',
    year: '2019',
    director: 'Ari Aster',
    directorLabel: 'DIRECTED BY',
    mediaType: 'movie',
    genres: ['Horror', 'Mystery', 'Drama'],
    description: 'A grieving woman joins her boyfriend at a secluded Swedish midsummer festival that descends into pagan terror.',
    letterboxdSlug: 'midsommar',
    source: 'Letterboxd Curated'
  },
  {
    title: 'Everything Everywhere All at Once',
    year: '2022',
    director: 'Daniel Kwan & Daniel Scheinert',
    directorLabel: 'DIRECTED BY',
    mediaType: 'movie',
    genres: ['Science Fiction', 'Adventure', 'Comedy'],
    description: 'An exhausted laundromat owner is swept into a multiverse adventure where only she can save reality.',
    letterboxdSlug: 'everything-everywhere-all-at-once',
    source: 'Letterboxd Curated'
  },
  {
    title: 'Past Lives',
    year: '2023',
    director: 'Celine Song',
    directorLabel: 'DIRECTED BY',
    mediaType: 'movie',
    genres: ['Romance', 'Drama'],
    description: 'Two deeply connected childhood sweethearts reunite in New York for one fateful week to confront destiny and choices.',
    letterboxdSlug: 'past-lives',
    source: 'Letterboxd Curated'
  },
  {
    title: 'Breaking Bad',
    year: '2008',
    director: 'Vince Gilligan',
    directorLabel: 'CREATED BY',
    mediaType: 'show',
    genres: ['Crime', 'Drama', 'Thriller'],
    description: 'A struggling chemistry teacher diagnosed with cancer turns to manufacturing methamphetamine to secure his family’s future.',
    letterboxdSlug: 'breaking-bad',
    source: 'Letterboxd Curated'
  },
  {
    title: 'Succession',
    year: '2018',
    director: 'Jesse Armstrong',
    directorLabel: 'CREATED BY',
    mediaType: 'show',
    genres: ['Drama', 'Comedy'],
    description: 'The dysfunctional Roy family fights for control of a global media empire as their aging patriarch begins to step back.',
    letterboxdSlug: 'succession',
    source: 'Letterboxd Curated'
  },
  {
    title: 'Severance',
    year: '2022',
    director: 'Dan Erickson',
    directorLabel: 'CREATED BY',
    mediaType: 'show',
    genres: ['Science Fiction', 'Thriller', 'Mystery'],
    description: 'Employees undergo a surgical procedure to separate work memories from personal life, uncovering a chilling conspiracy.',
    letterboxdSlug: 'severance',
    source: 'Letterboxd Curated'
  },
  {
    title: 'Oldboy',
    originalTitle: '올드보이',
    year: '2003',
    director: 'Park Chan-wook',
    directorLabel: 'DIRECTED BY',
    mediaType: 'movie',
    genres: ['Thriller', 'Action', 'Mystery'],
    description: 'After being inexplicably imprisoned for fifteen years, a man is released and given five days to find his captor.',
    letterboxdSlug: 'oldboy',
    source: 'Letterboxd Curated'
  },
  {
    title: 'Se7en',
    year: '1995',
    director: 'David Fincher',
    directorLabel: 'DIRECTED BY',
    mediaType: 'movie',
    genres: ['Crime', 'Mystery', 'Thriller'],
    description: 'Two detectives hunt a calculating serial killer who uses the seven deadly sins as the motif for his murders.',
    letterboxdSlug: 'se7en',
    source: 'Letterboxd Curated'
  },
  {
    title: 'Spider-Man: Into the Spider-Verse',
    year: '2018',
    director: 'Bob Persichetti, Peter Ramsey & Rodney Rothman',
    directorLabel: 'DIRECTED BY',
    mediaType: 'movie',
    genres: ['Animation', 'Action', 'Adventure', 'Sci-Fi'],
    description: 'Teenager Miles Morales becomes Spider-Man and teams up with heroes from alternate dimensions to stop a looming threat.',
    letterboxdSlug: 'spider-man-into-the-spider-verse',
    source: 'Letterboxd Curated'
  }
];

function findCurated(query, mediaType = 'auto') {
  const q = query.toLowerCase().trim().replace(/\.$/, '');
  if (!q) return null;

  // Exact title or slug match first
  let hit = CURATED_CATALOG.find(
    (item) =>
      item.title.toLowerCase().replace(/\.$/, '') === q ||
      item.letterboxdSlug === slugifyLetterboxd(q)
  );
  if (hit) return { ...hit, letterboxdUrl: `https://letterboxd.com/film/${hit.letterboxdSlug}/` };

  // Prefix / substring match respecting mediaType if specified
  const pool =
    mediaType !== 'auto'
      ? CURATED_CATALOG.filter((c) => c.mediaType === mediaType)
      : CURATED_CATALOG;

  hit = pool.find((item) => item.title.toLowerCase().includes(q) && q.length >= 3);
  if (hit) return { ...hit, letterboxdUrl: `https://letterboxd.com/film/${hit.letterboxdSlug}/` };

  return null;
}

// 1. Optional local proxy (available when launched via start-server.ps1)
async function tryLocalLetterboxdProxy(query) {
  if (window.location.protocol === 'file:') return null;
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 5000);
    const res = await fetch(`/api/letterboxd?q=${encodeURIComponent(query)}`, {
      signal: controller.signal
    });
    clearTimeout(timer);
    if (!res.ok) return null;
    const data = await res.json();
    if (data && data.title) {
      return {
        title: data.title,
        originalTitle: data.originalTitle || '',
        year: data.year || '',
        director: data.director || '',
        directorLabel: 'DIRECTED BY',
        credits: {
          'DIRECTED BY': data.director || '',
          'CREATED BY': data.creator || '',
          'STUDIO': data.studio || ''
        },
        mediaType: 'movie',
        genres: data.genres || [],
        description: cleanDescription(data.description || ''),
        letterboxdUrl: data.letterboxdUrl || buildLetterboxdUrl(data.title),
        source: 'Letterboxd (Live)'
      };
    }
  } catch {
    return null;
  }
  return null;
}

// 2. Jikan API (MyAnimeList) — CORS enabled, great for anime series & movies
async function fetchJikanAnime(query) {
  try {
    const res = await fetch(`https://api.jikan.moe/v4/anime?q=${encodeURIComponent(query)}&limit=3&sfw=true`);
    if (!res.ok) return null;
    const json = await res.json();
    const item = json?.data?.[0];
    if (!item) return null;

    let director = '';
    let creator = '';
    const studioName = (item.studios || []).map((s) => s.name).filter(Boolean).slice(0, 2).join(', ');
    try {
      const staffRes = await fetch(`https://api.jikan.moe/v4/anime/${item.mal_id}/staff`);
      if (staffRes.ok) {
        const staffJson = await staffRes.json();
        const staffList = staffJson?.data || [];
        const fmtName = (raw) =>
          raw && raw.includes(',') ? raw.split(',').map((p) => p.trim()).reverse().join(' ') : raw || '';
        const dirEntry = staffList.find((s) =>
          (s.positions || []).some((p) => /^director$/i.test(p.trim()))
        );
        const creatorEntry = staffList.find((s) =>
          (s.positions || []).some((p) => /original creator|series composition|script/i.test(p))
        );
        if (dirEntry?.person?.name) director = fmtName(dirEntry.person.name);
        if (creatorEntry?.person?.name) creator = fmtName(creatorEntry.person.name);
      }
    } catch {
      // fallback to studio below
    }
    if (!director && studioName) {
      director = studioName;
    }

    const title = item.title_english || item.title;
    const rawOriginal = item.title_japanese || (item.title && item.title.toLowerCase() !== title.toLowerCase() ? item.title : '');
    const originalTitle = rawOriginal && rawOriginal.toLowerCase().trim() !== title.toLowerCase().trim() ? rawOriginal.trim() : '';
    const year = item.year ? String(item.year) : item.aired?.prop?.from?.year ? String(item.aired.prop.from.year) : '';
    const genres = [
      'Anime',
      ...(item.genres || []).map((g) => g.name),
      ...(item.themes || []).map((t) => t.name)
    ];

    return {
      title,
      originalTitle,
      year,
      director: director || studioName || 'Unknown Director',
      directorLabel: director === studioName ? 'STUDIO' : 'DIRECTED BY',
      credits: {
        'DIRECTED BY': director || '',
        'CREATED BY': creator || '',
        'STUDIO': studioName || ''
      },
      mediaType: 'anime',
      genres,
      description: cleanDescription(item.synopsis || ''),
      letterboxdUrl: buildLetterboxdUrl(title),
      source: 'MyAnimeList (Jikan)'
    };
  } catch {
    return null;
  }
}

// 3. TVMaze API — CORS enabled, great for TV shows
async function fetchTVMazeShow(query) {
  try {
    const res = await fetch(`https://api.tvmaze.com/search/shows?q=${encodeURIComponent(query)}`);
    if (!res.ok) return null;
    const list = await res.json();
    const show = list?.[0]?.show;
    if (!show) return null;

    let creator = '';
    try {
      const crewRes = await fetch(`https://api.tvmaze.com/shows/${show.id}/crew`);
      if (crewRes.ok) {
        const crew = await crewRes.json();
        const found = crew.find((c) => /creator|showrunner/i.test(c.type || ''));
        if (found?.person?.name) creator = found.person.name;
      }
    } catch {
      // ignore
    }

    const year = show.premiered ? show.premiered.slice(0, 4) : '';
    return {
      title: show.name,
      year,
      director: creator || show.network?.name || 'TV Series',
      directorLabel: creator ? 'CREATED BY' : 'NETWORK',
      mediaType: 'show',
      genres: show.genres || ['Drama'],
      description: cleanDescription(show.summary || ''),
      letterboxdUrl: buildLetterboxdUrl(show.name),
      source: 'TVMaze'
    };
  } catch {
    return null;
  }
}

// 4. iTunes Search API — great for movies with exact director & description
async function fetchiTunesMovie(query) {
  try {
    const res = await fetch(
      `https://itunes.apple.com/search?term=${encodeURIComponent(query)}&media=movie&entity=movie&limit=5`
    );
    if (!res.ok) return null;
    const json = await res.json();
    const results = json?.results || [];
    if (!results.length) return null;

    const qLow = query.toLowerCase().trim();
    const best =
      results.find((r) => (r.trackName || '').toLowerCase() === qLow) ||
      results[0];

    const year = best.releaseDate ? best.releaseDate.slice(0, 4) : '';
    return {
      title: best.trackName || query,
      year,
      director: best.artistName || 'Unknown Director',
      directorLabel: 'DIRECTED BY',
      mediaType: 'movie',
      genres: best.primaryGenreName ? [best.primaryGenreName] : [],
      description: cleanDescription(best.longDescription || best.shortDescription || ''),
      letterboxdUrl: buildLetterboxdUrl(best.trackName || query),
      source: 'iTunes Film DB'
    };
  } catch {
    return null;
  }
}

// Clean a candidate native title extracted from Wikipedia wikitext/extract
function cleanOriginalTitleCandidate(raw, englishTitle = '') {
  if (!raw) return '';
  let s = raw
    .replace(/<ref[^>]*>[\s\S]*?<\/ref>/gi, '')
    .replace(/<ref[^>]*\/>/gi, '')
    .replace(/<[^>]+>/g, '')
    .replace(/<!--[\s\S]*?-->/g, '')
    .replace(/\[\[([^\]|]+)\|([^\]]+)\]\]/g, '$2')
    .replace(/\[\[([^\]]+)\]\]/g, '$1')
    .replace(/''+/g, '')
    .replace(/&nbsp;/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

  const langMatch = s.match(/\{\{(?:lang(?:-[a-z-]+)?|nihongo\d*|native name|zh|ko|ja|hi|ta|te|ml|kn|fr|es|de|it|pt|ru|ar|fa|tr)\|([^}]+)\}\}/i);
  if (langMatch) {
    const parts = langMatch[1].split('|').map((p) => p.trim()).filter((p) => p && !/^[a-z]{2,3}(-[a-z]+)?$/i.test(p) && !/^(t|lit|p|s|c|r|links)=/i.test(p));
    const nonAscii = parts.find((p) => /[^\x00-\x7F]/.test(p));
    s = nonAscii || parts[0] || '';
  }

  s = s.replace(/\{\{[^}]*\}\}/g, '').replace(/[{}]/g, '').replace(/^[,;:\-–—\s]+|[,;:\-–—\s]+$/g, '').trim();
  if (!s || s.length < 2 || s.length > 80) return '';
  if (s.toLowerCase() === (englishTitle || '').toLowerCase().trim()) return '';
  if (/^(see below|n\/a|none|unknown|\d+)$/i.test(s)) return '';
  return s;
}

// Extract native/original title from Wikipedia wikitext & opening paragraph
function extractOriginalTitleFromWiki(wikitext = '', extract = '', englishTitle = '') {
  const fieldRe = /^\s*\|\s*(?:native_name|native_title|original_title|original_name|japanese|korean|chinese|mandarin|cantonese|hindi|tamil|telugu|malayalam|kannada|bengali|marathi|punjabi|french|spanish|german|italian|portuguese|russian|persian|arabic|turkish|thai|vietnamese|indonesian)\s*=\s*(.+)$/gim;
  let m;
  while ((m = fieldRe.exec(wikitext)) !== null) {
    const cand = cleanOriginalTitleCandidate(m[1], englishTitle);
    if (cand) return cand;
  }

  const nonLatinRe = /\(([^()]*[\u3040-\u30ff\u3400-\u9fff\uac00-\ud7af\u0900-\u097f\u0b80-\u0bff\u0c00-\u0c7f\u0d00-\u0d7f\u0c80-\u0cff\u0600-\u06ff\u0400-\u04ff\u0e00-\u0e7f\u0370-\u03ff][^()]*)\)/;
  const intro = extract.slice(0, 320);
  const parenMatch = intro.match(nonLatinRe);
  if (parenMatch) {
    const chunks = parenMatch[1].split(/[;,]/).map((c) => c.trim());
    const scriptChunk = chunks.find(
      (c) =>
        !/^(lit\.|transl\.|romanized|hepburn|also known)/i.test(c) &&
        /[\u3040-\u30ff\u3400-\u9fff\uac00-\ud7af\u0900-\u097f\u0b80-\u0bff\u0c00-\u0c7f\u0d00-\u0d7f\u0c80-\u0cff\u0600-\u06ff\u0400-\u04ff\u0e00-\u0e7f\u0370-\u03ff]/.test(c)
    );
    if (scriptChunk) {
      const cleaned = cleanOriginalTitleCandidate(scriptChunk.replace(/^[a-zA-Z\s]+:\s*/, ''), englishTitle);
      if (cleaned) return cleaned;
    }
  }

  const introWiki = wikitext.slice(0, 1200);
  const langTemplateMatch = introWiki.match(/\{\{(?:lang-(?:ja|ko|zh|hi|ta|te|ml|kn|fr|es|de|it|pt|pl|sv|da|no|fi|nl|tr|ro|cs|hu)|nihongo\d*)\|([^}]+)\}\}/i);
  if (langTemplateMatch) {
    const parts = langTemplateMatch[1].split('|').map((p) => p.trim()).filter((p) => p && !/^(lit|t|p|s|c|r|extra)=/i.test(p));
    // Always prefer native non-ASCII script (Kanji/Kana, Hangul, Devanagari, etc.) over English/romaji!
    const nativeScript = parts.find((p) => /[\u3040-\u30ff\u3400-\u9fff\uac00-\ud7af\u0900-\u097f\u0b80-\u0bff\u0c00-\u0c7f\u0d00-\u0d7f\u0c80-\u0cff\u0600-\u06ff\u0400-\u04ff\u0e00-\u0e7f]/.test(p));
    const chosen = nativeScript || parts[0];
    const cleaned = cleanOriginalTitleCandidate(chosen, englishTitle);
    if (cleaned) return cleaned;
  }

  return '';
}

// Fetch original/native language title from Wikipedia for any non-English movie, show, or anime
async function fetchOriginalTitleFromWikipedia(title, year = '', mediaType = 'movie') {
  if (!title) return '';
  try {
    const suffix = mediaType === 'anime' ? ' anime' : mediaType === 'show' ? ' TV series' : ' film';
    const q = year ? `${title} ${year}${suffix}` : `${title}${suffix}`;
    const searchUrl = `https://en.wikipedia.org/w/api.php?action=query&list=search&srsearch=${encodeURIComponent(q)}&format=json&origin=*&srlimit=2`;
    const searchRes = await fetch(searchUrl);
    if (!searchRes.ok) return '';
    const searchJson = await searchRes.json();
    const top = searchJson?.query?.search?.[0];
    if (!top) return '';

    const pageUrl = `https://en.wikipedia.org/w/api.php?action=query&prop=extracts|revisions|langlinks&rvprop=content&rvslots=main&exintro=1&explaintext=1&lllimit=50&titles=${encodeURIComponent(top.title)}&format=json&origin=*`;
    const pageRes = await fetch(pageUrl);
    if (!pageRes.ok) return '';
    const pageJson = await pageRes.json();
    const page = Object.values(pageJson?.query?.pages || {})[0];
    if (!page || page.missing) return '';

    const extract = page.extract || '';
    const wikitext = page.revisions?.[0]?.slots?.main?.['*'] || '';
    const fromWiki = extractOriginalTitleFromWiki(wikitext, extract, title);
    if (fromWiki && /[^\x00-\x7F]/.test(fromWiki)) return fromWiki;

    // Fallback: use exact Wikipedia langlink in the movie/anime's native language!
    const langLinks = Array.isArray(page.langlinks) ? page.langlinks : [];
    const langField = (wikitext.match(/\|\s*language\s*=\s*([^\n]+)/i)?.[1] || '').toLowerCase();
    const isJapanese = mediaType === 'anime' || /japanese/.test(langField) || /\bjapanese\b/i.test(extract.slice(0, 260));
    const langCodeMap = [
      [/japanese/, 'ja'], [/korean/, 'ko'], [/chinese|mandarin|cantonese/, 'zh'],
      [/hindi/, 'hi'], [/tamil/, 'ta'], [/telugu/, 'te'], [/kannada/, 'kn'],
      [/malayalam/, 'ml'], [/bengali/, 'bn'], [/marathi/, 'mr'], [/punjabi/, 'pa'],
      [/arabic/, 'ar'], [/persian|farsi/, 'fa'], [/thai/, 'th'], [/russian/, 'ru'],
      [/french/, 'fr'], [/spanish/, 'es'], [/italian/, 'it'], [/german/, 'de']
    ];
    let targetLang = isJapanese ? 'ja' : '';
    if (!targetLang) {
      const hit = langCodeMap.find(([re]) => re.test(langField));
      if (hit) targetLang = hit[1];
    }
    if (targetLang) {
      const ll = langLinks.find((l) => l.lang === targetLang);
      if (ll && ll['*']) {
        const cleanLl = ll['*'].replace(/\s*\([^)]*\)\s*$/, '').trim();
        if (cleanLl && cleanLl.toLowerCase() !== title.toLowerCase()) return cleanLl;
      }
    }
    return fromWiki || '';
  } catch {
    return '';
  }
}

// 5. Wikipedia MediaWiki API — 100% CORS enabled universal fallback
async function fetchWikipedia(query, mediaType = 'auto') {
  try {
    const suffix =
      mediaType === 'anime' ? ' anime' : mediaType === 'show' ? ' TV series' : ' film';
    const searchUrl = `https://en.wikipedia.org/w/api.php?action=query&list=search&srsearch=${encodeURIComponent(
      query + suffix
    )}&format=json&origin=*&srlimit=3`;
    const searchRes = await fetch(searchUrl);
    if (!searchRes.ok) return null;
    const searchJson = await searchRes.json();
    const top = searchJson?.query?.search?.[0];
    if (!top) return null;

    const pageUrl = `https://en.wikipedia.org/w/api.php?action=query&prop=extracts|revisions&rvprop=content&rvslots=main&exintro=1&explaintext=1&titles=${encodeURIComponent(
      top.title
    )}&format=json&origin=*`;
    const pageRes = await fetch(pageUrl);
    if (!pageRes.ok) return null;
    const pageJson = await pageRes.json();
    const pages = pageJson?.query?.pages || {};
    const page = Object.values(pages)[0];
    if (!page || page.missing) return null;

    const extract = page.extract || '';
    const wikitext = page.revisions?.[0]?.slots?.main?.['*'] || '';

    // Parse year
    const yearMatch =
      extract.match(/\b(19\d{2}|20\d{2})\b/) ||
      wikitext.match(/released\s*=\s*.*?(\d{4})/i);
    const year = yearMatch ? yearMatch[1] : '';

    // Parse director from infobox or opening sentence
    let director = '';
    const dirWiki = wikitext.match(/\|\s*(?:director|creator)\s*=\s*(?:\[\[([^\]|]+)(?:\|[^\]]+)?\]\]|([^\n<]+))/i);
    if (dirWiki) {
      director = (dirWiki[1] || dirWiki[2] || '').replace(/[{}\[\]']+/g, '').trim();
    }
    if (!director) {
      const dirSentence = extract.match(/directed by ([A-Z][^\.,;(]{2,40})/);
      if (dirSentence) director = dirSentence[1].trim();
    }

    const cleanTitle = top.title.replace(/\s*\((?:film|movie|\d{4} film|TV series|anime)\)\s*$/i, '').trim();
    const originalTitle = extractOriginalTitleFromWiki(wikitext, extract, cleanTitle);

    return {
      title: cleanTitle,
      originalTitle,
      year,
      director: director || 'Unknown Director',
      directorLabel: mediaType === 'show' ? 'CREATED BY' : 'DIRECTED BY',
      mediaType: mediaType === 'auto' ? 'movie' : mediaType,
      genres: [],
      description: cleanDescription(extract),
      letterboxdUrl: buildLetterboxdUrl(cleanTitle),
      source: 'Wikipedia'
    };
  } catch {
    return null;
  }
}

// Parse a pasted Letterboxd URL into a clean title guess
function parseLetterboxdUrl(input) {
  const match = input.match(/letterboxd\.com\/film\/([^/?#]+)/i);
  if (!match) return null;
  const slug = match[1].replace(/-\d{4}$/, '');
  return slug.replace(/-/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());
}

// Master lookup orchestrator (optionally accepts preferred year so "Parasite 2019" resolves to parasite-2019!)
async function lookupMediaInfo(rawInput, mediaType = 'auto', preferredYear = '') {
  const trimmed = rawInput.trim();
  const parsedFromUrl = parseLetterboxdUrl(trimmed);
  const query = parsedFromUrl || trimmed;
  const slugQuery =
    !parsedFromUrl && preferredYear && !new RegExp(`\\b${preferredYear}\\b`).test(query)
      ? `${query}-${preferredYear}`
      : query;

  if (!query) return null;

  let result = null;

  // 1. Anime -> fetch live from MyAnimeList (Jikan API) first
  if (mediaType === 'anime') {
    result = await fetchJikanAnime(query);
    if (!result) result = findCurated(query, 'anime');
  }

  // 2. Movie / Auto / pasted Letterboxd URL -> try live Letterboxd proxy first (year-slug preferred!)
  if (!result && (mediaType === 'auto' || mediaType === 'movie' || parsedFromUrl)) {
    if (slugQuery !== query) {
      result = await tryLocalLetterboxdProxy(slugQuery);
    }
    if (!result) {
      result = await tryLocalLetterboxdProxy(parsedFromUrl ? trimmed : query);
    }
  }

  // 3. Check curated instant Letterboxd catalog as fallback
  if (!result) {
    result = findCurated(query, mediaType);
  }

  // 4. Live CORS APIs based on mediaType
  if (!result && mediaType === 'show') {
    result = await fetchTVMazeShow(query);
  } else if (!result && mediaType !== 'anime') {
    result = await fetchiTunesMovie(query);
    if (!result && mediaType === 'auto') {
      result = await fetchJikanAnime(query);
      if (!result) result = await fetchTVMazeShow(query);
    }
  }

  // 5. Universal Wikipedia fallback
  if (!result) {
    result = await fetchWikipedia(query, mediaType);
  }

  // 6. Enrich non-English movies/shows/anime with NATIVE-SCRIPT title (upgrading missing or ASCII-only romaji!)
  const hasNativeScript = result?.originalTitle && /[^\x00-\x7F]/.test(result.originalTitle);
  const needsNativeUpgrade =
    result &&
    result.title &&
    (!result.originalTitle || (!hasNativeScript && (result.mediaType === 'anime' || mediaType === 'anime')));
  if (needsNativeUpgrade) {
    const native = await fetchOriginalTitleFromWikipedia(result.title, result.year, result.mediaType || mediaType);
    if (native && (!result.originalTitle || /[^\x00-\x7F]/.test(native))) {
      result.originalTitle = native;
    }
  }

  if (result) return result;

  // 7. Graceful editable placeholder so the poster still builds immediately
  return {
    title: query,
    originalTitle: '',
    year: '',
    director: '',
    directorLabel: mediaType === 'show' ? 'CREATED BY' : 'DIRECTED BY',
    mediaType: mediaType === 'auto' ? 'movie' : mediaType,
    genres: [],
    description: '',
    letterboxdUrl: buildLetterboxdUrl(query),
    source: 'Manual Entry'
  };
}

// In-memory suggestion cache for 0ms repeat/backspace lookups
const suggestionCache = new Map();

// Real-time progressive prefix-strict autocomplete (3+ letters, max 4)
async function searchSuggestions(rawQuery, mediaType = 'auto', onUpdate = null) {
  const q = (rawQuery || '').trim();
  if (q.length < 3) return [];
  const cacheKey = `${mediaType}|${q.toLowerCase()}`;
  if (suggestionCache.has(cacheKey)) {
    const cached = suggestionCache.get(cacheKey);
    if (onUpdate) onUpdate(cached);
    return cached;
  }

  const qLow = q.toLowerCase();
  const candidates = [];
  const seen = new Set();
  const srcRank = { Curated: 4, MAL: 3, TVMaze: 3, 'Film DB': 3, Wiki: 1 };
  const escRe = qLow.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const wordRe = new RegExp(`\\b${escRe}`);

  const scoreTitle = (title) => {
    const raw = title.toLowerCase();
    if (raw.startsWith(qLow)) return 3;
    if (raw.replace(/^the\s+/, '').startsWith(qLow)) return 2;
    if (wordRe.test(raw)) return 1;
    return 0;
  };

  const rankTop4 = () => {
    candidates.sort(
      (a, b) => b.score - a.score || (srcRank[b.source] || 0) - (srcRank[a.source] || 0) || a.title.length - b.title.length
    );
    return candidates.slice(0, 4);
  };

  const pushCandidate = (title, year, type, source) => {
    const clean = (title || '').replace(/\s*\((?:film|movie|\d{4} film|TV series|anime|manga|franchise)\)\s*$/i, '').trim();
    if (!clean) return false;
    const score = scoreTitle(clean);
    if (score === 0) return false;
    const key = clean.toLowerCase();
    if (seen.has(key)) return false;
    seen.add(key);
    candidates.push({ title: clean, year: year ? String(year) : '', mediaType: type, source, score });
    return true;
  };

  const emit = () => {
    const top = rankTop4();
    if (top.length && onUpdate) onUpdate(top);
    return top;
  };

  // 1. Instant 0ms curated hits
  CURATED_CATALOG.filter((c) => mediaType === 'auto' || c.mediaType === mediaType).forEach((c) =>
    pushCandidate(c.title, c.year, c.mediaType, 'Curated')
  );
  if (candidates.length) emit();

  // 2. Race fast APIs progressively — update dropdown the moment EACH source returns!
  const fetchWithEmit = (promise, mapper) =>
    promise
      .then((r) => (r && r.ok ? r.json() : null))
      .then((json) => {
        if (!json) return;
        let added = false;
        mapper(json).forEach((it) => {
          if (pushCandidate(it.title, it.year, it.type, it.source)) added = true;
        });
        if (added) emit();
      })
      .catch(() => {});

  const tasks = [];

  if (mediaType === 'movie' || mediaType === 'auto') {
    tasks.push(
      fetchWithEmit(
        fetch(`https://itunes.apple.com/search?term=${encodeURIComponent(q)}&media=movie&entity=movie&limit=10`),
        (j) =>
          (j?.results || []).map((it) => ({
            title: it.trackName || '',
            year: it.releaseDate ? it.releaseDate.slice(0, 4) : '',
            type: 'movie',
            source: 'Film DB'
          }))
      )
    );
  }

  if (mediaType === 'show' || mediaType === 'auto') {
    tasks.push(
      fetchWithEmit(
        fetch(`https://api.tvmaze.com/search/shows?q=${encodeURIComponent(q)}`),
        (j) =>
          (j || []).slice(0, 8).map((entry) => ({
            title: entry.show?.name || '',
            year: entry.show?.premiered ? entry.show.premiered.slice(0, 4) : '',
            type: 'show',
            source: 'TVMaze'
          }))
      )
    );
  }

  if (mediaType === 'anime' || mediaType === 'auto') {
    tasks.push(
      fetchWithEmit(
        fetch(`https://api.jikan.moe/v4/anime?q=${encodeURIComponent(q)}&limit=8&sfw=true`),
        (j) =>
          (j?.data || []).map((it) => ({
            title: it.title_english || it.title,
            year: it.year || it.aired?.prop?.from?.year || '',
            type: 'anime',
            source: 'MAL'
          }))
      )
    );
  }

  await Promise.all(tasks);

  // 3. Only hit Wikipedia media filter if we still have fewer than 4 solid results
  if (candidates.length < 4) {
    const mediaHintRe = /\b(film|movie|anime|series|show|sitcom|season|directed|drama|thriller|comedy|manga|franchise)\b/i;
    try {
      const r = await fetch(`https://en.wikipedia.org/w/api.php?action=query&list=prefixsearch&pssearch=${encodeURIComponent(q)}&pslimit=10&format=json&origin=*`);
      if (r.ok) {
        const j = await r.json();
        const list = j?.query?.prefixsearch || [];
        if (list.length) {
          const titles = list.map((it) => it.title).slice(0, 10).join('|');
          const descRes = await fetch(`https://en.wikipedia.org/w/api.php?action=query&prop=description&titles=${encodeURIComponent(titles)}&format=json&origin=*`);
          if (descRes.ok) {
            const descJson = await descRes.json();
            Object.values(descJson?.query?.pages || {})
              .filter((p) => mediaHintRe.test(p.description || '') || /\((?:film|movie|\d{4} film|TV series|anime)\)/i.test(p.title || ''))
              .forEach((p) => {
                const yrMatch = `${p.title} ${p.description || ''}`.match(/\b(19\d{2}|20\d{2})\b/);
                pushCandidate(p.title || '', yrMatch ? yrMatch[1] : '', mediaType === 'auto' ? 'movie' : mediaType, 'Wiki');
              });
          }
        }
      }
    } catch {}
  }

  const finalResults = emit();
  suggestionCache.set(cacheKey, finalResults);
  if (suggestionCache.size > 60) {
    suggestionCache.delete(suggestionCache.keys().next().value);
  }
  return finalResults;
}

global.PosterMetadata = {
  slugifyLetterboxd,
  buildLetterboxdUrl,
  buildLetterboxdSearchUrl,
  toCompleteSentenceDescription,
  toTwoLineDescription,
  parseLetterboxdUrl,
  lookupMediaInfo,
  searchSuggestions
};
})(window);
