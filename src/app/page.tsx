
import {
  Music2,
  Play,
  Users,
  UserRound,
  Trophy,
  Headphones,
  Sparkles,
  ArrowRight,
  Radio,
  Gamepad2,
  Zap,
} from "lucide-react";

const features = [
  {
    icon: Users,
    title: "Modo equipos",
    description: "Forma hasta cuatro equipos y compite por el primer lugar.",
    color: "from-violet-500 to-purple-600",
  },
  {
    icon: UserRound,
    title: "Modo individual",
    description: "Demuestra cuánto sabes de música frente a tus amigos.",
    color: "from-cyan-500 to-blue-600",
  },
  {
    icon: Headphones,
    title: "Tu música favorita",
    description: "Busca canciones directamente en YouTube.",
    color: "from-pink-500 to-rose-600",
  },
];

export default function Home() {
  return (
    <main className="min-h-screen overflow-hidden bg-[#080812] text-white">
      {/* Background effects */}
      <div className="pointer-events-none fixed inset-0 overflow-hidden">
        <div className="absolute -top-48 left-1/4 h-[500px] w-[500px] rounded-full bg-violet-700/15 blur-[140px]" />
        <div className="absolute right-0 top-1/3 h-[450px] w-[450px] rounded-full bg-blue-600/10 blur-[140px]" />
        <div className="absolute bottom-0 left-0 h-[400px] w-[400px] rounded-full bg-fuchsia-700/10 blur-[140px]" />
      </div>

      {/* Navigation */}
      <nav className="relative z-10 mx-auto flex max-w-7xl items-center justify-between px-6 py-6 lg:px-10">
        <a href="#" className="flex items-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-gradient-to-br from-violet-500 to-blue-600 shadow-lg shadow-violet-500/20">
            <Music2 size={25} />
          </div>
          <div>
            <p className="text-xl font-black tracking-tight">
              MUSICPLAY<span className="text-violet-400">.</span>
            </p>
            <p className="text-[9px] font-semibold tracking-[0.3em] text-gray-500">
              THE MUSIC CHALLENGE
            </p>
          </div>
        </a>

        <div className="hidden items-center gap-8 text-sm font-medium text-gray-400 md:flex">
          <a href="#modos" className="transition hover:text-white">
            Modos de juego
          </a>
          <a href="#como-jugar" className="transition hover:text-white">
            ¿Cómo jugar?
          </a>
        </div>

        <a
          href="/setup"
          className="rounded-full border border-white/10 px-5 py-2.5 text-sm font-semibold transition hover:border-violet-400/60 hover:bg-white/5"
        >
          Explorar
        </a>
      </nav>

      {/* Hero */}
      <section className="relative z-10 mx-auto flex min-h-[650px] max-w-7xl flex-col items-center justify-center px-6 pb-24 pt-16 text-center">
        <div className="mb-8 flex items-center gap-2 rounded-full border border-violet-400/20 bg-violet-500/10 px-4 py-2 text-xs font-semibold tracking-wider text-violet-300">
          <Sparkles size={14} />
          EL CONCURSO MUSICAL DEFINITIVO
        </div>

        <h1 className="max-w-5xl text-5xl font-black leading-[1.05] tracking-tight sm:text-7xl lg:text-8xl">
          ¿QUÉ TANTO
          <br />
          <span className="bg-gradient-to-r from-violet-400 via-fuchsia-400 to-cyan-400 bg-clip-text text-transparent">
            SABES DE MÚSICA?
          </span>
        </h1>

        <p className="mt-8 max-w-2xl text-base leading-8 text-gray-400 sm:text-lg">
          Escucha, adivina y demuestra quién tiene el mejor oído musical.
          Reúne a tus amigos, forma equipos y prepárate para competir.
        </p>

        <div className="mt-10 flex w-full flex-col justify-center gap-4 sm:w-auto sm:flex-row">
          <a
            href="/setup"
            className="group flex items-center justify-center gap-3 rounded-xl bg-gradient-to-r from-violet-600 to-blue-600 px-8 py-4 font-bold shadow-xl shadow-violet-600/20 transition hover:scale-[1.03] hover:shadow-violet-500/30"
          >
            <Play size={19} fill="currentColor" />
            Crear partida
            <ArrowRight
              size={18}
              className="transition group-hover:translate-x-1"
            />
          </a>

          <a
            href="#como-jugar"
            className="flex items-center justify-center gap-3 rounded-xl border border-white/10 bg-white/[0.04] px-8 py-4 font-bold transition hover:bg-white/10"
          >
            <Gamepad2 size={20} />
            ¿Cómo se juega?
          </a>
        </div>

        {/* Visual sound bars */}
        <div className="mt-20 flex h-24 items-center justify-center gap-1.5 opacity-70">
          {Array.from({ length: 45 }).map((_, i) => (
            <div
              key={i}
              className="w-1.5 rounded-full bg-gradient-to-t from-violet-700 to-cyan-400"
              style={{
                height: `${15 + Math.abs(Math.sin(i * 0.65)) * 75}%`,
                opacity: 0.4 + Math.abs(Math.sin(i * 0.3)) * 0.6,
              }}
            />
          ))}
        </div>

        <div className="mt-4 flex items-center gap-2 text-xs font-medium tracking-[0.25em] text-gray-600">
          <Radio size={13} />
          TU MÚSICA · TUS REGLAS · TU CONCURSO
        </div>
      </section>

      {/* Modes */}
      <section
        id="modos"
        className="relative z-10 mx-auto max-w-7xl scroll-mt-10 px-6 py-24 lg:px-10"
      >
        <div className="mb-12 text-center">
          <p className="mb-3 text-xs font-bold tracking-[0.3em] text-violet-400">
            ELIGE TU EXPERIENCIA
          </p>
          <h2 className="text-3xl font-black sm:text-4xl">
            Una competencia. Muchas formas de jugar.
          </h2>
          <p className="mt-4 text-gray-500">
            Diversión para todos los gustos y generaciones.
          </p>
        </div>

        <div className="grid gap-6 md:grid-cols-3">
          {features.map((feature) => {
            const Icon = feature.icon;

            return (
              <article
                key={feature.title}
                className="group rounded-2xl border border-white/[0.08] bg-white/[0.025] p-8 transition duration-300 hover:-translate-y-2 hover:border-violet-400/30 hover:bg-white/[0.05]"
              >
                <div
                  className={`mb-7 flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-br ${feature.color} shadow-lg`}
                >
                  <Icon size={27} />
                </div>

                <h3 className="text-xl font-bold">{feature.title}</h3>

                <p className="mt-3 min-h-14 text-sm leading-7 text-gray-400">
                  {feature.description}
                </p>

                <div className="mt-6 flex items-center gap-2 text-sm font-semibold text-violet-400 transition group-hover:gap-3">
                  Próximamente
                  <ArrowRight size={16} />
                </div>
              </article>
            );
          })}
        </div>
      </section>

      {/* How to play */}
      <section
        id="como-jugar"
        className="relative z-10 mx-auto max-w-7xl scroll-mt-10 px-6 py-20 lg:px-10"
      >
        <div className="overflow-hidden rounded-3xl border border-violet-400/15 bg-gradient-to-br from-violet-950/60 via-[#111126] to-blue-950/40 p-8 sm:p-12">
          <div className="grid items-center gap-12 md:grid-cols-2">
            <div>
              <p className="mb-3 text-xs font-bold tracking-[0.3em] text-cyan-400">
                QUE COMIENCE EL JUEGO
              </p>

              <h2 className="text-3xl font-black leading-tight sm:text-4xl">
                La música es la protagonista.
                <span className="text-violet-400">
                  {" "}La competencia la pones tú.
                </span>
              </h2>

              <p className="mt-5 leading-8 text-gray-400">
                Crea una partida, selecciona tus canciones favoritas y
                desafía a los demás. El anfitrión controla cada ronda
                mientras el marcador se actualiza para todos.
              </p>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="rounded-2xl border border-white/10 bg-white/[0.05] p-6">
                <Users className="mb-4 text-violet-400" size={28} />
                <p className="text-3xl font-black">4</p>
                <p className="mt-1 text-xs text-gray-400">
                  Equipos máximos
                </p>
              </div>

              <div className="rounded-2xl border border-white/10 bg-white/[0.05] p-6">
                <Trophy className="mb-4 text-yellow-400" size={28} />
                <p className="text-3xl font-black">∞</p>
                <p className="mt-1 text-xs text-gray-400">
                  Posibilidades
                </p>
              </div>

              <div className="col-span-2 rounded-2xl border border-white/10 bg-white/[0.05] p-6">
                <Zap className="mb-3 text-cyan-400" size={25} />
                <p className="font-bold">Tu familia, tus canciones</p>
                <p className="mt-1 text-xs text-gray-400">
                  Personaliza los géneros y crea tus propias rondas.
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="relative z-10 border-t border-white/[0.06] px-6 py-8">
        <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-4 text-xs text-gray-600 sm:flex-row">
          <p className="font-bold tracking-widest">
            MUSICPLAY QUIZ © 2026
          </p>
          <p>Creado para compartir la música y la diversión.</p>
        </div>
      </footer>
    </main>
  );
}
