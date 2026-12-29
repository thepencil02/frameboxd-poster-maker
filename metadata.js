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
    try {
      const staffRes = await fetch(`https://api.jikan.moe/v4/anime/${item.mal_id}/staff`);
      if (staffRes.ok) {
        const staffJson = await staffRes.json();
        const dirEntry = (staffJson?.data || []).find((s) =>
          (s.positions || []).some((p) => /^director$/i.test(p.trim()))
        ) || (staffJson?.data || []).find((s) =>
          (s.positions || []).some((p) => /director|original creator/i.test(p))
        );
        if (dirEntry?.person?.name) {
          // Convert "Last, First" -> "First Last"
          const raw = dirEntry.person.name;
          director = raw.includes(',')
            ? raw.split(',').map((p) => p.trim()).reverse().join(' ')
            : raw;
        }
      }
    } catch {
      // fallback to studio below
    }
    if (!director && item.studios?.[0]?.name) {
      director = item.studios[0].name;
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
      director: director || 'Unknown Director',
      directorLabel: director === item.studios?.[0]?.name ? 'STUDIO' : 'DIRECTED BY',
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

    return {
      title: cleanTitle,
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

// Master lookup orchestrator
async function lookupMediaInfo(rawInput, mediaType = 'auto') {
  const trimmed = rawInput.trim();
  const parsedFromUrl = parseLetterboxdUrl(trimmed);
  const query = parsedFromUrl || trimmed;

  if (!query) return null;

  // 1. Anime -> fetch live from MyAnimeList (Jikan API) first
  if (mediaType === 'anime') {
    const anime = await fetchJikanAnime(query);
    if (anime) return anime;
    const curatedAnime = findCurated(query, 'anime');
    if (curatedAnime) return curatedAnime;
  }

  // 2. Movie / Auto / pasted Letterboxd URL -> try live Letterboxd proxy first
  if (mediaType === 'auto' || mediaType === 'movie' || parsedFromUrl) {
    const liveLb = await tryLocalLetterboxdProxy(parsedFromUrl ? trimmed : query);
    if (liveLb) return liveLb;
  }

  // 3. Check curated instant Letterboxd catalog as fallback
  const curated = findCurated(query, mediaType);
  if (curated) return curated;

  // 4. Live CORS APIs based on mediaType
  if (mediaType === 'show') {
    const show = await fetchTVMazeShow(query);
    if (show) return show;
  } else if (mediaType !== 'anime') {
    // Movie or Auto: try iTunes first
    const movie = await fetchiTunesMovie(query);
    if (movie) return movie;
    if (mediaType === 'auto') {
      const anime = await fetchJikanAnime(query);
      if (anime) return anime;
      const show = await fetchTVMazeShow(query);
      if (show) return show;
    }
  }

  // 4. Universal Wikipedia fallback
  const wiki = await fetchWikipedia(query, mediaType);
  if (wiki) return wiki;

  // 5. Graceful editable placeholder so the poster still builds immediately
  return {
    title: query,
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

global.PosterMetadata = {
  slugifyLetterboxd,
  buildLetterboxdUrl,
  buildLetterboxdSearchUrl,
  toCompleteSentenceDescription,
  toTwoLineDescription,
  parseLetterboxdUrl,
  lookupMediaInfo
};
})(window);
