import { NextResponse } from 'next/server';

interface ITunesResult {
  trackName?: string;
  artistName?: string;
  previewUrl?: string;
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

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const rawTitle = searchParams.get('title')?.trim() ?? '';
  const rawArtist = searchParams.get('artist')?.trim() ?? '';

  const title = cleanTrackTitle(rawTitle);
  const artist = cleanPrimaryArtist(rawArtist);

  if (!title) {
    return NextResponse.json({ previewUrl: '' });
  }

  const term = `${title} ${artist}`.trim();
  const normTitle = normalize(title);
  const normArtist = normalize(artist);

  try {
    const res = await fetch(
      `https://itunes.apple.com/search?term=${encodeURIComponent(term)}&media=music&entity=song&limit=15&country=MX`,
      { cache: 'no-store' }
    );

    if (!res.ok) {
      return NextResponse.json({ previewUrl: '' });
    }

    const data = (await res.json()) as { results?: ITunesResult[] };
    const candidates = (data.results ?? []).filter((item) => Boolean(item.previewUrl));

    if (candidates.length === 0) {
      return NextResponse.json({ previewUrl: '' });
    }

    let best: ITunesResult | null = null;
    let bestScore = -1;

    for (const item of candidates) {
      const itemTitle = normalize(item.trackName ?? '');
      const itemArtist = normalize(item.artistName ?? '');
      let score = 0;

      // Coincidencia de artista (indispensable para no traer otro tema)
      const artistMatches =
        !normArtist ||
        itemArtist.includes(normArtist) ||
        normArtist.includes(itemArtist);

      if (artistMatches) {
        score += 5;
      } else {
        score -= 10;
      }

      // Coincidencia de título
      if (itemTitle === normTitle) {
        score += 10;
      } else if (itemTitle.includes(normTitle) || normTitle.includes(itemTitle)) {
        score += 6;
      } else {
        const titleWords = normTitle.split(' ').filter((w) => w.length > 2);
        const matches = titleWords.filter((w) => itemTitle.includes(w)).length;
        if (titleWords.length > 0 && matches === titleWords.length) {
          score += 4;
        } else if (matches > 0) {
          score += 1;
        }
      }

      if (score > bestScore) {
        bestScore = score;
        best = item;
      }
    }

    // Solo devolver el audio si realmente coincide con la canción y el artista
    if (!best || bestScore < 6) {
      return NextResponse.json({ previewUrl: '' });
    }

    return NextResponse.json({
      previewUrl: best.previewUrl ?? '',
      matchedTitle: best.trackName ?? '',
      matchedArtist: best.artistName ?? '',
    });
  } catch {
    return NextResponse.json({ previewUrl: '' });
  }
}
