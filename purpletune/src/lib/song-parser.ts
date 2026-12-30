/** Turns OCR lines into song candidates. Pure, so it can be tested without running OCR. */

export interface OcrLine {
  text: string;
  confidence: number; // 0-100
  top: number;
  bottom: number;
}

export interface SongCandidate {
  title: string;
  artist: string;
  confidence: number;
}

const UI_WORDS = new Set(
  `play|pause|shuffle|acak|putar|putar semua|play all|home|beranda|search|cari|library|your library|koleksi|koleksi kamu|settings|pengaturan|
queue|antrean|playlist|playlists|my playlist|daftar lagu|daftar putar|setlist|set list|encore|songs|lagu|title|judul|artist|artis|penyanyi|album|albums|
duration|durasi|download|downloaded|unduh|share|bagikan|edit|sort|urutkan|add songs|tambahkan lagu|add to this playlist|follow|following|ikuti|
liked songs|lagu yang disukai|now playing|sedang diputar|up next|berikutnya|lyrics|lirik|premium|explore|jelajahi|see all|lihat semua|no|date added|date|
back|kembali|more|lainnya|vevo|song|video|videos|channels|all|semua|browse|radio|create|buat|find in playlist`
    .split("|").map((w) => w.trim()),
);

/** A bottom tab bar is read as one line, e.g. "Home Search Your Library". */
const NAV_WORDS = new Set("home beranda search cari your library koleksi kamu premium create buat settings queue playlist explore jelajahi samples".split(" "));

const NUMBERING = /^\s*(?:[(\[]?\d{1,3}[)\].:]\s*|\d{1,3}\s*[-–—]\s+|#\s*\d{1,3}\s+)/u;
const BARE_NUMBER = /^\s*(\d{1,3})\s+(?=\S)/;
const BULLET = /^[\s•·●○◦▪■*»>~|_=+©®°«"'`,.:;\\/-]+/u;
const TRAILING_JUNK = /[\s•·●○◦|_=~©®°«»<>\\/,:;…*+-]+$/u;
const DURATION = /(?:^|\s)[(\[]?\d{1,2}[:.]\d{2}(?::\d{2})?[)\]]?(?=\s|$)/g;
const META =
  /^(?:\d[\d.,]*\s*(?:songs?|lagu|tracks?|menit|min|minutes?|hours?|jam|likes?|saves|views?|x ditonton|followers?|pengikut)\b.*|(?:made|created|dibuat)\s+(?:by|oleh|for|untuk)\b.*|(?:page|hal(?:aman)?)\s*\d+.*|https?:.*|www\..*|@\S+)$/iu;
const SEPARATOR = /\s+[-–—~|]\s+|\s*[–—]\s*|\s+(?:by|oleh)\s+|\s*[•·]\s*/iu;

export const normalize = (s: string) =>
  s.normalize("NFKD").replace(/\p{M}/gu, "").toLowerCase().replace(/&/g, " and ").replace(/['’`]/g, "").replace(/[^\p{L}\p{N}]+/gu, " ").trim();

interface CleanLine extends OcrLine {
  numbered: boolean;
}

/** "1 Sempurna / 2 Komang" is a numbered list; a lone "7 Years" is a title. */
function hasBareNumbering(lines: OcrLine[]): boolean {
  const n = lines.flatMap((l) => l.text.match(BARE_NUMBER)?.[1] ?? []).map(Number);
  return n.filter((x, i) => i > 0 && x === n[i - 1] + 1).length >= 2;
}

function clean(line: OcrLine, bareNumbers: boolean): CleanLine | null {
  let text = line.text.replace(/[“”]/g, '"').replace(/\s+/g, " ").trim();
  if (/^\d{1,2}[:.]\d{2}\b/.test(text) && normalize(text).replace(/[^\p{L}]/gu, "").length < 6) return null; // phone status bar
  if (META.test(text)) return null;
  const marker = !NUMBERING.test(text) && bareNumbers ? BARE_NUMBER : NUMBERING;
  const numbered = marker.test(text);
  text = text.replace(marker, "").replace(DURATION, " ").replace(BULLET, "").replace(TRAILING_JUNK, "").replace(/\s+/g, " ").trim();
  // Overflow-menu dots, explicit badges and hearts next to a row are read as lone characters.
  text = text.replace(/^(?:\[?E\]?|Lyrics|Lirik)\s+(?=\p{Lu}|\p{N})/u, "").replace(/^(?:Song|Lagu)\s*[•·]\s*/iu, "");
  text = text.replace(/\s+(?:[^\p{L}\p{N}\s)"'!?.]+|[il|]|\.{2,})$/u, "").trim();
  const letters = text.match(/[\p{L}\p{N}]/gu)?.length ?? 0;
  if (letters < 2 || letters / text.replace(/\s/g, "").length < 0.55) return null;
  if (!/\p{L}/u.test(text) && !numbered) return null;
  if (UI_WORDS.has(normalize(text)) || (!numbered && META.test(text))) return null;
  const words = normalize(text).split(" ");
  if (!numbered && words.length > 1 && words.every((w) => NAV_WORDS.has(w))) return null;
  // Short, uncertain fragments are album art or icons, not titles.
  if (line.confidence < 40 && letters < 6) return null;
  if (line.confidence < 25) return null;
  return { ...line, text, numbered };
}

const height = (l: OcrLine) => l.bottom - l.top;

/** Streaming apps put the artist in smaller or closer type under each title. */
function isPairedLayout(lines: CleanLine[]): boolean {
  if (lines.length < 4) return false;
  let pairs = 0;
  let checked = 0;
  for (let i = 0; i + 2 < lines.length; i += 2) {
    checked++;
    if (lines[i + 1].top - lines[i].bottom < (lines[i + 2].top - lines[i + 1].bottom) * 0.72) pairs++;
  }
  return pairs / checked >= 0.7;
}

export function parseSongs(input: OcrLine[]): SongCandidate[] {
  const bareNumbers = hasBareNumbering(input);
  const lines = input.map((l) => clean(l, bareNumbers)).filter((l) => l !== null).sort((a, b) => a.top - b.top);
  const split = (l: CleanLine): SongCandidate | null => {
    const parts = l.text.split(SEPARATOR).map((p) => p.replace(BULLET, "").replace(TRAILING_JUNK, "").trim()).filter(Boolean);
    return parts.length >= 2 ? { title: parts[0], artist: parts.slice(1).join(" "), confidence: l.confidence } : null;
  };

  const separated = lines.filter((l) => split(l)).length;
  const anyNumbered = lines.filter((l) => l.numbered).length >= 2;
  const inlineArtists = separated >= lines.length * 0.5;
  // A heading above the list can shift the pairing by one, so try both alignments.
  const offset = !inlineArtists && !anyNumbered ? [0, 1, 2].find((o) => isPairedLayout(lines.slice(o))) : undefined;

  const songs: SongCandidate[] = [];
  const start = anyNumbered ? Math.max(0, lines.findIndex((l) => l.numbered)) : (offset ?? 0);
  for (let i = start; i < lines.length; i++) {
    const line = lines[i];
    const next = lines[i + 1];
    const own = split(line);
    if (own && (inlineArtists || offset === undefined)) {
      songs.push(own);
      continue;
    }
    const belongs = next && next.top - line.bottom < Math.max(height(line), height(next)) * 1.6;
    if (offset !== undefined && next && belongs) {
      // "Artist • Album" keeps the artist only.
      const artist = next.text.split(/\s*[•·]\s*/u)[0];
      songs.push({ title: line.text, artist, confidence: Math.min(line.confidence, next.confidence) });
      i++;
    } else if (anyNumbered && line.numbered && next && !next.numbered && belongs && !split(next)) {
      songs.push({ title: line.text, artist: next.text, confidence: Math.min(line.confidence, next.confidence) });
      i++;
    } else {
      songs.push({ title: line.text, artist: "", confidence: line.confidence });
    }
  }
  return songs;
}

function distance(a: string, b: string): number {
  let row = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const next = [i];
    for (let j = 1; j <= b.length; j++) next[j] = Math.min(row[j] + 1, next[j - 1] + 1, row[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    row = next;
  }
  return row[b.length];
}

/** Same text, allowing for the odd misread letter in longer strings. Differing digits always count. */
function alike(a: string, b: string): boolean {
  if (a === b) return true;
  if (a.replace(/\D/g, "") !== b.replace(/\D/g, "")) return false;
  const longest = Math.max(a.length, b.length);
  return longest >= 10 && Math.abs(a.length - b.length) <= 2 && distance(a, b) <= Math.floor(longest / 10);
}

export function isSameSong(a: Pick<SongCandidate, "title" | "artist">, b: Pick<SongCandidate, "title" | "artist">): boolean {
  const [at, aa, bt, ba] = [a.title, a.artist, b.title, b.artist].map(normalize);
  if (!at || !bt) return false;
  if (alike(at, bt)) return !aa || !ba || alike(aa, ba);
  return Boolean(aa && ba) && alike(at, ba) && alike(aa, bt); // "Artist - Title" against "Title - Artist"
}

/** Share of the wanted words that appear in a result; 1 means every word was found. */
export function matchScore(wanted: string, found: string): number {
  const words = [...new Set(normalize(wanted).split(" ").filter(Boolean))];
  const pool = normalize(found);
  const set = new Set(pool.split(" "));
  if (!words.length) return 0;
  return words.filter((w) => set.has(w) || (w.length > 3 && pool.includes(w))).length / words.length;
}
