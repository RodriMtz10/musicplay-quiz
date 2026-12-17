
"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  Users,
  UserRound,
  Music2,
  Clock,
  Trophy,
  Radio,
  Monitor,
  Settings2,
} from "lucide-react";

type GameConfig = {
  mode: "teams" | "individual";
  participants: {
    id: string;
    name: string;
    score: number;
  }[];
  genres: string[];
  rounds: number;
  time: number;
  points: number;
};

export default function LobbyPage() {
  const router = useRouter();
  const [config, setConfig] = useState<GameConfig | null>(null);

  useEffect(() => {
    const saved = localStorage.getItem("musicplay-config");

    if (!saved) {
      router.replace("/setup");
      return;
    }

    try {
      setConfig(JSON.parse(saved));
    } catch {
      localStorage.removeItem("musicplay-config");
      router.replace("/setup");
    }
  }, [router]);

  if (!config) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-[#080812] text-white">
        Preparando tu partida...
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-[#080812] px-5 py-10 text-white sm:px-8">
      <div className="mx-auto max-w-4xl">

        <button
          onClick={() => router.push("/setup")}
          className="mb-10 flex items-center gap-2 text-sm text-gray-400 hover:text-white"
        >
          <ArrowLeft size={17} />
          Modificar configuración
        </button>

        <div className="mb-10 text-center">
          <div className="mx-auto mb-5 flex h-16 w-16 items-center justify-center rounded-2xl bg-gradient-to-br from-violet-600 to-blue-600">
            <Radio size={30} />
          </div>

          <p className="mb-3 text-xs font-bold tracking-[0.3em] text-violet-400">
            MUSICPLAY QUIZ
          </p>

          <h1 className="text-4xl font-black sm:text-5xl">
            ¡Todo listo!
          </h1>

          <p className="mt-4 text-gray-400">
            Tu configuración de concurso está preparada.
          </p>
        </div>

        <section className="mb-6 rounded-2xl border border-violet-400/20 bg-violet-500/[0.06] p-6">
          <div className="mb-5 flex items-center gap-3">
            <Settings2 className="text-violet-400" />
            <h2 className="text-lg font-bold">Resumen de partida</h2>
          </div>

          <div className="grid gap-4 sm:grid-cols-3">
            <div className="rounded-xl bg-white/[0.04] p-4">
              <p className="mb-2 text-xs text-gray-500">MODALIDAD</p>
              <p className="font-bold">
                {config.mode === "teams" ? "Por equipos" : "Individual"}
              </p>
            </div>

            <div className="rounded-xl bg-white/[0.04] p-4">
              <p className="mb-2 text-xs text-gray-500">RONDAS</p>
              <p className="font-bold">{config.rounds}</p>
            </div>

            <div className="rounded-xl bg-white/[0.04] p-4">
              <p className="mb-2 text-xs text-gray-500">PUNTOS POR ACIERTO</p>
              <p className="font-bold">{config.points} puntos</p>
            </div>
          </div>
        </section>

        <section className="mb-6 rounded-2xl border border-white/10 bg-white/[0.025] p-6">
          <div className="mb-5 flex items-center gap-3">
            {config.mode === "teams" ? (
              <Users className="text-violet-400" />
            ) : (
              <UserRound className="text-cyan-400" />
            )}

            <h2 className="text-lg font-bold">
              {config.mode === "teams" ? "Equipos" : "Participantes"}
            </h2>
          </div>

          <div className="space-y-3">
            {config.participants.map((participant, index) => (
              <div
                key={participant.id}
                className="flex items-center justify-between rounded-xl border border-white/[0.06] bg-white/[0.025] p-4"
              >
                <div className="flex items-center gap-3">
                  <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-violet-500/15 font-bold text-violet-300">
                    {index + 1}
                  </div>

                  <div>
                    <p className="font-semibold">{participant.name}</p>
                    <p className="text-xs text-gray-500">
                      {config.mode === "teams" ? "Equipo" : "Jugador"}
                    </p>
                  </div>
                </div>

                <span className="text-sm font-bold text-gray-400">
                  0 pts
                </span>
              </div>
            ))}
          </div>
        </section>

        <section className="mb-8 rounded-2xl border border-white/10 bg-white/[0.025] p-6">
          <div className="mb-5 flex items-center gap-3">
            <Music2 className="text-violet-400" />
            <h2 className="text-lg font-bold">Géneros seleccionados</h2>
          </div>

          <div className="flex flex-wrap gap-2">
            {config.genres.map((genre) => (
              <span
                key={genre}
                className="rounded-full border border-violet-400/20 bg-violet-500/10 px-4 py-2 text-sm text-violet-300"
              >
                {genre}
              </span>
            ))}
          </div>

          <div className="mt-6 flex flex-wrap gap-5 text-sm text-gray-400">
            <span className="flex items-center gap-2">
              <Clock size={16} />
              {config.time} segundos
            </span>

            <span className="flex items-center gap-2">
              <Trophy size={16} />
              {config.points} puntos
            </span>
          </div>
        </section>

        <div className="rounded-2xl border border-dashed border-white/15 p-7 text-center">
          <Monitor size={32} className="mx-auto mb-4 text-violet-400" />

          <h2 className="text-xl font-bold">Próximamente: sala en vivo</h2>

          <p className="mx-auto mt-3 max-w-lg text-sm leading-6 text-gray-400">
            En la siguiente etapa conectaremos YouTube, generaremos el código
            de acceso y habilitaremos el panel del anfitrión y la pantalla
            del televisor.
          </p>

          <button
            onClick={() => router.push("/setup")}
            className="mt-6 rounded-xl border border-white/10 px-6 py-3 text-sm font-bold transition hover:bg-white/10"
          >
            Volver a configurar
          </button>
        </div>

      </div>
    </main>
  );
}
