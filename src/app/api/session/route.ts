import { NextResponse } from 'next/server';
import { getGameState, updateGameState } from '@/lib/session-store';
import { GameState } from '@/types/game';

export async function GET() {
  return NextResponse.json(getGameState());
}

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as {
      type:
        | 'SET_STATE'
        | 'ADD_SCORE'
        | 'PLAYBACK'
        | 'NEXT_SONG'
        | 'REVEAL_ANSWER'
        | 'SELECT_OPTION'
        | 'SET_STATUS';
      payload?: unknown;
    };

    const next = updateGameState((prev) => {
      switch (body.type) {
        case 'SET_STATE':
          return {
            ...prev,
            ...(body.payload as Partial<GameState>),
            selectedOption: null,
            lastAnswerCorrect: null,
          };

        case 'ADD_SCORE': {
          const { participantId, delta } = (body.payload ?? {}) as {
            participantId?: string;
            delta?: number;
          };
          if (!participantId || typeof delta !== 'number') return prev;
          return {
            ...prev,
            participants: prev.participants.map((p) =>
              p.id === participantId ? { ...p, score: Math.max(0, p.score + delta) } : p
            ),
          };
        }

        case 'PLAYBACK': {
          const action = ((body.payload ?? {}) as { action?: GameState['playback']['action'] }).action ?? 'idle';
          return {
            ...prev,
            playback: { action, nonce: Date.now() },
          };
        }

        case 'SELECT_OPTION': {
          const { option, participantId } = (body.payload ?? {}) as {
            option?: string;
            participantId?: string;
          };
          const currentSong = prev.songs[prev.currentSongIndex];
          if (!currentSong || !option) return prev;

          const isCorrect = option === currentSong.title;
          const updatedParticipants =
            isCorrect && participantId
              ? prev.participants.map((p) =>
                  p.id === participantId ? { ...p, score: p.score + prev.pointsPerCorrect } : p
                )
              : prev.participants;

          return {
            ...prev,
            participants: updatedParticipants,
            selectedOption: option,
            lastAnswerCorrect: isCorrect,
            isAnswerRevealed: true,
            status: 'revealed',
            playback: { action: 'restart', nonce: Date.now() },
          };
        }

        case 'REVEAL_ANSWER':
          return {
            ...prev,
            isAnswerRevealed: true,
            status: 'revealed',
            playback: { action: 'restart', nonce: Date.now() },
          };

        case 'NEXT_SONG': {
          const nextIndex = prev.currentSongIndex + 1;
          if (nextIndex >= prev.songs.length) {
            return {
              ...prev,
              status: 'results',
              isAnswerRevealed: false,
              selectedOption: null,
              lastAnswerCorrect: null,
              playback: { action: 'pause', nonce: Date.now() },
            };
          }
          return {
            ...prev,
            currentSongIndex: nextIndex,
            roundNumber: prev.roundNumber + 1,
            isAnswerRevealed: false,
            selectedOption: null,
            lastAnswerCorrect: null,
            status: 'playing',
            playback: { action: 'pause', nonce: Date.now() },
          };
        }

        case 'SET_STATUS': {
          const status = ((body.payload ?? {}) as { status?: GameState['status'] }).status;
          if (!status) return prev;
          return { ...prev, status };
        }

        default:
          return prev;
      }
    });

    return NextResponse.json(next);
  } catch (error) {
    console.error('Error en POST /api/session:', error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Error interno en /api/session' },
      { status: 500 }
    );
  }
}
