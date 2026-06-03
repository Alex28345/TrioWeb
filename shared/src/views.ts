import type { CardView, GameState, GameView, PlayerView } from './types.js';

/**
 * Construit la vue filtrée de l'état pour un joueur donné (`viewerId`).
 * Règle anti-triche : on ne révèle jamais la valeur des cartes cachées des autres.
 * Le viewer voit ses propres cartes ; tout le monde voit les cartes actuellement révélées.
 */
export function buildGameView(state: GameState, viewerId: string): GameView {
  const revealedIds = new Set(state.revealed.map((r) => r.card.id));

  const players: PlayerView[] = state.players.map((p) => {
    const hand: CardView[] = p.hand.map((c) => {
      const faceUp = revealedIds.has(c.id);
      const visibleValue = p.id === viewerId || faceUp;
      return { id: c.id, value: visibleValue ? c.value : null, faceUp };
    });
    return {
      id: p.id,
      name: p.name,
      team: p.team,
      connected: p.connected,
      isHost: p.isHost,
      hand,
      trioCount: state.trios.filter((t) => t.ownerId === p.id).length,
    };
  });

  const center: CardView[] = state.center.map((c) => {
    const faceUp = revealedIds.has(c.id);
    return { id: c.id, value: faceUp ? c.value : null, faceUp };
  });

  return {
    phase: state.phase,
    config: state.config,
    you: viewerId,
    players,
    center,
    revealed: state.revealed,
    trios: state.trios,
    currentTurnPlayerId: state.currentTurnPlayerId,
    winnerId: state.winnerId,
    winnerTeam: state.winnerTeam,
    lastEvent: state.lastEvent,
  };
}
