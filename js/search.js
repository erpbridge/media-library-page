// Pure search/filter logic for the Browse module (no DOM, so it can be tested in Node).

// Lowercase, punctuation to spaces, collapse runs. Applied to both the query and the text searched.
export function norm(s) {
  return s.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
}

// Year from the title's "(YYYY)" tag (the library's naming rule). Last tag wins. null if none (e.g. unreleased).
export function yearOf(title) {
  const m = title.match(/\((\d{4})\)(?!.*\(\d{4}\))/);
  return m ? Number(m[1]) : null;
}

export function decadeOf(year) {
  return year == null ? null : Math.floor(year / 10) * 10;
}

// opts: { query, status, type, decade }. Empty string / null means "any". decade is a number or 'none' (no year).
export function filterRows(rows, opts) {
  const words = norm(opts.query || '').split(' ').filter(Boolean);
  return rows.filter((r) => {
    if (opts.status && r.status !== opts.status) return false;
    if (opts.type && r.type !== opts.type) return false;
    if (opts.decade) {
      const d = decadeOf(yearOf(r.title));
      if (opts.decade === 'none' ? d !== null : d !== Number(opts.decade)) return false;
    }
    if (words.length) {
      const hay = norm(r.title + ' ' + r.detail);
      for (const w of words) if (!hay.includes(w)) return false;
    }
    return true;
  });
}

// Plain character order on the title string, case-insensitive, as the library's own sort rule states.
export function sortByTitle(rows) {
  return rows.slice().sort((a, b) => {
    const x = a.title.toLowerCase(), y = b.title.toLowerCase();
    return x < y ? -1 : x > y ? 1 : 0;
  });
}
