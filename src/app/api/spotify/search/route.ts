import { NextResponse } from "next/server";
import { cookies } from "next/headers";

interface SpotifyTrackItem {
  id: string;
  name: string;
  uri: string;
  preview_url: string | null;
  artists: Array<{ name: string }>;
  album: {
    name: string;
    images: Array<{ url: string; width: number | null; height: number | null }>;
  };
}

interface SpotifySearchResponse {
  tracks?: {
    items?: SpotifyTrackItem[];
  };
}

async function getSpotifyAccessToken(): Promise<string | null> {
  const cookieStore = await cookies();
  const tokenFromCookie =
    cookieStore.get("spotify_access_token")?.value ||
    cookieStore.get("sp_access_token")?.value;

  if (tokenFromCookie) return tokenFromCookie;

  const refreshToken =
    cookieStore.get("spotify_refresh_token")?.value ||
    cookieStore.get("sp_refresh_token")?.value ||
    process.env.SPOTIFY_REFRESH_TOKEN;
  const clientId = process.env.SPOTIFY_CLIENT_ID;
  const clientSecret = process.env.SPOTIFY_CLIENT_SECRET;

  if (!refreshToken || !clientId || !clientSecret) return null;

  const basic = Buffer.from(`${clientId}:${clientSecret}`).toString("base64");
  const res = await fetch("https://accounts.spotify.com/api/token", {
    method: "POST",
    headers: {
      Authorization: `Basic ${basic}`,
      "Content-Type": "application/x-www-form-urlencoded",
    },
    body: new URLSearchParams({
      grant_type: "refresh_token",
      refresh_token: refreshToken,
    }),
    cache: "no-store",
  });

  if (!res.ok) return null;
  const data = (await res.json()) as { access_token?: string };
  return data.access_token ?? null;
}

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const query = searchParams.get("q")?.trim() ?? "";
  const title = searchParams.get("title")?.trim() ?? "";
  const artist = searchParams.get("artist")?.trim() ?? "";

  const searchTerm = query || [title, artist].filter(Boolean).join(" ");
  if (!searchTerm) {
    return NextResponse.json({ items: [] });
  }

  const token = await getSpotifyAccessToken();
  if (!token) {
    return NextResponse.json(
      {
        error: "No se encontró token de Spotify en cookies ni variables de entorno.",
        items: [],
      },
      { status: 401 }
    );
  }

  try {
    const url = `https://api.spotify.com/v1/search?q=${encodeURIComponent(searchTerm)}&type=track&limit=10`;
    const res = await fetch(url, {
      headers: { Authorization: `Bearer ${token}` },
      cache: "no-store",
    });

    if (!res.ok) {
      const errBody = await res.text().catch(() => "");
      return NextResponse.json(
        {
          error: `Spotify respondió ${res.status}: ${errBody || "sin detalle"}`,
          items: [],
        },
        { status: res.status }
      );
    }

    const data = (await res.json()) as SpotifySearchResponse;
    const tracks = data.tracks?.items ?? [];

    const items = tracks.map((t) => {
      const images = t.album?.images ?? [];
      const bestImage = images[0]?.url ?? images[images.length - 1]?.url ?? "";
      const artistName = t.artists.map((a) => a.name).join(", ") || "Artista desconocido";

      return {
        id: t.id,
        spotifyUri: t.uri,
        title: t.name,
        artist: artistName,
        albumName: t.album?.name ?? "",
        albumImage: bestImage,
        previewUrl: t.preview_url ?? "",
      };
    });

    const first = items[0];

    return NextResponse.json({
      items,
      spotifyUri: first?.spotifyUri ?? "",
      albumImage: first?.albumImage ?? "",
      previewUrl: first?.previewUrl ?? "",
      matchedTitle: first?.title ?? title,
      matchedArtist: first?.artist ?? artist,
    });
  } catch {
    return NextResponse.json(
      { error: "Error de conexión con Spotify.", items: [] },
      { status: 500 }
    );
  }
}
