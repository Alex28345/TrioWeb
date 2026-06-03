import type { GameConfig } from '../config.js';
import type { Card, GameState, PlayerState } from '../types.js';
import { buildDeck, shuffle } from './deck.js';

export interface SeatInput {
  id: string;
  name: string;
  team: number | null;
  isHost: boolean;
  connected: boolean;
}

/** Trie une main par valeur croissante (départage stable par id). */
export function sortHand(hand: Card[]): Card[] {
  return hand.slice().sort((a, b) => a.value - b.value || a.id.localeCompare(b.id));
}

/**
 * Distribue les cartes et construit l'état initial d'une partie.
 * `rng` injectable pour des parties déterministes en test.
 */
export function dealGame(
  config: GameConfig,
  seats: SeatInput[],
  rng: () => number = Math.random
): GameState {
  const deck = shuffle(buildDeck(config), rng);
  let cursor = 0;

  const players: PlayerState[] = seats.map((seat) => {
    const hand = deck.slice(cursor, cursor + config.cardsPerHand);
    cursor += config.cardsPerHand;
    return {
      id: seat.id,
      name: seat.name,
      hand: sortHand(hand),
      team: seat.team,
      connected: seat.connected,
      isHost: seat.isHost,
    };
  });

  const remaining = deck.slice(cursor);
  const center =
    config.cardsInCenter === 'auto' ? remaining : remaining.slice(0, config.cardsInCenter);

  return {
    phase: 'playing',
    config,
    players,
    center,
    revealed: [],
    trios: [],
    currentTurnPlayerId: players[0]?.id ?? null,
    winnerId: null,
    winnerTeam: null,
    lastEvent: null,
  };
}
