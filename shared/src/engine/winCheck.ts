import type { GameConfig } from '../config.js';
import type { CollectedTrio, GameState, PlayerState } from '../types.js';

export interface WinResult {
  winnerId: string | null;
  winnerTeam: number | null;
}

/** Compte les trios détenus par un joueur. */
export function trioCountFor(state: GameState, playerId: string): number {
  return state.trios.filter((t) => t.ownerId === playerId).length;
}

/** Compte les trios détenus par une équipe. */
export function trioCountForTeam(
  state: GameState,
  team: number,
  players: PlayerState[]
): number {
  const ids = new Set(players.filter((p) => p.team === team).map((p) => p.id));
  return state.trios.filter((t) => ids.has(t.ownerId)).length;
}

/**
 * Vérifie les conditions de victoire après qu'un trio vient d'être collecté.
 * Retourne le gagnant (joueur ou équipe), ou null/null si la partie continue.
 */
export function checkWin(
  state: GameState,
  config: GameConfig,
  lastTrio: CollectedTrio
): WinResult {
  // Victoire immédiate via le trio spécial.
  if (config.specialTrioEnabled && lastTrio.value === config.specialTrioValue) {
    return winnerFromTrio(state, lastTrio, config);
  }

  if (config.teamMode) {
    const owner = state.players.find((p) => p.id === lastTrio.ownerId);
    if (owner?.team != null) {
      const count = trioCountForTeam(state, owner.team, state.players);
      if (count >= config.triosToWin) {
        return { winnerId: null, winnerTeam: owner.team };
      }
    }
    return { winnerId: null, winnerTeam: null };
  }

  if (trioCountFor(state, lastTrio.ownerId) >= config.triosToWin) {
    return { winnerId: lastTrio.ownerId, winnerTeam: null };
  }
  return { winnerId: null, winnerTeam: null };
}

function winnerFromTrio(
  state: GameState,
  trio: CollectedTrio,
  config: GameConfig
): WinResult {
  if (config.teamMode) {
    const owner = state.players.find((p) => p.id === trio.ownerId);
    return { winnerId: null, winnerTeam: owner?.team ?? null };
  }
  return { winnerId: trio.ownerId, winnerTeam: null };
}
