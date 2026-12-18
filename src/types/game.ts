export type GameMode = "teams" | "individual";
export type RoundType = "complete_lyrics" | "write_title";
export type GameStatus = "lobby" | "playing" | "revealed" | "results";
export type PlaybackAction = "idle" | "play" | "pause" | "restart";

export interface Participant {
  id: string;
  name: string;
  color: string;
  score: number;
}

export interface Genre {
  id: string;
  name: string;
}

export interface LyricLine {
  time: number;
  text: string;
}

export interface Song {
  id: string;
  youtubeId: string;
  spotifyUri?: string;
  albumImage?: string;
  previewUrl?: string;
  title: string;
  artist: string;
  genreId: string;
  startSeconds: number;
  clipDuration: number;
  lyrics: string;
  syncedLines?: LyricLine[];
  options: [string, string, string];
}

export interface PlaybackCommand {
  action: PlaybackAction;
  nonce: number;
}

export interface GameState {
  mode: GameMode;
  roundType: RoundType;
  timerSeconds: number;
  pointsPerCorrect: number;
  participants: Participant[];
  genres: Genre[];
  songs: Song[];
  totalRounds: number;
  roundNumber: number;
  currentSongIndex: number;
  activeParticipantIndex?: number;
  selectedOption?: string | null;
  lastAnswerCorrect?: boolean | null;
  isAnswerRevealed: boolean;
  status: GameStatus;
  playback: PlaybackCommand;
}
