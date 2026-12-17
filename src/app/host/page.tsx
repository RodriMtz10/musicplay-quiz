"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  Play,
  Pause,
  RotateCcw,
  Eye,
  SkipForward,
  Plus,
  Minus,
  Music2,
  Settings,
  Trophy,
  CheckCircle2,
} from "lucide-react";
import type { GameState } from "@/types/game";

export default function HostPage() {
  const [state, setState] = useState<GameState | null>(null);
  const [activeParticipantId, setActiveParticipantId] = useState<string>("");

  useEffect(() => {
    const es = new EventSource("/api/session/stream");
    es.onmessage = (event) => {
      try {
        const next: GameState = JSON.parse(event.data);
        setState(next);
        setActiveParticipantId((prev) => prev || next.participants[0]?.id || "");
      } catch {}
    };
    return () => es.close();
  }, []);

  const dispatch = async (type: string, payload?: unknown) => {
    await fetch("/api/session", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ type, payload }),
    });
  };

  if (!state) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-[#080812] text-white">
        <p className="text-xs font-semibold tracking-[0.3em] text-gray-500">
          CARGANDO CONTROL...
        </p>
      </main>
    );
  }

  const currentSong = state.songs[state.currentSongIndex];

  return (
    <main className="min-h-screen bg-[#080812] px-4 py-6 text-white">
      <div className="mx-auto max-w-2xl space-y-6">
        <header className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-violet-500 to-blue-600">
              <Music2 size={20} />
            </div>
            <div>
              <p className="text-lg font-black">
                MUSICPLAY<span className="text-violet-400">.</span>
              </p>
              <p className="text-[9px] font-semibold tracking-[0.3em] text-gray-500">
                PANEL ANFITRIÓN
              </p>
            </div>
          </div>

          <Link
            href="/setup"
            className="flex items-center gap-1.5 rounded-full border border-white/10 bg-white/[0.04] px-3.5 py-2 text-xs font-semibold text-gray-300 hover:bg-white/10"
          >
            <Settings size={14} />
            Setup
          </Link>
        </header>

        <section className="rounded-3xl border border-violet-400/20 bg-gradient-to-br from-violet-950/60 via-[#111126] to-blue-950/40 p-5">
          <p className="text-xs font-bold tracking-[0.25em] text-cyan-400">
            RONDA {state.roundNumber} / {state.totalRounds}
          </p>

          {currentSong ? (
            <>
              <p className="mt-2 text-xs text-gray-400">
                Respuesta correcta:{" "}
                <span className="font-bold text-emerald-400">{currentSong.title}</span>
              </p>
              <p className="mt-2 rounded-xl border border-white/10 bg-white/[0.03] p-3 text-sm italic text-violet-200">
                &ldquo;{currentSong.lyrics}&rdquo;
              </p>

              <div className="mt-4">
                <p className="mb-2 text-[11px] font-bold tracking-wider text-gray-400">
                  1. ¿Quién responde?
                </p>
                <div className="flex flex-wrap gap-2">
                  {state.participants.map((p) => (
                    <button
                      key={p.id}
                      onClick={() => setActiveParticipantId(p.id)}
                      className={`rounded-full border px-3 py-1.5 text-xs font-bold transition ${
                        activeParticipantId === p.id
                          ? "border-violet-400 bg-violet-500/25 text-white"
                          : "border-white/10 bg-white/[0.04] text-gray-400"
                      }`}
                    >
                      {p.name}
                    </button>
                  ))}
                </div>
              </div>

              <div className="mt-4 space-y-2">
                <p className="text-[11px] font-bold tracking-wider text-gray-400">
                  2. Marca la opción elegida:
                </p>
                {currentSong.options.map((option, idx) => {
                  const isCorrect = option === currentSong.title;
                  return (
                    <button
                      key={`${option}-${idx}`}
                      onClick={() =>
                        dispatch("SELECT_OPTION", {
                          option,
                          participantId: activeParticipantId,
                        })
                      }
                      className={`flex w-full items-center justify-between rounded-xl border px-4 py-3 text-left text-sm font-bold transition ${
                        state.isAnswerRevealed && isCorrect
                          ? "border-emerald-400 bg-emerald-500/20 text-emerald-200"
                          : "border-white/15 bg-white/[0.05] hover:border-violet-400"
                      }`}
                    >
                      <span>
                        {String.fromCharCode(65 + idx)}. {option}
                      </span>
                      {isCorrect && (
                        <CheckCircle2 size={16} className="text-emerald-400" />
                      )}
                    </button>
                  );
                })}
              </div>
            </>
          ) : (
            <p className="mt-2 text-sm text-gray-400">
              No hay canciones cargadas. Agrega canciones en /setup.
            </p>
          )}

          <div className="mt-5 grid grid-cols-3 gap-3">
            <button
              onClick={() => dispatch("PLAYBACK", { action: "play" })}
              className="flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-violet-600 to-blue-600 py-3 text-sm font-bold"
            >
              <Play size={16} fill="currentColor" />
              Play
            </button>
            <button
              onClick={() => dispatch("PLAYBACK", { action: "pause" })}
              className="flex items-center justify-center gap-2 rounded-xl border border-white/15 bg-white/[0.06] py-3 text-sm font-bold"
            >
              <Pause size={16} />
              Pausa
            </button>
            <button
              onClick={() => dispatch("PLAYBACK", { action: "restart" })}
              className="flex items-center justify-center gap-2 rounded-xl border border-white/15 bg-white/[0.06] py-3 text-sm font-bold"
            >
              <RotateCcw size={16} />
              Repetir
            </button>
          </div>

          <div className="mt-3 grid grid-cols-2 gap-3">
            <button
              onClick={() => dispatch("REVEAL_ANSWER")}
              className="flex items-center justify-center gap-2 rounded-xl border border-cyan-400/30 bg-cyan-500/15 py-3 text-sm font-bold text-cyan-200"
            >
              <Eye size={16} />
              Revelar y sonar
            </button>
            <button
              onClick={() => dispatch("NEXT_SONG")}
              className="flex items-center justify-center gap-2 rounded-xl border border-violet-400/30 bg-violet-500/15 py-3 text-sm font-bold text-violet-200"
            >
              <SkipForward size={16} />
              Siguiente
            </button>
          </div>
        </section>

        <section className="rounded-3xl border border-white/[0.08] bg-white/[0.025] p-5">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-xs font-bold tracking-[0.25em] text-violet-400">
              PUNTUACIÓN (+/- {state.pointsPerCorrect})
            </h2>
            <button
              onClick={() => dispatch("SET_STATUS", { status: "results" })}
              className="flex items-center gap-1.5 text-xs font-bold text-yellow-400"
            >
              <Trophy size={14} />
              Ver podio
            </button>
          </div>

          <div className="space-y-3">
            {state.participants.map((p) => (
              <div
                key={p.id}
                className="flex items-center justify-between rounded-2xl border border-white/10 bg-white/[0.04] px-4 py-3"
              >
                <div className="flex items-center gap-3">
                  <span className="h-3.5 w-3.5 rounded-full" style={{ backgroundColor: p.color }} />
                  <div>
                    <p className="text-sm font-bold">{p.name}</p>
                    <p className="font-mono text-xs text-gray-400">{p.score} pts</p>
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    onClick={() =>
                      dispatch("ADD_SCORE", {
                        participantId: p.id,
                        delta: -state.pointsPerCorrect,
                      })
                    }
                    className="flex h-10 w-10 items-center justify-center rounded-xl border border-white/10 bg-white/[0.05] text-rose-400 hover:bg-rose-500/20"
                    aria-label={`Restar puntos a ${p.name}`}
                  >
                    <Minus size={18} />
                  </button>
                  <button
                    onClick={() =>
                      dispatch("ADD_SCORE", {
                        participantId: p.id,
                        delta: state.pointsPerCorrect,
                      })
                    }
                    className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-r from-violet-600 to-blue-600 text-white"
                    aria-label={`Sumar puntos a ${p.name}`}
                  >
                    <Plus size={18} />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </section>
      </div>
    </main>
  );
}
