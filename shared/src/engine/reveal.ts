import type { Card, CollectedTrio, GameState, RevealIntent } from '../types.js';
import { checkWin } from './winCheck.js';

export interface RevealResult {
  state: GameState;
  revealedCard: Card;
  /** true si la carte correspond aux cartes déjà révélées (le tour continue). */
  match: boolean;
  trioCompleted: CollectedTrio | null;
  turnEnded: boolean;
  gameOver: boolean;
}

/** Erreur d'application d'une intention (intention invalide). */
export class RevealError extends Error {}

/** Cartes d'une main encore disponibles (non déjà révélées ce tour). */
function availableHand(state: GameState, playerId: string): Card[] {
  const revealedIds = new Set(state.revealed.map((r) => r.card.id));
  const player = state.players.find((p) => p.id === playerId);
  if (!player) throw new RevealError('Joueur introuvable.');
  return player.hand.filter((c) => !revealedIds.has(c.id));
}

/** Résout la carte ciblée par une intention (sans muter l'état). */
function resolveCard(state: GameState, intent: RevealIntent): Card {
  if (intent.kind === 'center') {
    const revealedIds = new Set(state.revealed.map((r) => r.card.id));
    const card = state.center.find((c) => c.id === intent.cardId && !revealedIds.has(c.id));
    if (!card) throw new RevealError('Carte du centre indisponible.');
    return card;
  }
  const avail = availableHand(state, intent.playerId);
  if (avail.length === 0) throw new RevealError("Ce joueur n'a plus de carte révélable.");
  // La main est triée croissante : low = première, high = dernière disponible.
  return intent.end === 'low' ? avail[0] : avail[avail.length - 1];
}

/** Index du prochain joueur (saute les déconnectés si possible). */
function nextTurn(state: GameState): string | null {
  const ids = state.players.map((p) => p.id);
  if (ids.length === 0) return null;
  const cur = state.currentTurnPlayerId ? ids.indexOf(state.currentTurnPlayerId) : -1;
  for (let step = 1; step <= ids.length; step++) {
    const idx = (cur + step) % ids.length;
    if (state.players[idx].connected) return ids[idx];
  }
  return ids[(cur + 1) % ids.length];
}

/** Retire un ensemble de cartes des mains et du centre. */
function removeCards(state: GameState, cards: Card[]): void {
  const ids = new Set(cards.map((c) => c.id));
  state.center = state.center.filter((c) => !ids.has(c.id));
  for (const p of state.players) {
    p.hand = p.hand.filter((c) => !ids.has(c.id));
  }
}

/**
 * Applique une intention de révélation. Fonction pure : retourne un nouvel état,
 * ne mute pas l'entrée. À appeler après avoir vérifié que c'est bien le tour du joueur.
 */
export function applyReveal(prev: GameState, intent: RevealIntent): RevealResult {
  if (prev.phase !== 'playing') throw new RevealError("La partie n'est pas en cours.");

  // Copie profonde légère de l'état mutable.
  const state: GameState = {
    ...prev,
    players: prev.players.map((p) => ({ ...p, hand: p.hand.slice() })),
    center: prev.center.slice(),
    revealed: prev.revealed.slice(),
    trios: prev.trios.slice(),
  };

  const card = resolveCard(state, intent);
  const source =
    intent.kind === 'center'
      ? ({ kind: 'center', cardId: card.id } as const)
      : ({ kind: 'hand', playerId: intent.playerId, end: intent.end } as const);

  const expectedValue = state.revealed[0]?.card.value ?? card.value;
  const match = card.value === expectedValue;

  if (!match) {
    // Mismatch : toutes les cartes révélées retournent face cachée, le tour passe.
    state.revealed = [];
    state.lastEvent = `Mauvaise carte (${card.value}) — au joueur suivant.`;
    state.currentTurnPlayerId = nextTurn(state);
    return {
      state,
      revealedCard: card,
      match: false,
      trioCompleted: null,
      turnEnded: true,
      gameOver: false,
    };
  }

  state.revealed.push({ card, source });

  // Trio complété ?
  if (state.revealed.length >= state.config.copiesPerValue) {
    const cards = state.revealed.map((r) => r.card);
    const ownerId = state.currentTurnPlayerId!;
    const trio: CollectedTrio = { value: card.value, cards, ownerId };
    removeCards(state, cards);
    state.trios.push(trio);
    state.revealed = [];
    state.lastEvent = `Trio de ${card.value} collecté !`;

    const win = checkWin(state, state.config, trio);
    if (win.winnerId != null || win.winnerTeam != null) {
      state.phase = 'finished';
      state.winnerId = win.winnerId;
      state.winnerTeam = win.winnerTeam;
      return {
        state,
        revealedCard: card,
        match: true,
        trioCompleted: trio,
        turnEnded: false,
        gameOver: true,
      };
    }
    // Le joueur continue son tour après un trio.
    return {
      state,
      revealedCard: card,
      match: true,
      trioCompleted: trio,
      turnEnded: false,
      gameOver: false,
    };
  }

  state.lastEvent = `Carte ${card.value} révélée.`;
  return {
    state,
    revealedCard: card,
    match: true,
    trioCompleted: null,
    turnEnded: false,
    gameOver: false,
  };
}
