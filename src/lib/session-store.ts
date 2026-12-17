import { GameState } from '@/types/game';

const initialState: GameState = {
  status: 'lobby',
  mode: 'teams',
  roundType: 'complete_lyrics',
  roundNumber: 1,
  totalRounds: 10,
  timerSeconds: 20,
  pointsPerCorrect: 100,
  participants: [
    { id: 'p1', name: 'Equipo 1', color: '#3B82F6', score: 0 },
    { id: 'p2', name: 'Equipo 2', color: '#EF4444', score: 0 },
  ],
  genres: [
    { id: 'g-pop', name: 'Pop' },
    { id: 'g-rock', name: 'Rock en Español' },
    { id: 'g-regional', name: 'Regional Mexicano' },
    { id: 'g-urbano', name: 'Urbano' },
  ],
  songs: [],
  currentSongIndex: 0,
  playback: { action: 'idle', nonce: 0 },
  isAnswerRevealed: false,
  selectedOption: null,
  lastAnswerCorrect: null,
};

type Listener = (state: GameState) => void;

const globalForSession = globalThis as unknown as {
  musicPlayState?: GameState;
  musicPlayListeners?: Set<Listener>;
};

if (!globalForSession.musicPlayState) {
  globalForSession.musicPlayState = initialState;
}
if (!globalForSession.musicPlayListeners) {
  globalForSession.musicPlayListeners = new Set<Listener>();
}

export function getGameState(): GameState {
  return globalForSession.musicPlayState!;
}

export function updateGameState(updater: (prev: GameState) => GameState): GameState {
  const next = updater(globalForSession.musicPlayState!);
  globalForSession.musicPlayState = next;

  globalForSession.musicPlayListeners!.forEach((listener) => {
    try {
      listener(next);
    } catch {
      globalForSession.musicPlayListeners!.delete(listener);
    }
  });

  return next;
}

export function subscribeGameState(listener: Listener): () => void {
  globalForSession.musicPlayListeners!.add(listener);
  return () => {
    globalForSession.musicPlayListeners!.delete(listener);
  };
}
