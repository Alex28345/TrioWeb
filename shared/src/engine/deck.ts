import type { GameConfig } from '../config.js';
import type { Card } from '../types.js';

/** Construit le paquet ordonné selon la config (valeurs 1..max, N exemplaires chacune). */
export function buildDeck(config: GameConfig): Card[] {
  const deck: Card[] = [];
  for (let value = 1; value <= config.maxCardValue; value++) {
    for (let copy = 0; copy < config.copiesPerValue; copy++) {
      deck.push({ id: `c${value}-${copy}`, value });
    }
  }
  return deck;
}

/**
 * Mélange un tableau (Fisher-Yates). `rng` injectable pour des tests déterministes.
 * Retourne une nouvelle copie, n'altère pas l'entrée.
 */
export function shuffle<T>(arr: T[], rng: () => number = Math.random): T[] {
  const out = arr.slice();
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}
