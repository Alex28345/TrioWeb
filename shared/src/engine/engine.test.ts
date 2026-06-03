import { describe, it, expect } from 'vitest';
import { DEFAULT_CONFIG, deckSize, validatePlayability, type GameConfig } from '../config.js';
import { buildDeck, shuffle } from './deck.js';
import { dealGame, sortHand, type SeatInput } from './setup.js';
import { applyReveal } from './reveal.js';
import type { Card, GameState } from '../types.js';

const seats = (n: number, teamMode = false): SeatInput[] =>
  Array.from({ length: n }, (_, i) => ({
    id: `p${i}`,
    name: `Player${i}`,
    team: teamMode ? i % 2 : null,
    isHost: i === 0,
    connected: true,
  }));

// RNG déterministe (LCG) pour des parties reproductibles.
function seededRng(seed: number): () => number {
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

describe('deck', () => {
  it('construit le bon nombre de cartes', () => {
    expect(buildDeck(DEFAULT_CONFIG)).toHaveLength(deckSize(DEFAULT_CONFIG));
    expect(deckSize(DEFAULT_CONFIG)).toBe(36);
  });

  it('a copiesPerValue exemplaires de chaque valeur', () => {
    const deck = buildDeck(DEFAULT_CONFIG);
    for (let v = 1; v <= DEFAULT_CONFIG.maxCardValue; v++) {
      expect(deck.filter((c) => c.value === v)).toHaveLength(DEFAULT_CONFIG.copiesPerValue);
    }
  });

  it('shuffle conserve les éléments sans muter la source', () => {
    const deck = buildDeck(DEFAULT_CONFIG);
    const shuffled = shuffle(deck, seededRng(42));
    expect(shuffled).toHaveLength(deck.length);
    expect(new Set(shuffled.map((c) => c.id))).toEqual(new Set(deck.map((c) => c.id)));
    expect(deck[0].id).toBe('c1-0'); // source intacte
  });
});

describe('setup', () => {
  it('distribue les mains et le centre (auto)', () => {
    const state = dealGame(DEFAULT_CONFIG, seats(3), seededRng(1));
    expect(state.players).toHaveLength(3);
    state.players.forEach((p) => expect(p.hand).toHaveLength(DEFAULT_CONFIG.cardsPerHand));
    expect(state.center).toHaveLength(36 - 3 * DEFAULT_CONFIG.cardsPerHand);
    expect(state.currentTurnPlayerId).toBe('p0');
  });

  it('trie les mains par ordre croissant', () => {
    const hand: Card[] = [
      { id: 'a', value: 5 },
      { id: 'b', value: 1 },
      { id: 'c', value: 3 },
    ];
    expect(sortHand(hand).map((c) => c.value)).toEqual([1, 3, 5]);
  });

  it('respecte cardsInCenter fixe', () => {
    const config: GameConfig = { ...DEFAULT_CONFIG, cardsInCenter: 5 };
    const state = dealGame(config, seats(3), seededRng(1));
    expect(state.center).toHaveLength(5);
  });
});

// Construit un état contrôlé manuellement pour tester reveal.
function makeState(over: Partial<GameState> = {}): GameState {
  const base: GameState = {
    phase: 'playing',
    config: { ...DEFAULT_CONFIG },
    players: [
      { id: 'p0', name: 'A', hand: [], team: null, connected: true, isHost: true },
      { id: 'p1', name: 'B', hand: [], team: null, connected: true, isHost: false },
      { id: 'p2', name: 'C', hand: [], team: null, connected: true, isHost: false },
    ],
    center: [],
    revealed: [],
    trios: [],
    currentTurnPlayerId: 'p0',
    winnerId: null,
    winnerTeam: null,
    lastEvent: null,
  };
  return { ...base, ...over };
}

describe('reveal', () => {
  it('révèle une carte du centre sans terminer le tour', () => {
    const state = makeState({ center: [{ id: 'x', value: 4 }] });
    const res = applyReveal(state, { kind: 'center', cardId: 'x' });
    expect(res.match).toBe(true);
    expect(res.turnEnded).toBe(false);
    expect(res.state.revealed).toHaveLength(1);
    expect(res.state.currentTurnPlayerId).toBe('p0');
  });

  it('termine le tour sur un mismatch et passe au joueur suivant', () => {
    const state = makeState({
      center: [
        { id: 'x', value: 4 },
        { id: 'y', value: 9 },
      ],
    });
    const r1 = applyReveal(state, { kind: 'center', cardId: 'x' });
    const r2 = applyReveal(r1.state, { kind: 'center', cardId: 'y' });
    expect(r2.match).toBe(false);
    expect(r2.turnEnded).toBe(true);
    expect(r2.state.revealed).toHaveLength(0);
    expect(r2.state.currentTurnPlayerId).toBe('p1');
  });

  it('collecte un trio et continue le tour', () => {
    const state = makeState({
      center: [
        { id: 'a', value: 4 },
        { id: 'b', value: 4 },
        { id: 'c', value: 4 },
      ],
    });
    let s = state;
    for (const id of ['a', 'b', 'c']) {
      const r = applyReveal(s, { kind: 'center', cardId: id });
      s = r.state;
    }
    expect(s.trios).toHaveLength(1);
    expect(s.trios[0].value).toBe(4);
    expect(s.trios[0].ownerId).toBe('p0');
    expect(s.center).toHaveLength(0);
    expect(s.currentTurnPlayerId).toBe('p0'); // tour continue
  });

  it('résout low/high depuis la main triée', () => {
    const state = makeState({
      players: [
        {
          id: 'p0',
          name: 'A',
          hand: [
            { id: 'l', value: 2 },
            { id: 'm', value: 6 },
            { id: 'h', value: 10 },
          ],
          team: null,
          connected: true,
          isHost: true,
        },
        { id: 'p1', name: 'B', hand: [], team: null, connected: true, isHost: false },
        { id: 'p2', name: 'C', hand: [], team: null, connected: true, isHost: false },
      ],
    });
    const low = applyReveal(state, { kind: 'hand', playerId: 'p0', end: 'low' });
    expect(low.revealedCard.value).toBe(2);
    const high = applyReveal(state, { kind: 'hand', playerId: 'p0', end: 'high' });
    expect(high.revealedCard.value).toBe(10);
  });

  it('victoire immédiate via le trio spécial', () => {
    const config: GameConfig = { ...DEFAULT_CONFIG, specialTrioValue: 7, triosToWin: 3 };
    const state = makeState({
      config,
      center: [
        { id: 'a', value: 7 },
        { id: 'b', value: 7 },
        { id: 'c', value: 7 },
      ],
    });
    let s = state;
    let over = false;
    for (const id of ['a', 'b', 'c']) {
      const r = applyReveal(s, { kind: 'center', cardId: id });
      s = r.state;
      over = r.gameOver;
    }
    expect(over).toBe(true);
    expect(s.phase).toBe('finished');
    expect(s.winnerId).toBe('p0');
  });

  it('victoire après triosToWin trios (sans trio spécial)', () => {
    const config: GameConfig = { ...DEFAULT_CONFIG, specialTrioEnabled: false, triosToWin: 2 };
    const state = makeState({
      config,
      center: [
        { id: 'a1', value: 4 },
        { id: 'a2', value: 4 },
        { id: 'a3', value: 4 },
        { id: 'b1', value: 9 },
        { id: 'b2', value: 9 },
        { id: 'b3', value: 9 },
      ],
    });
    let s = state;
    let over = false;
    for (const id of ['a1', 'a2', 'a3', 'b1', 'b2', 'b3']) {
      const r = applyReveal(s, { kind: 'center', cardId: id });
      s = r.state;
      over = r.gameOver;
    }
    expect(over).toBe(true);
    expect(s.winnerId).toBe('p0');
    expect(s.trios).toHaveLength(2);
  });

  it('mode équipes : cumule les trios des coéquipiers', () => {
    const config: GameConfig = {
      ...DEFAULT_CONFIG,
      teamMode: true,
      specialTrioEnabled: false,
      triosToWin: 2,
    };
    // p0 et p2 = équipe 0 ; p1 = équipe 1.
    const state = makeState({
      config,
      players: [
        { id: 'p0', name: 'A', hand: [], team: 0, connected: true, isHost: true },
        { id: 'p1', name: 'B', hand: [], team: 1, connected: true, isHost: false },
        { id: 'p2', name: 'C', hand: [], team: 0, connected: true, isHost: false },
      ],
      trios: [{ value: 3, cards: [], ownerId: 'p2' }], // déjà 1 trio pour l'équipe 0
      center: [
        { id: 'a', value: 4 },
        { id: 'b', value: 4 },
        { id: 'c', value: 4 },
      ],
    });
    let s = state;
    let over = false;
    for (const id of ['a', 'b', 'c']) {
      const r = applyReveal(s, { kind: 'center', cardId: id });
      s = r.state;
      over = r.gameOver;
    }
    expect(over).toBe(true);
    expect(s.winnerTeam).toBe(0);
  });
});

describe('config', () => {
  it('validatePlayability accepte une config standard', () => {
    expect(validatePlayability(DEFAULT_CONFIG, 4)).toEqual([]);
  });

  it('refuse trop peu de joueurs', () => {
    expect(validatePlayability(DEFAULT_CONFIG, 1).length).toBeGreaterThan(0);
  });

  it('refuse un paquet trop petit', () => {
    const config: GameConfig = { ...DEFAULT_CONFIG, cardsPerHand: 20 };
    expect(validatePlayability(config, 6).length).toBeGreaterThan(0);
  });
});
