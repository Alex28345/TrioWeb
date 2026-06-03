import type { GameConfig } from './config.js';

/** Une carte du paquet. `id` unique, `value` = numéro inscrit. */
export interface Card {
  id: string;
  value: number;
}

/** Origine d'une carte révélée pendant un tour. */
export type RevealSource =
  | { kind: 'center'; cardId: string }
  | { kind: 'hand'; playerId: string; end: 'low' | 'high' };

/** Une carte actuellement révélée sur la table pendant le tour courant. */
export interface RevealedCard {
  card: Card;
  source: RevealSource;
}

/** Un trio collecté (3 cartes — ou `copiesPerValue` cartes — de même valeur). */
export interface CollectedTrio {
  value: number;
  cards: Card[];
  ownerId: string;
}

export type GamePhase = 'lobby' | 'playing' | 'finished';

/** Joueur tel que stocké côté serveur (état complet). */
export interface PlayerState {
  id: string;
  name: string;
  /** Main triée par valeur croissante. Cachée des autres joueurs. */
  hand: Card[];
  team: number | null;
  connected: boolean;
  isHost: boolean;
}

/** État complet d'une partie (vue serveur, fait autorité). */
export interface GameState {
  phase: GamePhase;
  config: GameConfig;
  players: PlayerState[];
  /** Cartes du centre, face cachée. */
  center: Card[];
  /** Cartes révélées pendant le tour en cours. */
  revealed: RevealedCard[];
  /** Trios collectés par tous les joueurs. */
  trios: CollectedTrio[];
  currentTurnPlayerId: string | null;
  winnerId: string | null;
  winnerTeam: number | null;
  /** Dernier message d'événement (ex: "trio gagné", "mismatch"). */
  lastEvent: string | null;
}

/**
 * Vue d'une carte côté client : soit révélée (on connaît la valeur),
 * soit cachée (on ne connaît que la position).
 */
export interface CardView {
  id: string;
  value: number | null;
  faceUp: boolean;
}

/** Vue d'un joueur du point de vue d'un client donné. */
export interface PlayerView {
  id: string;
  name: string;
  team: number | null;
  connected: boolean;
  isHost: boolean;
  /** Cartes en main : valeurs visibles seulement pour soi (ou si révélées). */
  hand: CardView[];
  trioCount: number;
}

/** État de jeu filtré envoyé à un client précis. */
export interface GameView {
  phase: GamePhase;
  config: GameConfig;
  you: string;
  players: PlayerView[];
  center: CardView[];
  revealed: RevealedCard[];
  trios: CollectedTrio[];
  currentTurnPlayerId: string | null;
  winnerId: string | null;
  winnerTeam: number | null;
  lastEvent: string | null;
}

/** Infos d'un salon (lobby). */
export interface RoomInfo {
  code: string;
  config: GameConfig;
  players: Array<{ id: string; name: string; team: number | null; connected: boolean; isHost: boolean }>;
  phase: GamePhase;
}

// ---------- Événements Socket.IO ----------

export interface ClientToServerEvents {
  createRoom: (
    payload: { name: string; token: string },
    cb: (res: Result<{ code: string; seatId: string }>) => void
  ) => void;
  joinRoom: (
    payload: { code: string; name: string; token: string },
    cb: (res: Result<{ code: string; seatId: string }>) => void
  ) => void;
  updateSettings: (
    payload: { patch: Partial<GameConfig> },
    cb: (res: Result<RoomInfo>) => void
  ) => void;
  setTeam: (payload: { team: number | null }, cb: (res: Result<RoomInfo>) => void) => void;
  startGame: (cb: (res: Result<null>) => void) => void;
  revealCard: (payload: RevealIntent, cb: (res: Result<null>) => void) => void;
  restart: (cb: (res: Result<null>) => void) => void;
  leave: () => void;
}

export interface ServerToClientEvents {
  roomUpdate: (info: RoomInfo) => void;
  gameState: (view: GameView) => void;
  cardRevealed: (payload: { card: Card; source: RevealSource; match: boolean }) => void;
  trioWon: (payload: { trio: CollectedTrio }) => void;
  turnChanged: (payload: { playerId: string }) => void;
  gameOver: (payload: { winnerId: string | null; winnerTeam: number | null }) => void;
  errorMsg: (payload: { message: string }) => void;
}

/** Intention de révélation envoyée par le client. */
export type RevealIntent =
  | { kind: 'center'; cardId: string }
  | { kind: 'hand'; playerId: string; end: 'low' | 'high' };

/** Résultat générique d'un callback Socket.IO. */
export type Result<T> = { ok: true; data: T } | { ok: false; error: string };
