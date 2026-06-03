import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { DEFAULT_CONFIG, gameConfigSchema, type GameConfig } from '@trioweb/shared';

/**
 * Charge la configuration par défaut depuis le fichier JSON (chemin via CONFIG_PATH,
 * sinon ../config/default.game.json). En cas d'erreur, retombe sur DEFAULT_CONFIG.
 */
export function loadDefaultConfig(): GameConfig {
  const path =
    process.env.CONFIG_PATH ?? resolve(process.cwd(), '../config/default.game.json');
  try {
    const raw = JSON.parse(readFileSync(path, 'utf-8'));
    const parsed = gameConfigSchema.parse(raw);
    console.log(`[config] chargée depuis ${path}`);
    return parsed;
  } catch (err) {
    console.warn(
      `[config] impossible de charger ${path} (${(err as Error).message}). Utilisation des défauts.`
    );
    return { ...DEFAULT_CONFIG };
  }
}

/** Fusionne une surcharge partielle avec une config de base, puis valide. */
export function mergeConfig(base: GameConfig, patch: Partial<GameConfig>): GameConfig {
  return gameConfigSchema.parse({ ...base, ...patch });
}
