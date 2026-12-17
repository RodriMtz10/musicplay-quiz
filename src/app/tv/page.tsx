"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  Music2,
  Trophy,
  Radio,
  Sparkles,
  CheckCircle2,
  XCircle,
  Play,
  Pause,
  RotateCcw,
  SkipForward,
  Flag,
  Settings,
  Send,
} from "lucide-react";
import { YouTubePlayer } from "@/components/YouTubePlayer";
import type { GameState, LyricLine } from "@/types/game";

declare global {
  interface Window {
    onSpotifyWebPlaybackSDKReady?: () => void;
    Spotify?: {
      Player: new (config: {
        name: string;
        getOAuthToken: (cb: (token: string) => void) => void;
        volume?: number;
      }) => SpotifyPlayerInstance;
    };
  }
}

interface SpotifyPlayerInstance {
  connect: () => Promise<boolean>;
  disconnect: () => void;
  pause: () => Promise<void>;
  resume: () => Promise<void>;
  seek: (positionMs: number) => Promise<void>;
  getCurrentState: () => Promise<{ position: number; duration: number; paused: boolean } | null>;
  addListener: (event: string, cb: (payload: unknown) => void) => void;
}

const OPTION_STYLES = [
  "border-violet-400/40 bg-violet-600/20 text-violet-100 hover:border-violet-300",
  "border-cyan-400/40 bg-cyan-600/20 text-cyan-100 hover:border-cyan-300",
  "border-fuchsia-400/40 bg-fuchsia-600/20 text-fuchsia-100 hover:border-fuchsia-300",
];

function formatMs(ms: number): string {
  const totalSec = Math.max(0, Math.floor(ms / 1000));
  const m = Math.floor(totalSec / 60);
  const s = totalSec % 60;
  return `${m}:${String(s).padStart(2, "0")}`;
}

function playTone(
  ctx: AudioContext,
  freq: number,
  startOffset: number,
  duration: number,
  type: OscillatorType = "triangle",
  gainValue = 0.2
) {
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, ctx.currentTime + startOffset);
  gain.gain.setValueAtTime(gainValue, ctx.currentTime + startOffset);
  gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + startOffset + duration);
  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(ctx.currentTime + startOffset);
  osc.stop(ctx.currentTime + startOffset + duration);
}

function normalizeTitle(raw: string): string {
  return raw
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/\(.*?\)|\[.*?\]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function isWrittenTitleCorrect(guess: string, actualTitle: string): boolean {
  const cleanGuess = normalizeTitle(guess);
  const cleanTarget = normalizeTitle(actualTitle);
  if (!cleanGuess || !cleanTarget) return false;
  if (cleanGuess === cleanTarget) return true;
  if (cleanTarget.length >= 5 && cleanGuess.length >= 4 && cleanTarget.includes(cleanGuess)) {
    return true;
  }
  return false;
}

interface KaraokeFrameResult {
  lineIdx: number;
  litChars: number;
  isBreak: boolean;
}

function computeKaraokeFrame(
  lines: LyricLine[],
  currentSec: number,
  durationSec: number
): KaraokeFrameResult {
  if (lines.length === 0) {
    return { lineIdx: 0, litChars: 0, isBreak: true };
  }

  if (currentSec < lines[0].time - 0.6) {
    return { lineIdx: 0, litChars: 0, isBreak: true };
  }

  let idx = 0;
  for (let i = 0; i < lines.length; i++) {
    if (lines[i].time <= currentSec) {
      idx = i;
    } else {
      break;
    }
  }

  const activeLine = lines[idx];
  const totalChars = Array.from(activeLine.text).length;
  if (totalChars === 0) {
    return { lineIdx: idx, litChars: 0, isBreak: true };
  }

  const nextLineTime = lines[idx + 1]?.time ?? durationSec;
  const gapToNext = Math.max(0.6, nextLineTime - activeLine.time);
  const estimatedSingSec = Math.max(1.5, totalChars * 0.072);
  const singWindowSec = Math.min(gapToNext, estimatedSingSec * 1.25);
  const elapsedSec = Math.max(0, currentSec - activeLine.time);

  const remainingUntilNext = nextLineTime - currentSec;
  const isClearBreak =
    gapToNext >= 5.2 && elapsedSec > singWindowSec + 1.4 && remainingUntilNext > 2.2;

  if (isClearBreak) {
    return { lineIdx: idx, litChars: totalChars, isBreak: true };
  }

  const linearRatio = Math.min(1, elapsedSec / singWindowSec);
  const easedRatio = 1 - Math.pow(1 - linearRatio, 1.25);
  const litChars = Math.min(totalChars, Math.floor(easedRatio * totalChars));

  return { lineIdx: idx, litChars, isBreak: false };
}

export default function TVPage() {
  const [state, setState] = useState<GameState | null>(null);
  const [turnIndex, setTurnIndex] = useState<number>(0);
  const [turnBannerDocked, setTurnBannerDocked] = useState<boolean>(false);
  const [submitting, setSubmitting] = useState<boolean>(false);
  const [writtenAnswer, setWrittenAnswer] = useState<string>("");

  const [activeLineIdx, setActiveLineIdx] = useState<number>(0);
  const [litChars, setLitChars] = useState<number>(0);
  const [isInstrumentalBreak, setIsInstrumentalBreak] = useState<boolean>(false);
  const [spotifyReady, setSpotifyReady] = useState(false);

  const [spPosMs, setSpPosMs] = useState(0);
  const [spDurationMs, setSpDurationMs] = useState(0);
  const [spPaused, setSpPaused] = useState(true);

  const audioCtxRef = useRef<AudioContext | null>(null);
  const previewAudioRef = useRef<HTMLAudioElement | null>(null);
  const lastSoundKeyRef = useRef<string>("");
  const lastTurnKeyRef = useRef<string>("");
  const lastLocalUpdateRef = useRef<number>(0);

  const spotifyPlayerRef = useRef<SpotifyPlayerInstance | null>(null);
  const spotifyDeviceIdRef = useRef<string | null>(null);
  const spotifyTokenRef = useRef<string | null>(null);
  const lastPlayedUriNonceRef = useRef<string>("");

  useEffect(() => {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;

    const unlockAudio = () => {
      if (!audioCtxRef.current && AudioCtx) {
        audioCtxRef.current = new AudioCtx();
      }
      if (audioCtxRef.current?.state === "suspended") {
        audioCtxRef.current.resume().catch(() => {});
      }
    };

    unlockAudio();
    window.addEventListener("pointerdown", unlockAudio, { once: true });
    window.addEventListener("keydown", unlockAudio, { once: true });

    return () => {
      window.removeEventListener("pointerdown", unlockAudio);
      window.removeEventListener("keydown", unlockAudio);
    };
  }, []);

  useEffect(() => {
    let mounted = true;

    const initSpotify = async () => {
      try {
        const res = await fetch("/api/spotify/token");
        const data = (await res.json()) as { connected?: boolean; accessToken?: string };
        if (!mounted || !data.connected || !data.accessToken) return;

        spotifyTokenRef.current = data.accessToken;

        const createPlayer = () => {
          if (!window.Spotify || spotifyPlayerRef.current) return;

          const player = new window.Spotify.Player({
            name: "MusicPlay TV",
            volume: 0.85,
            getOAuthToken: (cb) => {
              fetch("/api/spotify/token")
                .then((r) => r.json())
                .then((d: { accessToken?: string }) => {
                  if (d.accessToken) {
                    spotifyTokenRef.current = d.accessToken;
                    cb(d.accessToken);
                  }
                })
                .catch(() => {
                  if (spotifyTokenRef.current) cb(spotifyTokenRef.current);
                });
            },
          });

          player.addListener("ready", (payload: unknown) => {
            const { device_id } = payload as { device_id: string };
            spotifyDeviceIdRef.current = device_id;
            if (mounted) setSpotifyReady(true);
          });

          player.addListener("not_ready", () => {
            if (mounted) setSpotifyReady(false);
          });

          player.connect();
          spotifyPlayerRef.current = player;
        };

        if (window.Spotify) {
          createPlayer();
        } else {
          window.onSpotifyWebPlaybackSDKReady = createPlayer;
          const script = document.createElement("script");
          script.src = "https://sdk.scdn.co/spotify-player.js";
          script.async = true;
          document.body.appendChild(script);
        }
      } catch {}
    };

    initSpotify();

    return () => {
      mounted = false;
      spotifyPlayerRef.current?.disconnect();
    };
  }, []);

  useEffect(() => {
    fetch("/api/session")
      .then((r) => r.json())
      .then((data: GameState) => {
        if (!data) return;
        setState(data);
        if (typeof data.activeParticipantIndex === "number") {
          setTurnIndex(data.activeParticipantIndex);
        }
      })
      .catch(() => {});

    const es = new EventSource("/api/session/stream");
    es.onmessage = (event) => {
      try {
        const next: GameState = JSON.parse(event.data);
        if (Date.now() - lastLocalUpdateRef.current < 400) return;

        setState((prev) => {
          if (prev && next.roundNumber < prev.roundNumber) return prev;
          if (
            prev &&
            next.roundNumber === prev.roundNumber &&
            prev.isAnswerRevealed &&
            !next.isAnswerRevealed
          ) {
            return prev;
          }
          if (typeof next.activeParticipantIndex === "number") {
            setTurnIndex(next.activeParticipantIndex);
          }
          return next;
        });
      } catch {}
    };
    return () => es.close();
  }, []);

  useEffect(() => {
    if (!state || state.status === "lobby" || state.status === "results") return;
    const count = Math.max(1, state.participants.length);
    const safeIdx = turnIndex % count;
    const turnKey = `${state.roundNumber}-${safeIdx}-${state.status}`;

    if (lastTurnKeyRef.current === turnKey) return;
    lastTurnKeyRef.current = turnKey;

    if (state.status === "playing") {
      setWrittenAnswer("");
      setActiveLineIdx(0);
      setLitChars(0);
      setIsInstrumentalBreak(false);
      setSpPosMs(0);
      setSpDurationMs(0);
      setSpPaused(true);
      setTurnBannerDocked(false);

      const timer = setTimeout(() => {
        setTurnBannerDocked(true);
      }, 1900);
      return () => clearTimeout(timer);
    }

    setTurnBannerDocked(true);
  }, [state?.roundNumber, state?.status, state?.participants.length, turnIndex]);

  useEffect(() => {
    if (!state) return;
    const currentSong = state.songs[state.currentSongIndex];
    const hasSpotify = Boolean(currentSong?.spotifyUri && spotifyReady && spotifyDeviceIdRef.current);

    if (!hasSpotify) return;

    const player = spotifyPlayerRef.current;
    const deviceId = spotifyDeviceIdRef.current;
    const token = spotifyTokenRef.current;

    if (!state.isAnswerRevealed || state.playback.action === "pause") {
      player?.pause().catch(() => {});
      return;
    }

    if (state.playback.action === "play") {
      player?.resume().catch(() => {});
      return;
    }

    if (state.playback.action === "restart" && currentSong?.spotifyUri && token && deviceId) {
      const key = `${currentSong.spotifyUri}-${state.playback.nonce}`;
      if (lastPlayedUriNonceRef.current === key) return;
      lastPlayedUriNonceRef.current = key;

      fetch(`https://api.spotify.com/v1/me/player/play?device_id=${encodeURIComponent(deviceId)}`, {
        method: "PUT",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          uris: [currentSong.spotifyUri],
          position_ms: 0,
        }),
      }).catch(() => {});
    }
  }, [
    state?.playback.nonce,
    state?.playback.action,
    state?.isAnswerRevealed,
    state?.currentSongIndex,
    state?.songs,
    spotifyReady,
  ]);

  useEffect(() => {
    if (!state || !state.isAnswerRevealed || !spotifyReady) return;
    const currentSong = state.songs[state.currentSongIndex];
    if (!currentSong?.spotifyUri) return;

    const lines = currentSong.syncedLines ?? [];

    const interval = setInterval(async () => {
      const spState = await spotifyPlayerRef.current?.getCurrentState();
      if (!spState) return;

      setSpPosMs(spState.position);
      setSpDurationMs(spState.duration);
      setSpPaused(spState.paused);

      if (lines.length > 0) {
        const currentSec = spState.position / 1000;
        const durationSec = spState.duration / 1000;
        const frame = computeKaraokeFrame(lines, currentSec, durationSec);
        setActiveLineIdx(frame.lineIdx);
        setLitChars(frame.litChars);
        setIsInstrumentalBreak(frame.isBreak);
      }
    }, 30);

    return () => clearInterval(interval);
  }, [state?.isAnswerRevealed, state?.currentSongIndex, state?.songs, spotifyReady]);

  const pushState = async (nextPayload: GameState) => {
    lastLocalUpdateRef.current = Date.now();
    await fetch("/api/session", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        type: "SET_STATE",
        payload: nextPayload,
      }),
    });
  };

  const revealWithEvaluation = async (answerLabel: string, isCorrect: boolean) => {
    if (!state || state.isAnswerRevealed || submitting) return;
    const currentSong = state.songs[state.currentSongIndex];
    if (!currentSong || state.participants.length === 0) return;

    setSubmitting(true);
    try {
      const activeIdx = turnIndex % state.participants.length;
      const updatedParticipants = state.participants.map((p, idx) =>
        idx === activeIdx && isCorrect ? { ...p, score: p.score + state.pointsPerCorrect } : p
      );

      const nextState: GameState = {
        ...state,
        activeParticipantIndex: activeIdx,
        participants: updatedParticipants,
        selectedOption: answerLabel,
        lastAnswerCorrect: isCorrect,
        isAnswerRevealed: true,
        status: "revealed",
        playback: { action: "restart", nonce: Date.now() },
      };

      setState(nextState);
      await pushState(nextState);
    } finally {
      setSubmitting(false);
    }
  };

  const handleSelectOption = async (option: string) => {
    const currentSong = state?.songs[state.currentSongIndex];
    if (!currentSong) return;
    await revealWithEvaluation(option, option === currentSong.title);
  };

  const handleSubmitWrittenAnswer = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!state || state.isAnswerRevealed || submitting) return;
    const currentSong = state.songs[state.currentSongIndex];
    if (!currentSong) return;

    const trimmed = writtenAnswer.trim();
    if (!trimmed) return;

    const isCorrect = isWrittenTitleCorrect(trimmed, currentSong.title);
    await revealWithEvaluation(trimmed, isCorrect);
  };

  const handleGiveUpWritten = async () => {
    if (!state || state.isAnswerRevealed || submitting) return;
    await revealWithEvaluation(writtenAnswer.trim() || "Sin respuesta", false);
  };

  const handleNextRound = async () => {
    if (!state || submitting) return;
    setSubmitting(true);
    try {
      const participantCount = Math.max(1, state.participants.length);
      const nextTurn = (turnIndex + 1) % participantCount;
      const isLastRound = state.roundNumber >= state.totalRounds;

      if (isLastRound) {
        const nextState: GameState = {
          ...state,
          status: "results",
          isAnswerRevealed: false,
          playback: { action: "pause", nonce: Date.now() },
        };
        setState(nextState);
        await pushState(nextState);
        return;
      }

      const nextSongIndex = (state.currentSongIndex + 1) % Math.max(1, state.songs.length);
      const nextState: GameState = {
        ...state,
        roundNumber: state.roundNumber + 1,
        currentSongIndex: nextSongIndex,
        activeParticipantIndex: nextTurn,
        selectedOption: undefined,
        lastAnswerCorrect: undefined,
        isAnswerRevealed: false,
        status: "playing",
        playback: { action: "pause", nonce: Date.now() },
      };

      setTurnIndex(nextTurn);
      setTurnBannerDocked(false);
      setState(nextState);
      await pushState(nextState);
    } finally {
      setSubmitting(false);
    }
  };

  const handleRestartAudio = async () => {
    if (!state) return;
    const nextState: GameState = {
      ...state,
      playback: { action: "restart", nonce: Date.now() },
    };
    lastPlayedUriNonceRef.current = "";
    setState(nextState);
    await pushState(nextState);
  };

  const handleFinishGame = async () => {
    if (!state) return;
    const nextState: GameState = {
      ...state,
      status: "results",
      isAnswerRevealed: false,
      playback: { action: "pause", nonce: Date.now() },
    };
    setState(nextState);
    await pushState(nextState);
  };

  const toggleSpotifyPlayback = async () => {
    if (!state) return;
    const nextAction = spPaused ? ("play" as const) : ("pause" as const);
    if (spotifyPlayerRef.current) {
      if (spPaused) {
        spotifyPlayerRef.current.resume().catch(() => {});
      } else {
        spotifyPlayerRef.current.pause().catch(() => {});
      }
    }
    const nextState: GameState = {
      ...state,
      playback: { action: nextAction, nonce: Date.now() },
    };
    setState(nextState);
    await pushState(nextState);
  };

  const handleSeek = (e: React.ChangeEvent<HTMLInputElement>) => {
    const nextMs = Number(e.target.value);
    setSpPosMs(nextMs);
    spotifyPlayerRef.current?.seek(nextMs).catch(() => {});
  };

  useEffect(() => {
    const audioEl = previewAudioRef.current;
    if (!audioEl || !state) return;

    const currentSong = state.songs[state.currentSongIndex];
    const usingSpotify = Boolean(currentSong?.spotifyUri && spotifyReady);
    const hasPreview = Boolean(currentSong?.previewUrl) && !usingSpotify;

    if (!hasPreview || !state.isAnswerRevealed) {
      audioEl.pause();
      return;
    }

    if (state.playback.action === "pause") {
      audioEl.pause();
    } else if (state.playback.action === "restart") {
      audioEl.currentTime = 0;
      audioEl.play().catch(() => {});
    } else if (state.playback.action === "play") {
      audioEl.play().catch(() => {});
    }
  }, [
    state?.playback.nonce,
    state?.playback.action,
    state?.isAnswerRevealed,
    state?.currentSongIndex,
    state?.songs,
    spotifyReady,
  ]);

  useEffect(() => {
    if (!state) return;

    if (!audioCtxRef.current) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (AudioCtx) {
        audioCtxRef.current = new AudioCtx();
      }
    }

    const ctx = audioCtxRef.current;
    if (!ctx) return;

    if (ctx.state === "suspended") {
      ctx.resume().catch(() => {});
    }

    if (state.status === "revealed") {
      const key = `rev-${state.roundNumber}-${state.selectedOption}-${state.lastAnswerCorrect}`;
      if (lastSoundKeyRef.current === key) return;
      lastSoundKeyRef.current = key;

      if (state.lastAnswerCorrect !== true) {
        playTone(ctx, 220, 0, 0.22, "sawtooth", 0.16);
        playTone(ctx, 164.81, 0.18, 0.35, "sawtooth", 0.16);
      } else {
        playTone(ctx, 523.25, 0, 0.12, "triangle", 0.2);
        playTone(ctx, 659.25, 0.1, 0.12, "triangle", 0.2);
        playTone(ctx, 783.99, 0.2, 0.3, "triangle", 0.22);
      }
    } else if (state.status === "results") {
      const key = `res-${state.roundNumber}`;
      if (lastSoundKeyRef.current === key) return;
      lastSoundKeyRef.current = key;

      playTone(ctx, 523.25, 0, 0.15, "triangle", 0.2);
      playTone(ctx, 659.25, 0.15, 0.15, "triangle", 0.2);
      playTone(ctx, 783.99, 0.3, 0.15, "triangle", 0.2);
      playTone(ctx, 1046.5, 0.45, 0.5, "triangle", 0.25);
    }
  }, [state]);

  if (!state) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-[#080812] text-white">
        <p className="text-sm font-semibold tracking-[0.3em] text-gray-500">
          CONECTANDO CON MUSICPLAY...
        </p>
      </main>
    );
  }

  const currentSong = state.songs[state.currentSongIndex];
  const currentGenre = state.genres.find((g) => g.id === currentSong?.genreId)?.name ?? "General";
  const activeParticipant =
    state.participants[turnIndex % Math.max(1, state.participants.length)] ?? null;
  const sortedParticipants = [...state.participants].sort((a, b) => b.score - a.score);
  const shouldPlayReward = state.isAnswerRevealed;
  const isCorrectAnswer = state.lastAnswerCorrect === true;
  const isWrongAnswer = state.isAnswerRevealed && !isCorrectAnswer;
  const isWriteMode = state.roundType === "write_title";
  const usingSpotify = Boolean(currentSong?.spotifyUri && spotifyReady);
  const hasPreview = Boolean(currentSong?.previewUrl) && !usingSpotify;
  const syncedLines = currentSong?.syncedLines ?? [];
  const showKaraoke = shouldPlayReward && syncedLines.length > 0 && usingSpotify;
  const activeText = syncedLines[activeLineIdx]?.text ?? currentSong?.lyrics ?? "";
  const wordTokens = activeText.split(" ").filter(Boolean);

  let runningCharIndex = 0;

  return (
    <main className="min-h-screen overflow-hidden bg-[#080812] text-white">
      <div className="pointer-events-none fixed inset-0 overflow-hidden">
        <div className="absolute -top-48 left-1/4 h-[500px] w-[500px] rounded-full bg-violet-700/15 blur-[140px]" />
        <div className="absolute right-0 top-1/3 h-[450px] w-[450px] rounded-full bg-blue-600/10 blur-[140px]" />
        <div className="absolute bottom-0 left-0 h-[400px] w-[400px] rounded-full bg-fuchsia-700/10 blur-[140px]" />
      </div>

      <div className="relative z-10 mx-auto flex min-h-screen max-w-7xl flex-col px-6 py-6 lg:px-10">
        <header className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-gradient-to-br from-violet-500 to-blue-600 shadow-lg shadow-violet-500/20">
              <Music2 size={24} />
            </div>
            <div>
              <p className="text-xl font-black tracking-tight">
                MUSICPLAY<span className="text-violet-400">.</span>
              </p>
              <p className="text-[9px] font-semibold tracking-[0.3em] text-gray-500">
                PANTALLA PRINCIPAL
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            {activeParticipant && state.status !== "lobby" && state.status !== "results" && (
              <div
                className={`flex items-center gap-2.5 rounded-full border px-4 py-1.5 text-xs font-black tracking-wider transition-all duration-700 ${
                  turnBannerDocked
                    ? "scale-100 opacity-100"
                    : "pointer-events-none scale-75 opacity-0"
                }`}
                style={{
                  borderColor: `${activeParticipant.color}88`,
                  backgroundColor: `${activeParticipant.color}26`,
                }}
              >
                <span
                  className="h-2.5 w-2.5 rounded-full"
                  style={{ backgroundColor: activeParticipant.color }}
                />
                <span>TURNO: {activeParticipant.name.toUpperCase()}</span>
              </div>
            )}

            {spotifyReady && (
              <span className="rounded-full border border-emerald-400/40 bg-emerald-500/15 px-3 py-1.5 text-[11px] font-bold text-emerald-300">
                Spotify activo
              </span>
            )}

            {state.status !== "lobby" && state.status !== "results" && (
              <>
                <span className="rounded-full border border-violet-400/30 bg-violet-500/15 px-4 py-1.5 text-xs font-bold tracking-widest text-violet-200">
                  RONDA {state.roundNumber} / {state.totalRounds}
                </span>
                <span className="rounded-full border border-cyan-400/30 bg-cyan-500/15 px-4 py-1.5 text-xs font-bold tracking-widest text-cyan-200">
                  {currentGenre.toUpperCase()}
                </span>
              </>
            )}

            <Link
              href="/setup"
              className="flex items-center gap-1.5 rounded-full border border-white/15 bg-white/[0.04] px-3.5 py-1.5 text-xs font-semibold text-gray-300 transition hover:border-violet-400 hover:text-white"
            >
              <Settings size={14} />
              Configurar
            </Link>
          </div>
        </header>

        {state.status === "lobby" && (
          <section className="flex flex-1 flex-col items-center justify-center text-center">
            <div className="mb-6 flex items-center gap-2 rounded-full border border-violet-400/20 bg-violet-500/10 px-4 py-2 text-xs font-semibold tracking-wider text-violet-300">
              <Radio size={14} />
              ESPERANDO INICIO DE PARTIDA
            </div>
            <h1 className="text-5xl font-black tracking-tight sm:text-7xl">
              <span className="bg-gradient-to-r from-violet-400 via-fuchsia-400 to-cyan-400 bg-clip-text text-transparent">
                MUSICPLAY QUIZ
              </span>
            </h1>
            <p className="mt-4 max-w-xl text-gray-400">
              Configura tus canciones en{" "}
              <Link href="/setup" className="font-bold text-white underline">
                /setup
              </Link>{" "}
              y al guardar se abrirá esta vista lista para jugar.
            </p>
          </section>
        )}

        {(state.status === "playing" || state.status === "revealed") && currentSong && (
          <section className="relative my-auto grid gap-8 py-6 lg:grid-cols-3">
            {activeParticipant && !turnBannerDocked && state.status === "playing" && (
              <div
                onClick={() => setTurnBannerDocked(true)}
                className="fixed inset-0 z-30 flex cursor-pointer items-center justify-center bg-[#080812]/80 backdrop-blur-md transition-opacity duration-500"
              >
                <div
                  className="animate-pulse rounded-3xl border-2 px-12 py-10 text-center shadow-2xl"
                  style={{
                    borderColor: activeParticipant.color,
                    backgroundColor: `${activeParticipant.color}22`,
                  }}
                >
                  <p className="text-xs font-black tracking-[0.35em] text-gray-300">
                    SIGUIENTE TURNO
                  </p>
                  <p className="mt-3 text-5xl font-black tracking-tight text-white sm:text-7xl">
                    {activeParticipant.name}
                  </p>
                  <p className="mt-3 text-sm font-semibold text-gray-300">
                    {isWriteMode
                      ? "Escribe el nombre de la canción"
                      : "Toca la respuesta correcta en pantalla"}
                  </p>
                </div>
              </div>
            )}

            <div className="flex flex-col gap-6 lg:col-span-2">
              <p className="text-xs font-bold tracking-[0.3em] text-cyan-400">
                {showKaraoke
                  ? "MODO KARAOKE SINCRONIZADO (SPOTIFY)"
                  : state.isAnswerRevealed
                    ? "RESPUESTA REVELADA"
                    : isWriteMode
                      ? "MODO DIFÍCIL — ESCRIBE EL NOMBRE DE LA CANCIÓN"
                      : "ADIVINA LA CANCIÓN POR SU LETRA"}
              </p>

              <div className="rounded-3xl border border-violet-400/20 bg-gradient-to-br from-violet-950/60 via-[#111126] to-blue-950/40 p-8 text-center shadow-2xl">
                {showKaraoke ? (
                  <div className="space-y-4">
                    <p className="mb-2 text-xs font-bold tracking-[0.3em] text-emerald-400">
                      {isInstrumentalBreak ? "MÚSICA / PAUSA" : "KARAOKE"}
                    </p>
                    <p className="min-h-7 text-lg font-semibold text-gray-500/80 transition-all duration-300">
                      {syncedLines[activeLineIdx - 1]?.text ?? ""}
                    </p>

                    {isInstrumentalBreak ? (
                      <p className="mx-auto max-w-2xl py-2 text-2xl font-bold tracking-wide text-violet-300/80 sm:text-3xl">
                        Instrumental en curso
                      </p>
                    ) : (
                      <p className="mx-auto flex max-w-2xl flex-wrap justify-center gap-x-2.5 gap-y-1 text-3xl font-black leading-snug tracking-tight sm:text-4xl">
                        {wordTokens.map((word, wIdx) => {
                          const wordChars = Array.from(word);
                          const wordStartIdx = runningCharIndex;
                          runningCharIndex += wordChars.length + 1;

                          return (
                            <span
                              key={`${activeLineIdx}-${wIdx}`}
                              className="inline-block whitespace-nowrap"
                            >
                              {wordChars.map((ch, cIdx) => {
                                const globalIdx = wordStartIdx + cIdx;
                                const isLit = globalIdx < litChars;
                                return (
                                  <span
                                    key={`${activeLineIdx}-${wIdx}-${cIdx}`}
                                    className={`transition-colors duration-75 ${
                                      isLit
                                        ? "text-cyan-200 drop-shadow-[0_0_10px_rgba(103,232,249,0.5)]"
                                        : "text-white/25"
                                    }`}
                                  >
                                    {ch}
                                  </span>
                                );
                              })}
                            </span>
                          );
                        })}
                      </p>
                    )}

                    <p className="min-h-7 text-lg font-semibold text-gray-400/70 transition-all duration-300">
                      {syncedLines[activeLineIdx + 1]?.text ?? ""}
                    </p>
                  </div>
                ) : (
                  <>
                    <p className="mb-3 text-xs font-bold tracking-[0.3em] text-violet-400">
                      LETRA
                    </p>
                    <p className="text-3xl font-black leading-snug text-white sm:text-4xl">
                      &ldquo;{currentSong.lyrics}&rdquo;
                    </p>
                  </>
                )}
              </div>

              {isWriteMode ? (
                <div className="rounded-3xl border border-white/10 bg-white/[0.03] p-6">
                  {!state.isAnswerRevealed ? (
                    <form onSubmit={handleSubmitWrittenAnswer} className="space-y-4">
                      <label className="block text-xs font-bold tracking-[0.25em] text-fuchsia-300">
                        ESCRIBE EL TÍTULO DE LA CANCIÓN
                      </label>
                      <div className="flex flex-col gap-3 sm:flex-row">
                        <input
                          type="text"
                          value={writtenAnswer}
                          onChange={(e) => setWrittenAnswer(e.target.value)}
                          placeholder="Escribe aquí el nombre de la canción..."
                          autoFocus
                          className="flex-1 rounded-2xl border border-white/15 bg-[#0c0c1c] px-5 py-3.5 text-lg font-bold text-white outline-none focus:border-fuchsia-400"
                        />
                        <button
                          type="submit"
                          disabled={submitting || !writtenAnswer.trim()}
                          className="flex items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-fuchsia-600 to-violet-600 px-6 py-3.5 text-sm font-black transition hover:scale-[1.02] disabled:opacity-45"
                        >
                          <Send size={16} />
                          Validar
                        </button>
                      </div>
                      <div className="flex justify-end">
                        <button
                          type="button"
                          onClick={handleGiveUpWritten}
                          disabled={submitting}
                          className="text-xs font-semibold text-gray-400 underline transition hover:text-rose-300"
                        >
                          No lo saben / Revelar respuesta
                        </button>
                      </div>
                    </form>
                  ) : (
                    <div className="flex flex-col items-center justify-between gap-4 sm:flex-row">
                      <div>
                        <p className="text-[11px] font-bold tracking-[0.25em] text-gray-400">
                          RESPUESTA INGRESADA
                        </p>
                        <p className="mt-1 text-xl font-black text-white">
                          {state.selectedOption || "Sin respuesta"}
                        </p>
                      </div>
                      <div className="text-right">
                        <p className="text-[11px] font-bold tracking-[0.25em] text-emerald-400">
                          CANCIÓN CORRECTA
                        </p>
                        <p className="mt-1 text-xl font-black text-emerald-200">
                          {currentSong.title}
                        </p>
                      </div>
                      {isCorrectAnswer ? (
                        <CheckCircle2 size={28} className="shrink-0 text-emerald-400" />
                      ) : (
                        <XCircle size={28} className="shrink-0 text-rose-400" />
                      )}
                    </div>
                  )}
                </div>
              ) : (
                <div className="grid gap-4 sm:grid-cols-3">
                  {currentSong.options.map((option, idx) => {
                    const isCorrectOption = option === currentSong.title;
                    const isSelected = state.selectedOption === option;
                    let styleClass = OPTION_STYLES[idx % OPTION_STYLES.length];

                    if (state.isAnswerRevealed) {
                      if (isCorrectOption) {
                        styleClass =
                          "border-emerald-400 bg-emerald-500/25 text-emerald-100 ring-2 ring-emerald-400/50";
                      } else if (isSelected) {
                        styleClass = "border-rose-400 bg-rose-500/25 text-rose-100";
                      } else {
                        styleClass = "border-white/10 bg-white/[0.03] text-gray-500 opacity-50";
                      }
                    }

                    return (
                      <button
                        key={`${option}-${idx}`}
                        type="button"
                        disabled={state.isAnswerRevealed || submitting}
                        onClick={() => handleSelectOption(option)}
                        className={`flex min-h-24 flex-col items-center justify-center rounded-2xl border p-4 text-center transition active:scale-[0.98] disabled:cursor-default ${styleClass}`}
                      >
                        <span className="mb-1 text-[10px] font-black tracking-[0.25em] opacity-70">
                          OPCIÓN {String.fromCharCode(65 + idx)}
                        </span>
                        <p className="text-base font-black sm:text-lg">{option}</p>
                        {state.isAnswerRevealed && isCorrectOption && (
                          <CheckCircle2 size={20} className="mt-2 text-emerald-400" />
                        )}
                        {state.isAnswerRevealed && isSelected && !isCorrectOption && (
                          <XCircle size={20} className="mt-2 text-rose-400" />
                        )}
                      </button>
                    );
                  })}
                </div>
              )}

              {shouldPlayReward && (
                <div
                  className={`space-y-4 rounded-2xl border p-5 ${
                    isWrongAnswer
                      ? "border-rose-400/30 bg-rose-500/10"
                      : "border-emerald-400/30 bg-emerald-500/10"
                  }`}
                >
                  <p
                    className={`flex items-center justify-center gap-2 text-center text-xs font-bold tracking-[0.3em] ${
                      isWrongAnswer ? "text-rose-300" : "text-emerald-300"
                    }`}
                  >
                    <Sparkles size={14} />
                    {isWrongAnswer
                      ? `INCORRECTO — ERA "${currentSong.title}" (${currentSong.artist})`
                      : `¡CORRECTO! ESCUCHA LA CANCIÓN (${currentSong.artist})`}
                  </p>

                  {usingSpotify ? (
                    <div className="flex items-center gap-4 rounded-2xl border border-white/10 bg-[#0d0d1a] p-4">
                      {currentSong.albumImage ? (
                        <img
                          src={currentSong.albumImage}
                          alt={currentSong.title}
                          className="h-16 w-16 shrink-0 rounded-xl object-cover shadow-lg"
                        />
                      ) : (
                        <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-xl bg-emerald-500/20 text-emerald-300">
                          <Music2 size={28} />
                        </div>
                      )}

                      <div className="min-w-0 flex-1 space-y-2">
                        <div className="flex items-center justify-between gap-2">
                          <div className="min-w-0">
                            <p className="truncate text-sm font-black text-white">
                              {currentSong.title}
                            </p>
                            <p className="truncate text-xs text-gray-400">
                              {currentSong.artist}
                            </p>
                          </div>
                          <button
                            type="button"
                            onClick={toggleSpotifyPlayback}
                            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-emerald-500 text-black transition hover:scale-105 hover:bg-emerald-400"
                            aria-label={spPaused ? "Reproducir" : "Pausar"}
                          >
                            {spPaused ? (
                              <Play size={18} fill="currentColor" />
                            ) : (
                              <Pause size={18} fill="currentColor" />
                            )}
                          </button>
                        </div>

                        <div className="flex items-center gap-2">
                          <span className="w-9 text-right font-mono text-[11px] text-gray-400">
                            {formatMs(spPosMs)}
                          </span>
                          <input
                            type="range"
                            min={0}
                            max={spDurationMs || 1}
                            value={spPosMs}
                            onChange={handleSeek}
                            className="h-1.5 flex-1 cursor-pointer appearance-none rounded-lg bg-white/15 accent-emerald-400"
                          />
                          <span className="w-9 font-mono text-[11px] text-gray-400">
                            {formatMs(spDurationMs)}
                          </span>
                        </div>
                      </div>
                    </div>
                  ) : hasPreview ? (
                    <audio
                      ref={previewAudioRef}
                      src={currentSong.previewUrl}
                      controls
                      autoPlay
                      className="mx-auto w-full max-w-lg"
                    />
                  ) : (
                    <YouTubePlayer
                      videoId={currentSong.youtubeId}
                      startSeconds={currentSong.startSeconds}
                      clipDuration={currentSong.clipDuration}
                      command={state.playback}
                      autoPlay={true}
                    />
                  )}
                </div>
              )}

              <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-white/10 bg-white/[0.03] px-5 py-3.5">
                <div className="flex flex-wrap items-center gap-2.5">
                  <button
                    type="button"
                    onClick={toggleSpotifyPlayback}
                    className="flex items-center gap-2 rounded-xl border border-white/15 bg-white/[0.05] px-4 py-2 text-xs font-bold transition hover:border-emerald-400"
                  >
                    {spPaused ? <Play size={15} /> : <Pause size={15} />}
                    {spPaused ? "Reanudar" : "Pausar"}
                  </button>
                  <button
                    type="button"
                    onClick={handleRestartAudio}
                    className="flex items-center gap-2 rounded-xl border border-white/15 bg-white/[0.05] px-4 py-2 text-xs font-bold transition hover:border-cyan-400"
                  >
                    <RotateCcw size={15} />
                    Repetir pista
                  </button>
                </div>

                <div className="flex flex-wrap items-center gap-2.5">
                  <button
                    type="button"
                    onClick={handleNextRound}
                    disabled={submitting}
                    className="flex items-center gap-2 rounded-xl bg-gradient-to-r from-violet-600 to-blue-600 px-5 py-2 text-xs font-black transition hover:scale-[1.02] disabled:opacity-50"
                  >
                    <SkipForward size={15} />
                    {state.roundNumber >= state.totalRounds ? "Ver resultados" : "Siguiente ronda"}
                  </button>
                  <button
                    type="button"
                    onClick={handleFinishGame}
                    className="flex items-center gap-2 rounded-xl border border-rose-400/30 bg-rose-500/10 px-4 py-2 text-xs font-bold text-rose-200 transition hover:bg-rose-500/20"
                  >
                    <Flag size={15} />
                    Finalizar
                  </button>
                </div>
              </div>
            </div>

            <aside className="flex flex-col rounded-3xl border border-white/[0.08] bg-white/[0.025] p-6">
              <h3 className="mb-5 flex items-center gap-2 text-xs font-bold tracking-[0.3em] text-violet-400">
                <Trophy size={16} />
                MARCADOR EN VIVO
              </h3>
              <div className="space-y-3">
                {sortedParticipants.map((p, idx) => {
                  const isCurrentTurn = activeParticipant?.id === p.id;
                  return (
                    <div
                      key={p.id}
                      className={`flex items-center justify-between rounded-2xl border px-4 py-3.5 transition ${
                        isCurrentTurn
                          ? "border-cyan-400/60 bg-cyan-500/10"
                          : "border-white/10 bg-white/[0.04]"
                      }`}
                    >
                      <div className="flex items-center gap-3">
                        <span className="text-sm font-black text-gray-500">#{idx + 1}</span>
                        <span
                          className="h-3.5 w-3.5 rounded-full"
                          style={{ backgroundColor: p.color }}
                        />
                        <span className="font-bold">{p.name}</span>
                      </div>
                      <span className="font-mono text-2xl font-black text-white">{p.score}</span>
                    </div>
                  );
                })}
              </div>
            </aside>
          </section>
        )}

        {state.status === "results" && (
          <section className="flex flex-1 flex-col items-center justify-center py-10 text-center">
            <Trophy size={56} className="mb-4 text-yellow-400" />
            <p className="text-xs font-bold tracking-[0.3em] text-violet-400">
              RESULTADOS FINALES
            </p>
            <h1 className="mt-2 text-5xl font-black sm:text-6xl">
              {sortedParticipants[0]?.name ?? "Sin ganador"}
            </h1>
            <p className="mt-2 text-xl font-bold text-cyan-400">
              {sortedParticipants[0]?.score ?? 0} puntos
            </p>

            <div className="mt-10 w-full max-w-xl space-y-3">
              {sortedParticipants.map((p, idx) => (
                <div
                  key={p.id}
                  className="flex items-center justify-between rounded-2xl border border-white/10 bg-white/[0.04] px-6 py-4"
                >
                  <div className="flex items-center gap-4">
                    <span className="text-lg font-black text-gray-500">#{idx + 1}</span>
                    <span className="h-4 w-4 rounded-full" style={{ backgroundColor: p.color }} />
                    <span className="text-lg font-bold">{p.name}</span>
                  </div>
                  <span className="font-mono text-2xl font-black">{p.score}</span>
                </div>
              ))}
            </div>
          </section>
        )}
      </div>
    </main>
  );
}
