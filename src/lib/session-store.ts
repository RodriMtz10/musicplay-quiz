import { Redis } from "@upstash/redis";
import { GameState } from "@/types/game";

const SESSION_KEY = "musicplay:session";

const initialState: GameState = {
  status: "lobby",
  mode: "teams",
  roundType: "complete_lyrics",
  roundNumber: 1,
  totalRounds: 10,
  timerSeconds: 20,
  pointsPerCorrect: 100,
  participants: [
    { id: "p1", name: "Equipo 1", color: "#3B82F6", score: 0 },
    { id: "p2", name: "Equipo 2", color: "#EF4444", score: 0 },
  ],
  genres: [
    { id: "g-pop", name: "Pop" },
    { id: "g-rock", name: "Rock en Español" },
    { id: "g-regional", name: "Regional Mexicano" },
    { id: "g-urbano", name: "Urbano" },
  ],
  songs: [],
  currentSongIndex: 0,
  playback: { action: "idle", nonce: 0 },
  isAnswerRevealed: false,
  selectedOption: null,
  lastAnswerCorrect: null,
};

type Listener = (state: GameState) => void;

const globalForSession = globalThis as unknown as {
  musicPlayState?: GameState;
  musicPlayListeners?: Set<Listener>;
  musicPlayRedis?: Redis | null;
};

if (!globalForSession.musicPlayState) {
  globalForSession.musicPlayState = initialState;
}
if (!globalForSession.musicPlayListeners) {
  globalForSession.musicPlayListeners = new Set<Listener>();
}

function getRedisClient(): Redis | null {
  if (globalForSession.musicPlayRedis !== undefined) {
    return globalForSession.musicPlayRedis;
  }

  const url =
    process.env.UPSTASH_REDIS_REST_URL || process.env.KV_REST_API_URL;
  const token =
    process.env.UPSTASH_REDIS_REST_TOKEN || process.env.KV_REST_API_TOKEN;

  if (!url || !token) {
    globalForSession.musicPlayRedis = null;
    return null;
  }

  globalForSession.musicPlayRedis = new Redis({ url, token });
  return globalForSession.musicPlayRedis;
}

function notifyListeners(state: GameState) {
  globalForSession.musicPlayListeners!.forEach((listener) => {
    try {
      listener(state);
    } catch {
      globalForSession.musicPlayListeners!.delete(listener);
    }
  });
}

export function getGameState(): GameState {
  return globalForSession.musicPlayState!;
}

export async function getGameStateAsync(): Promise<GameState> {
  const redis = getRedisClient();
  if (!redis) {
    return globalForSession.musicPlayState!;
  }

  try {
    const saved = await redis.get<GameState>(SESSION_KEY);
    if (saved) {
      globalForSession.musicPlayState = saved;
      return saved;
    }
  } catch {
    // Fallback a memoria si Redis falla temporalmente
  }

  return globalForSession.musicPlayState!;
}

export function updateGameState(
  updater: (prev: GameState) => GameState
): GameState {
  const next = updater(globalForSession.musicPlayState!);
  globalForSession.musicPlayState = next;
  notifyListeners(next);

  const redis = getRedisClient();
  if (redis) {
    void redis.set(SESSION_KEY, next).catch(() => {});
  }

  return next;
}

export async function updateGameStateAsync(
  updater: (prev: GameState) => GameState
): Promise<GameState> {
  const current = await getGameStateAsync();
  const next = updater(current);
  globalForSession.musicPlayState = next;
  notifyListeners(next);

  const redis = getRedisClient();
  if (redis) {
    try {
      await redis.set(SESSION_KEY, next);
    } catch {
      // Mantiene el estado en memoria si Redis no responde
    }
  }

  return next;
}

export function subscribeGameState(listener: Listener): () => void {
  globalForSession.musicPlayListeners!.add(listener);
  return () => {
    globalForSession.musicPlayListeners!.delete(listener);
  };
}
