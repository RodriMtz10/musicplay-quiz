import { NextResponse } from 'next/server';

interface LrcLibItem {
  trackName?: string;
  artistName?: string;
  plainLyrics?: string | null;
  syncedLyrics?: string | null;
  duration?: number;
}

function normalize(text: string): string {
  return text
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function cleanTrackTitle(raw: string): string {
  return raw
    .replace(/\s*\(.*?(video|audio|lyric|letra|oficial|official|live|en vivo|hd|4k|remix|visualizer).*?\)/gi, '')
    .replace(/\s*\[.*?(video|audio|lyric|letra|oficial|official|live|en vivo|hd|4k|remix|visualizer).*?\]/gi, '')
    .replace(/\s*\|.*$/g, '')
    .replace(/\s*(ft\.?|feat\.?)\s+.*$/gi, '')
    .trim();
}

function cleanPrimaryArtist(raw: string): string {
  return raw
    .replace(/\s*-\s*Topic$/i, '')
    .replace(/\s*(ft\.?|feat\.?)\s+.*$/gi, '')
    .replace(/\s+[xX×]\s+.*$/g, '')
    .replace(/\s*[,&/].*$/g, '')
    .trim();
}

function parseSyncedLyrics(lrc: string): Array<{ time: number; text: string }> {
  const lines: Array<{ time: number; text: string }> = [];
  const regex = /\[(\d{2}):(\d{2})\.(\d{2,3})\](.*)/;

  for (const rawLine of lrc.split('\n')) {
    const match = rawLine.match(regex);
    if (!match) continue;
    const mins = Number(match[1]);
    const secs = Number(match[2]);
    const frac = match[3].length === 2 ? Number(match[3]) / 100 : Number(match[3]) / 1000;
    const text = match[4].trim();
    if (!text) continue;
    lines.push({ time: mins * 60 + secs + frac, text });
  }
  return lines;
}

function pickChorusLine(
  lines: string[],
  trackTitle: string
): string {
  if (lines.length === 0) return '';

  const normTitle = normalize(trackTitle);
  const titleWords = normTitle.split(' ').filter((w) => w.length >= 3);

  const counts = new Map<string, { count: number; original: string; firstIndex: number }>();

  lines.forEach((raw, idx) => {
    const norm = normalize(raw);
    if (norm.length < 15) return;
    const existing = counts.get(norm);
    if (existing) {
      existing.count += 1;
    } else {
      counts.set(norm, { count: 1, original: raw, firstIndex: idx });
    }
  });

  const containsTitle = (normLine: string) => {
    if (normTitle.length >= 4 && normLine.includes(normTitle)) return true;
    if (titleWords.length >= 2) {
      const matched = titleWords.filter((w) => normLine.includes(w)).length;
      if (matched >= Math.ceil(titleWords.length * 0.7)) return true;
    }
    return false;
  };

  // 1. Buscar la frase que más se repite (coro) sin regalar el título
  const candidates = Array.from(counts.entries())
    .filter(([norm, data]) => data.count >= 2 && !containsTitle(norm))
    .sort((a, b) => b[1].count - a[1].count || a[1].firstIndex - b[1].firstIndex);

  if (candidates.length > 0) {
    return candidates[0][1].original;
  }

  // 2. Si no hay coro repetido sin título, elegir una línea buena del 25% al 60% de la canción
  const start = Math.floor(lines.length * 0.25);
  const end = Math.max(start + 1, Math.floor(lines.length * 0.6));
  const middleCandidates = lines
    .slice(start, end)
    .filter((l) => {
      const n = normalize(l);
      return n.length >= 18 && !containsTitle(n);
    });

  if (middleCandidates.length > 0) {
    return middleCandidates[0];
  }

  // 3. Fallback: cualquier línea que no sea la primera
  return lines[Math.min(2, lines.length - 1)] ?? lines[0];
}

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const rawTitle = searchParams.get('title')?.trim() ?? '';
  const rawArtist = searchParams.get('artist')?.trim() ?? '';

  const title = cleanTrackTitle(rawTitle);
  const artist = cleanPrimaryArtist(rawArtist);

  if (!title) {
    return NextResponse.json({ lyrics: '', syncedLines: [], cleanTitle: '' });
  }

  const normTitle = normalize(title);
  const normArtist = normalize(artist);

  try {
    const res = await fetch(
      `https://lrclib.net/api/search?track_name=${encodeURIComponent(title)}&artist_name=${encodeURIComponent(artist)}`,
      { cache: 'no-store' }
    );

    if (!res.ok) {
      return NextResponse.json({ lyrics: '', syncedLines: [], cleanTitle: title });
    }

    const items = (await res.json()) as LrcLibItem[];
    if (!Array.isArray(items) || items.length === 0) {
      return NextResponse.json({ lyrics: '', syncedLines: [], cleanTitle: title });
    }

    let best: LrcLibItem | null = null;
    let bestScore = -1;

    for (const item of items) {
      const itemTitle = normalize(item.trackName ?? '');
      const itemArtist = normalize(item.artistName ?? '');
      let score = 0;

      const artistMatches =
        !normArtist || itemArtist.includes(normArtist) || normArtist.includes(itemArtist);

      if (artistMatches) {
        score += 10;
      } else {
        score -= 20;
      }

      if (itemTitle === normTitle) {
        score += 15;
      } else if (itemTitle.includes(normTitle) || normTitle.includes(itemTitle)) {
        score += 8;
      } else {
        score -= 10;
      }

      if (item.syncedLyrics) score += 3;

      if (score > bestScore) {
        bestScore = score;
        best = item;
      }
    }

    if (!best || bestScore < 10) {
      return NextResponse.json({ lyrics: '', syncedLines: [], cleanTitle: title });
    }

    const syncedLines = best.syncedLyrics ? parseSyncedLyrics(best.syncedLyrics) : [];
    const plainLines = (best.plainLyrics ?? '')
      .split('\n')
      .map((l) => l.trim())
      .filter(Boolean);

    const allTexts = syncedLines.length > 0 ? syncedLines.map((l) => l.text) : plainLines;
    const chorusLine =
      pickChorusLine(allTexts, best.trackName ?? title) ||
      `Pista: canción de ${best.artistName ?? artist}`;

    return NextResponse.json({
      lyrics: chorusLine,
      syncedLines,
      cleanTitle: best.trackName ?? title,
    });
  } catch {
    return NextResponse.json({ lyrics: '', syncedLines: [], cleanTitle: title });
  }
}
