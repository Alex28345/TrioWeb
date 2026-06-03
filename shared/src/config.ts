import { z } from 'zod';

/**
 * Schéma de la configuration de jeu. Sert à valider à la fois le fichier
 * `config/default.game.json` et les surcharges envoyées depuis l'interface.
 */
export const gameConfigSchema = z
  .object({
    minPlayers: z.number().int().min(2),
    maxPlayers: z.number().int().min(2),
    maxCardValue: z.number().int().min(2),
    copiesPerValue: z.number().int().min(2),
    cardsPerHand: z.number().int().min(1),
    cardsInCenter: z.union([z.literal('auto'), z.number().int().min(0)]),
    triosToWin: z.number().int().min(1),
    specialTrioEnabled: z.boolean(),
    specialTrioValue: z.number().int().min(1),
    teamMode: z.boolean(),
    turnTimerSeconds: z.number().int().min(0),
  })
  .refine((c) => c.maxPlayers >= c.minPlayers, {
    message: 'maxPlayers doit être >= minPlayers',
    path: ['maxPlayers'],
  })
  .refine((c) => c.specialTrioValue <= c.maxCardValue, {
    message: 'specialTrioValue doit être <= maxCardValue',
    path: ['specialTrioValue'],
  });

export type GameConfig = z.infer<typeof gameConfigSchema>;

export const DEFAULT_CONFIG: GameConfig = {
  minPlayers: 3,
  maxPlayers: 6,
  maxCardValue: 12,
  copiesPerValue: 3,
  cardsPerHand: 7,
  cardsInCenter: 'auto',
  triosToWin: 3,
  specialTrioEnabled: true,
  specialTrioValue: 7,
  teamMode: false,
  turnTimerSeconds: 0,
};

/** Nombre total de cartes dans le paquet pour une config donnée. */
export function deckSize(config: GameConfig): number {
  return config.maxCardValue * config.copiesPerValue;
}

/**
 * Vérifie qu'une config est jouable pour un nombre de joueurs donné.
 * Retourne la liste des erreurs (vide si tout est ok).
 */
export function validatePlayability(config: GameConfig, playerCount: number): string[] {
  const errors: string[] = [];
  if (playerCount < config.minPlayers) {
    errors.push(`Il faut au moins ${config.minPlayers} joueurs (actuellement ${playerCount}).`);
  }
  if (playerCount > config.maxPlayers) {
    errors.push(`Maximum ${config.maxPlayers} joueurs (actuellement ${playerCount}).`);
  }
  const total = deckSize(config);
  const handsNeeded = playerCount * config.cardsPerHand;
  const center = config.cardsInCenter === 'auto' ? total - handsNeeded : config.cardsInCenter;
  if (handsNeeded + center > total) {
    errors.push(
      `Pas assez de cartes : ${handsNeeded} en mains + ${center} au centre > ${total} cartes disponibles.`
    );
  }
  if (center < 0) {
    errors.push('Le nombre de cartes au centre est négatif.');
  }
  if (config.triosToWin > config.maxCardValue) {
    errors.push(`triosToWin (${config.triosToWin}) dépasse le nombre de valeurs disponibles.`);
  }
  return errors;
}
