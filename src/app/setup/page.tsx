"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  Music2,
  Users,
  UserRound,
  Search,
  Plus,
  Trash2,
  Tv,
  ArrowLeft,
  Tag,
  Clock,
  Check,
  Loader2,
  Play,
  Sparkles,
  Volume2,
  ChevronLeft,
  ChevronRight,
  ListChecks,
  Keyboard,
} from "lucide-react";
import type { GameMode, GameState, Genre, LyricLine, Participant, RoundType, Song } from "@/types/game";

interface SpotifySearchItem {
  id: string;
  spotifyUri: string;
  title: string;
  artist: string;
  albumName: string;
  albumImage: string;
  previewUrl: string;
}

const TEAM_COLORS = [
  "#8B5CF6",
  "#06B6D4",
  "#EC4899",
  "#3B82F6",
  "#10B981",
  "#F59E0B",
  "#EF4444",
  "#6366F1",
  "#14B8A6",
  "#F97316",
  "#84CC16",
  "#A855F7",
];

const FALLBACK_TITLES = [
  "La Incondicional",
  "De Música Ligera",
  "Tití Me Preguntó",
  "Bohemian Rhapsody",
  "Rayando El Sol",
  "Dákiti",
  "Persiana Americana",
  "El Triste",
];

const RESULTS_PER_PAGE = 4;

function shuffleArray<T>(items: T[]): T[] {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

function shuffleOptions(items: [string, string, string]): [string, string, string] {
  return shuffleArray(items) as [string, string, string];
}

export default function SetupPage() {
  const [mode, setMode] = useState<GameMode>("teams");
  const [roundType, setRoundType] = useState<RoundType>("complete_lyrics");
  const [pointsPerCorrect, setPointsPerCorrect] = useState(100);
  const [spotifyConnected, setSpotifyConnected] = useState(false);

  const [participants, setParticipants] = useState<Participant[]>([
    { id: "p1", name: "Equipo 1", color: TEAM_COLORS[0], score: 0 },
    { id: "p2", name: "Equipo 2", color: TEAM_COLORS[1], score: 0 },
  ]);

  const [genres, setGenres] = useState<Genre[]>([
    { id: "g-pop", name: "Pop" },
    { id: "g-rock", name: "Rock en Español" },
    { id: "g-regional", name: "Regional Mexicano" },
    { id: "g-urbano", name: "Urbano" },
  ]);
  const [newGenreName, setNewGenreName] = useState("");
  const [selectedGenreId, setSelectedGenreId] = useState("g-pop");

  const [songs, setSongs] = useState<Song[]>([]);
  const [searchQuery, setSearchQuery] = useState("");
  const [searchResults, setSearchResults] = useState<SpotifySearchItem[]>([]);
  const [resultsPage, setResultsPage] = useState(0);
  const [searching, setSearching] = useState(false);
  const [searchError, setSearchError] = useState("");
  const [addingId, setAddingId] = useState<string | null>(null);

  const [startSeconds, setStartSeconds] = useState(30);
  const [clipDuration, setClipDuration] = useState(15);

  const [saving, setSaving] = useState(false);
  const [clearing, setClearing] = useState(false);
  const [savedNotice, setSavedNotice] = useState(false);

  useEffect(() => {
    fetch("/api/session")
      .then((res) => res.json())
      .then((data: GameState) => {
        if (!data) return;
        setMode(data.mode);
        if (data.roundType) setRoundType(data.roundType);
        setPointsPerCorrect(data.pointsPerCorrect);
        if (data.participants?.length) setParticipants(data.participants);
        if (data.genres?.length) {
          setGenres(data.genres);
          setSelectedGenreId(data.genres[0].id);
        }
        if (data.songs?.length) setSongs(data.songs);
      })
      .catch(() => {});

    fetch("/api/spotify/token")
      .then((r) => r.json())
      .then((d) => setSpotifyConnected(Boolean(d?.connected)))
      .catch(() => {});
  }, []);

  const handleModeChange = (nextMode: GameMode) => {
    setMode(nextMode);
    if (nextMode === "teams") {
      setParticipants([
        { id: "p1", name: "Equipo 1", color: TEAM_COLORS[0], score: 0 },
        { id: "p2", name: "Equipo 2", color: TEAM_COLORS[1], score: 0 },
      ]);
    } else {
      setParticipants([
        { id: "p1", name: "Jugador 1", color: TEAM_COLORS[0], score: 0 },
        { id: "p2", name: "Jugador 2", color: TEAM_COLORS[1], score: 0 },
        { id: "p3", name: "Jugador 3", color: TEAM_COLORS[2], score: 0 },
      ]);
    }
  };

  const addParticipant = () => {
    const max = mode === "teams" ? 4 : 12;
    if (participants.length >= max) return;
    const index = participants.length;
    setParticipants((prev) => [
      ...prev,
      {
        id: `p-${Date.now()}-${index}`,
        name: mode === "teams" ? `Equipo ${index + 1}` : `Jugador ${index + 1}`,
        color: TEAM_COLORS[index % TEAM_COLORS.length],
        score: 0,
      },
    ]);
  };

  const removeParticipant = (id: string) => {
    const min = mode === "teams" ? 2 : 1;
    if (participants.length <= min) return;
    setParticipants((prev) => prev.filter((p) => p.id !== id));
  };

  const addGenre = () => {
    const name = newGenreName.trim();
    if (!name) return;
    const id = `g-${Date.now()}`;
    setGenres((prev) => [...prev, { id, name }]);
    setSelectedGenreId(id);
    setNewGenreName("");
  };

  const removeGenre = (id: string) => {
    if (genres.length <= 1) return;
    const next = genres.filter((g) => g.id !== id);
    setGenres(next);
    if (selectedGenreId === id) setSelectedGenreId(next[0].id);
  };

  const handleSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!searchQuery.trim()) return;
    setSearching(true);
    setSearchError("");
    setResultsPage(0);
    try {
      const res = await fetch(`/api/spotify/search?q=${encodeURIComponent(searchQuery)}`);
      const data = (await res.json()) as { error?: string; items?: SpotifySearchItem[] };
      if (!res.ok) {
        setSearchError(data.error || "Error al buscar en Spotify");
        setSearchResults([]);
      } else {
        setSearchResults(data.items || []);
      }
    } catch {
      setSearchError("No se pudo conectar con la búsqueda de Spotify.");
    } finally {
      setSearching(false);
    }
  };

  const buildWrongOptions = (
    correctTitle: string,
    artistName: string,
    currentId: string,
    songList: Song[] = songs
  ): [string, string] => {
    const normalizedCorrect = correctTitle.toLowerCase().trim();
    const normalizedArtist = artistName.toLowerCase().trim();

    const isValid = (title: string, existing: string[]) => {
      const clean = title.trim();
      const lower = clean.toLowerCase();
      return (
        clean.length >= 2 &&
        lower !== normalizedCorrect &&
        lower !== normalizedArtist &&
        !normalizedArtist.includes(lower) &&
        !existing.some((u) => u.toLowerCase() === lower)
      );
    };

    const fromMySongs = shuffleArray(
      songList.filter((s) => s.id !== currentId).map((s) => s.title)
    );
    const fromSearch = shuffleArray(
      searchResults.filter((r) => r.id !== currentId).map((r) => r.title)
    );
    const fromFallback = shuffleArray(FALLBACK_TITLES);

    const chosen: string[] = [];
    for (const pool of [fromMySongs, fromSearch, fromFallback]) {
      for (const title of pool) {
        if (isValid(title, chosen)) {
          chosen.push(title.trim());
        }
        if (chosen.length >= 2) break;
      }
      if (chosen.length >= 2) break;
    }

    return [chosen[0] || "Opción incorrecta 1", chosen[1] || "Opción incorrecta 2"];
  };

  const addSongAutomatically = async (item: SpotifySearchItem) => {
    setAddingId(item.id);

    let lyrics = `Pista: canción de ${item.artist}`;
    let syncedLines: LyricLine[] = [];
    let finalTitle = item.title;
    const finalArtist = item.artist;
    const spotifyUri = item.spotifyUri;
    const albumImage = item.albumImage;
    let previewUrl = item.previewUrl;

    const [lyricsRes, previewRes] = await Promise.allSettled([
      fetch(
        `/api/lyrics?title=${encodeURIComponent(item.title)}&artist=${encodeURIComponent(item.artist)}`
      ),
      item.previewUrl
        ? Promise.resolve(null)
        : fetch(
            `/api/preview?title=${encodeURIComponent(item.title)}&artist=${encodeURIComponent(item.artist)}`
          ),
    ]);

    if (lyricsRes.status === "fulfilled" && lyricsRes.value.ok) {
      try {
        const data = (await lyricsRes.value.json()) as {
          lyrics?: string;
          syncedLines?: LyricLine[];
          cleanTitle?: string;
        };
        if (data.lyrics) lyrics = data.lyrics;
        if (Array.isArray(data.syncedLines)) syncedLines = data.syncedLines;
        if (data.cleanTitle) finalTitle = data.cleanTitle;
      } catch {}
    }

    if (!previewUrl && previewRes.status === "fulfilled" && previewRes.value?.ok) {
      try {
        const data = (await previewRes.value.json()) as { previewUrl?: string };
        if (data.previewUrl) previewUrl = data.previewUrl;
      } catch {}
    }

    const [wrong1, wrong2] = buildWrongOptions(finalTitle, finalArtist, item.id);

    const newSong: Song = {
      id: `s-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      youtubeId: "",
      spotifyUri,
      albumImage,
      previewUrl,
      title: finalTitle,
      artist: finalArtist,
      genreId: selectedGenreId,
      startSeconds,
      clipDuration,
      lyrics,
      syncedLines,
      options: shuffleOptions([finalTitle, wrong1, wrong2]),
    };

    setSongs((prev) => [...prev, newSong]);
    setAddingId(null);
  };

  const removeSong = (id: string) => {
    setSongs((prev) => prev.filter((s) => s.id !== id));
  };

  const clearSongs = async () => {
    if (songs.length === 0) return;
    setClearing(true);
    try {
      setSongs([]);
      await fetch("/api/session", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          type: "SET_STATE",
          payload: {
            songs: [],
            totalRounds: 1,
            roundNumber: 1,
            currentSongIndex: 0,
            activeParticipantIndex: 0,
            selectedOption: undefined,
            lastAnswerCorrect: undefined,
            isAnswerRevealed: false,
            status: "lobby",
            playback: { action: "pause", nonce: Date.now() },
          },
        }),
      });
    } finally {
      setClearing(false);
    }
  };

  const saveSession = async () => {
    setSaving(true);
    setSavedNotice(false);
    try {
      const shuffledPool = shuffleArray(songs);
      const randomizedSongs: Song[] = shuffledPool.map((song) => {
        const [wrong1, wrong2] = buildWrongOptions(
          song.title,
          song.artist,
          song.id,
          shuffledPool
        );
        return {
          ...song,
          options: shuffleOptions([song.title, wrong1, wrong2]),
        };
      });

      const res = await fetch("/api/session", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          type: "SET_STATE",
          payload: {
            mode,
            roundType,
            timerSeconds: 0,
            pointsPerCorrect,
            participants: participants.map((p) => ({ ...p, score: 0 })),
            genres,
            songs: randomizedSongs,
            totalRounds: randomizedSongs.length || 1,
            roundNumber: 1,
            currentSongIndex: 0,
            activeParticipantIndex: 0,
            selectedOption: undefined,
            lastAnswerCorrect: undefined,
            isAnswerRevealed: false,
            status: randomizedSongs.length > 0 ? "playing" : "lobby",
            playback: { action: "pause", nonce: Date.now() },
          },
        }),
      });

      if (!res.ok) {
        throw new Error("No se pudo guardar la partida.");
      }

      setSavedNotice(true);
      setTimeout(() => setSavedNotice(false), 2500);

      window.open("/tv", "musicplay_tv_window", "noopener,noreferrer");
    } finally {
      setSaving(false);
    }
  };

  const getGenreName = (id: string) => genres.find((g) => g.id === id)?.name ?? "General";

  const totalPages = Math.max(1, Math.ceil(searchResults.length / RESULTS_PER_PAGE));
  const safePage = Math.min(resultsPage, totalPages - 1);
  const visibleResults = searchResults.slice(
    safePage * RESULTS_PER_PAGE,
    safePage * RESULTS_PER_PAGE + RESULTS_PER_PAGE
  );

  return (
    <main className="min-h-screen overflow-hidden bg-[#080812] text-white">
      <div className="pointer-events-none fixed inset-0 overflow-hidden">
        <div className="absolute -top-48 left-1/4 h-[500px] w-[500px] rounded-full bg-violet-700/15 blur-[140px]" />
        <div className="absolute right-0 top-1/3 h-[450px] w-[450px] rounded-full bg-blue-600/10 blur-[140px]" />
        <div className="absolute bottom-0 left-0 h-[400px] w-[400px] rounded-full bg-fuchsia-700/10 blur-[140px]" />
      </div>

      <nav className="relative z-10 mx-auto flex max-w-7xl items-center justify-between px-6 py-6 lg:px-10">
        <Link href="/" className="flex items-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-gradient-to-br from-violet-500 to-blue-600 shadow-lg shadow-violet-500/20">
            <Music2 size={25} />
          </div>
          <div>
            <p className="text-xl font-black tracking-tight">
              MUSICPLAY<span className="text-violet-400">.</span>
            </p>
            <p className="text-[9px] font-semibold tracking-[0.3em] text-gray-500">
              CONFIGURACIÓN
            </p>
          </div>
        </Link>

        <div className="flex flex-wrap items-center gap-3">
          <a
            href="/api/spotify/login"
            className={`flex items-center gap-2 rounded-full border px-4 py-2 text-xs font-semibold transition ${
              spotifyConnected
                ? "border-emerald-400/50 bg-emerald-500/15 text-emerald-300"
                : "border-white/10 bg-white/[0.04] text-white hover:border-emerald-400/50 hover:bg-emerald-500/10"
            }`}
          >
            <span
              className={`h-2 w-2 rounded-full ${
                spotifyConnected ? "bg-emerald-400" : "bg-gray-500"
              }`}
            />
            {spotifyConnected ? "Spotify conectado" : "Conectar Spotify"}
          </a>
          <Link
            href="/tv"
            target="_blank"
            className="flex items-center gap-2 rounded-full border border-white/10 bg-white/[0.04] px-4 py-2 text-xs font-semibold transition hover:border-cyan-400/50 hover:bg-white/10"
          >
            <Tv size={15} className="text-cyan-400" />
            Abrir TV
          </Link>
          <Link
            href="/"
            className="hidden items-center gap-2 rounded-full border border-white/10 px-4 py-2 text-xs font-semibold text-gray-400 transition hover:text-white sm:flex"
          >
            <ArrowLeft size={14} />
            Inicio
          </Link>
        </div>
      </nav>

      <div className="relative z-10 mx-auto max-w-7xl space-y-8 px-6 pb-20 pt-4 lg:px-10">
        <div className="flex flex-col justify-between gap-4 md:flex-row md:items-end">
          <div>
            <p className="mb-2 text-xs font-bold tracking-[0.3em] text-violet-400">
              PANEL DEL ORGANIZADOR
            </p>
            <h1 className="text-3xl font-black sm:text-4xl">
              Prepara tu trivia musical
            </h1>
          </div>

          <button
            onClick={saveSession}
            disabled={saving}
            className="flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-violet-600 to-blue-600 px-6 py-3 text-sm font-bold shadow-xl shadow-violet-600/20 transition hover:scale-[1.02] disabled:opacity-60"
          >
            {saving ? (
              <Loader2 size={18} className="animate-spin" />
            ) : savedNotice ? (
              <Check size={18} />
            ) : (
              <Play size={18} fill="currentColor" />
            )}
            {savedNotice ? "Partida guardada" : "Guardar e iniciar partida"}
          </button>
        </div>

        <div className="grid gap-6 lg:grid-cols-2">
          <section className="rounded-3xl border border-white/[0.08] bg-white/[0.025] p-6 sm:p-8">
            <h2 className="mb-5 text-lg font-bold">1. Modalidad y participantes</h2>
            <div className="mb-6 grid grid-cols-2 gap-3">
              <button
                onClick={() => handleModeChange("teams")}
                className={`flex items-center justify-center gap-2 rounded-xl border px-4 py-3 text-sm font-bold transition ${
                  mode === "teams"
                    ? "border-violet-400 bg-violet-500/20 text-white"
                    : "border-white/10 bg-white/[0.03] text-gray-400 hover:text-white"
                }`}
              >
                <Users size={18} />
                Equipos (2-4)
              </button>
              <button
                onClick={() => handleModeChange("individual")}
                className={`flex items-center justify-center gap-2 rounded-xl border px-4 py-3 text-sm font-bold transition ${
                  mode === "individual"
                    ? "border-cyan-400 bg-cyan-500/20 text-white"
                    : "border-white/10 bg-white/[0.03] text-gray-400 hover:text-white"
                }`}
              >
                <UserRound size={18} />
                Individual (1-12)
              </button>
            </div>

            <div className="space-y-3">
              {participants.map((p, idx) => (
                <div key={`${p.id}-${idx}`} className="flex items-center gap-3">
                  <span className="h-4 w-4 shrink-0 rounded-full" style={{ backgroundColor: p.color }} />
                  <input
                    type="text"
                    value={p.name}
                    onChange={(e) =>
                      setParticipants((prev) =>
                        prev.map((item) => (item.id === p.id ? { ...item, name: e.target.value } : item))
                      )
                    }
                    className="w-full rounded-xl border border-white/10 bg-white/[0.04] px-4 py-2.5 text-sm text-white outline-none focus:border-violet-400"
                  />
                  <button
                    onClick={() => removeParticipant(p.id)}
                    className="rounded-lg p-2 text-gray-500 transition hover:bg-white/10 hover:text-rose-400"
                    aria-label="Eliminar participante"
                  >
                    <Trash2 size={16} />
                  </button>
                </div>
              ))}
            </div>

            <button
              onClick={addParticipant}
              disabled={participants.length >= (mode === "teams" ? 4 : 12)}
              className="mt-4 flex w-full items-center justify-center gap-2 rounded-xl border border-dashed border-white/20 py-2.5 text-xs font-semibold text-gray-300 transition hover:border-violet-400 hover:text-white disabled:opacity-40"
            >
              <Plus size={15} />
              Agregar {mode === "teams" ? "equipo" : "jugador"}
            </button>
          </section>

          <section className="space-y-6 rounded-3xl border border-white/[0.08] bg-white/[0.025] p-6 sm:p-8">
            <h2 className="text-lg font-bold">2. Dificultad, puntos y géneros</h2>

            <div>
              <label className="mb-2 block text-xs font-semibold text-gray-400">
                Tipo de respuesta
              </label>
              <div className="grid grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={() => setRoundType("complete_lyrics")}
                  className={`flex items-center justify-center gap-2 rounded-xl border px-3 py-2.5 text-xs font-bold transition ${
                    roundType === "complete_lyrics"
                      ? "border-violet-400 bg-violet-500/20 text-white"
                      : "border-white/10 bg-white/[0.03] text-gray-400 hover:text-white"
                  }`}
                >
                  <ListChecks size={16} />
                  3 opciones
                </button>
                <button
                  type="button"
                  onClick={() => setRoundType("write_title")}
                  className={`flex items-center justify-center gap-2 rounded-xl border px-3 py-2.5 text-xs font-bold transition ${
                    roundType === "write_title"
                      ? "border-fuchsia-400 bg-fuchsia-500/20 text-white"
                      : "border-white/10 bg-white/[0.03] text-gray-400 hover:text-white"
                  }`}
                >
                  <Keyboard size={16} />
                  Escribir título (difícil)
                </button>
              </div>
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-semibold text-gray-400">
                Puntos por acierto
              </label>
              <input
                type="number"
                min={10}
                step={10}
                value={pointsPerCorrect}
                onChange={(e) => setPointsPerCorrect(Number(e.target.value))}
                className="w-full rounded-xl border border-white/10 bg-white/[0.04] px-3 py-2.5 text-sm text-white outline-none focus:border-violet-400"
              />
            </div>

            <div>
              <p className="mb-2 flex items-center gap-2 text-xs font-semibold text-gray-400">
                <Tag size={14} className="text-violet-400" />
                Géneros musicales
              </p>
              <div className="mb-3 flex flex-wrap gap-2">
                {genres.map((g, idx) => (
                  <span
                    key={`${g.id}-${idx}`}
                    className="flex items-center gap-2 rounded-full border border-white/10 bg-white/[0.05] px-3 py-1 text-xs font-semibold"
                  >
                    {g.name}
                    <button
                      onClick={() => removeGenre(g.id)}
                      className="text-gray-500 hover:text-rose-400"
                      aria-label={`Quitar ${g.name}`}
                    >
                      ×
                    </button>
                  </span>
                ))}
              </div>
              <div className="flex gap-2">
                <input
                  type="text"
                  placeholder="Nuevo género..."
                  value={newGenreName}
                  onChange={(e) => setNewGenreName(e.target.value)}
                  onKeyDown={(e) => e.key === "Enter" && addGenre()}
                  className="w-full rounded-xl border border-white/10 bg-white/[0.04] px-4 py-2 text-sm text-white outline-none focus:border-violet-400"
                />
                <button
                  onClick={addGenre}
                  className="rounded-xl border border-violet-400/40 bg-violet-500/20 px-4 py-2 text-xs font-bold text-violet-200 transition hover:bg-violet-500/30"
                >
                  Agregar
                </button>
              </div>
            </div>
          </section>
        </div>

        <section className="rounded-3xl border border-white/[0.08] bg-white/[0.025] p-6 sm:p-8">
          <div className="mb-5 flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
            <h2 className="text-lg font-bold">3. Buscar en Spotify y agregar en 1 clic</h2>
            <div className="flex flex-wrap items-center gap-3 text-xs">
              <div className="flex items-center gap-2">
                <Tag size={14} className="text-gray-400" />
                <select
                  value={selectedGenreId}
                  onChange={(e) => setSelectedGenreId(e.target.value)}
                  className="rounded-lg border border-white/10 bg-[#111126] px-2.5 py-1.5 text-white outline-none"
                >
                  {genres.map((g, idx) => (
                    <option key={`${g.id}-${idx}`} value={g.id}>
                      {g.name}
                    </option>
                  ))}
                </select>
              </div>
              <div className="flex items-center gap-1.5">
                <Clock size={14} className="text-gray-400" />
                <span className="text-gray-400">Inicio fallback:</span>
                <input
                  type="number"
                  min={0}
                  value={startSeconds}
                  onChange={(e) => setStartSeconds(Number(e.target.value))}
                  className="w-16 rounded-lg border border-white/10 bg-white/[0.05] px-2 py-1 text-white outline-none"
                />
                <span className="text-gray-400">s · Duración:</span>
                <input
                  type="number"
                  min={5}
                  max={60}
                  value={clipDuration}
                  onChange={(e) => setClipDuration(Number(e.target.value))}
                  className="w-16 rounded-lg border border-white/10 bg-white/[0.05] px-2 py-1 text-white outline-none"
                />
                <span className="text-gray-400">s</span>
              </div>
            </div>
          </div>

          <form onSubmit={handleSearch} className="flex gap-3">
            <div className="relative flex-1">
              <Search
                size={18}
                className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-gray-500"
              />
              <input
                type="text"
                placeholder="Ej. Bad Bunny, Luis Miguel, Queen..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full rounded-xl border border-white/10 bg-white/[0.04] py-3 pl-11 pr-4 text-sm text-white outline-none focus:border-violet-400"
              />
            </div>
            <button
              type="submit"
              disabled={searching}
              className="flex items-center gap-2 rounded-xl bg-gradient-to-r from-violet-600 to-blue-600 px-6 py-3 text-sm font-bold transition hover:scale-[1.02] disabled:opacity-60"
            >
              {searching ? <Loader2 size={16} className="animate-spin" /> : "Buscar"}
            </button>
          </form>

          {searchError && <p className="mt-3 text-xs text-rose-400">{searchError}</p>}

          {searchResults.length > 0 && (
            <div className="mt-6 space-y-4">
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                {visibleResults.map((item, idx) => {
                  const isAdding = addingId === item.id;
                  return (
                    <div
                      key={`${item.id}-${safePage}-${idx}`}
                      className="flex flex-col overflow-hidden rounded-2xl border border-white/10 bg-white/[0.03]"
                    >
                      {item.albumImage ? (
                        <img
                          src={item.albumImage}
                          alt={item.title}
                          className="aspect-square w-full object-cover"
                        />
                      ) : (
                        <div className="flex aspect-square w-full items-center justify-center bg-white/[0.04] text-gray-500">
                          <Music2 size={32} />
                        </div>
                      )}
                      <div className="flex flex-1 flex-col p-3">
                        <p className="line-clamp-1 text-xs font-bold">{item.title}</p>
                        <p className="mt-0.5 line-clamp-1 text-[11px] text-gray-400">
                          {item.artist}
                        </p>
                        <p className="mt-0.5 line-clamp-1 text-[10px] text-gray-500">
                          {item.albumName}
                        </p>
                        <button
                          onClick={() => addSongAutomatically(item)}
                          disabled={isAdding}
                          className="mt-3 flex items-center justify-center gap-1.5 rounded-lg border border-violet-400/30 bg-violet-500/20 py-2 text-xs font-bold text-violet-200 transition hover:bg-violet-500/30 disabled:opacity-60"
                        >
                          {isAdding ? (
                            <Loader2 size={14} className="animate-spin" />
                          ) : (
                            <Sparkles size={14} />
                          )}
                          {isAdding ? "Buscando letra..." : "Agregar automático"}
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>

              {totalPages > 1 && (
                <div className="flex items-center justify-end gap-3 pt-1">
                  <span className="text-xs text-gray-400">
                    Página {safePage + 1} de {totalPages} ({searchResults.length} resultados)
                  </span>
                  <button
                    type="button"
                    onClick={() => setResultsPage((p) => Math.max(0, p - 1))}
                    disabled={safePage === 0}
                    aria-label="Resultados anteriores"
                    className="flex h-9 w-9 items-center justify-center rounded-xl border border-white/10 bg-white/[0.04] text-white transition hover:border-violet-400 hover:bg-violet-500/20 disabled:opacity-35 disabled:hover:border-white/10 disabled:hover:bg-white/[0.04]"
                  >
                    <ChevronLeft size={18} />
                  </button>
                  <button
                    type="button"
                    onClick={() => setResultsPage((p) => Math.min(totalPages - 1, p + 1))}
                    disabled={safePage >= totalPages - 1}
                    aria-label="Ver más resultados"
                    className="flex h-9 w-9 items-center justify-center rounded-xl border border-violet-400/40 bg-violet-500/20 text-violet-200 transition hover:bg-violet-500/30 disabled:opacity-35 disabled:hover:bg-violet-500/20"
                  >
                    <ChevronRight size={18} />
                  </button>
                </div>
              )}
            </div>
          )}

          <div className="mt-8 border-t border-white/[0.08] pt-6">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-sm font-bold text-gray-300">
                Canciones en la partida ({songs.length})
              </h3>
              {songs.length > 0 && (
                <button
                  type="button"
                  onClick={clearSongs}
                  disabled={clearing}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-rose-500/30 bg-rose-500/10 px-3 py-1.5 text-xs font-semibold text-rose-300 transition hover:bg-rose-500/20 disabled:opacity-50"
                >
                  {clearing ? (
                    <Loader2 size={13} className="animate-spin" />
                  ) : (
                    <Trash2 size={13} />
                  )}
                  Limpiar canciones
                </button>
              )}
            </div>
            {songs.length === 0 ? (
              <p className="text-xs text-gray-500">
                Aún no hay canciones agregadas. Busca un artista en Spotify y pulsa &ldquo;Agregar automático&rdquo;.
              </p>
            ) : (
              <div className="grid gap-3 md:grid-cols-2">
                {songs.map((song, idx) => (
                  <div
                    key={`${song.id}-${idx}`}
                    className="flex items-start justify-between gap-3 rounded-xl border border-white/10 bg-white/[0.03] px-4 py-3"
                  >
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="truncate text-sm font-bold">
                          {idx + 1}. {song.title}
                        </p>
                        {song.spotifyUri && (
                          <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-emerald-500/20 px-2 py-0.5 text-[10px] font-bold text-emerald-300">
                            Spotify
                          </span>
                        )}
                        {!song.spotifyUri && song.previewUrl && (
                          <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-emerald-500/15 px-2 py-0.5 text-[10px] font-bold text-emerald-300">
                            <Volume2 size={11} />
                            Audio 30s
                          </span>
                        )}
                        {song.syncedLines && song.syncedLines.length > 0 && (
                          <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-violet-500/20 px-2 py-0.5 text-[10px] font-bold text-violet-300">
                            Karaoke
                          </span>
                        )}
                      </div>
                      <p className="truncate text-xs text-gray-400">
                        {song.artist} · {getGenreName(song.genreId)}
                      </p>
                      <p className="mt-1 line-clamp-1 text-xs italic text-violet-300">
                        &ldquo;{song.lyrics}&rdquo;
                      </p>
                      <p className="mt-1 truncate text-[11px] text-gray-500">
                        Opciones: {(song.options ?? []).join(" · ")}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => removeSong(song.id)}
                      className="rounded-lg p-1.5 text-gray-500 transition hover:bg-white/10 hover:text-rose-400"
                      aria-label={`Eliminar ${song.title}`}
                    >
                      <Trash2 size={15} />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </section>
      </div>
    </main>
  );
}
