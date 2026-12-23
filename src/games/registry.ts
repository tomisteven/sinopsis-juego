import type { AnyGameDefinition, CategoryId, LevelDefinition } from '../types/game';
import { CATEGORIES } from '../data/categories';

/**
 * Auto-descubrimiento de minijuegos.
 * Cualquier carpeta `src/games/<slug>/index.tsx` que exporte `default` como
 * GameDefinition aparece automáticamente en el catálogo, rankings y reto diario.
 * No hay que editar este archivo para añadir un juego nuevo.
 */
const modules = import.meta.glob<{ default: AnyGameDefinition }>('./*/index.tsx', {
  eager: true,
});

const CATEGORY_ORDER: CategoryId[] = CATEGORIES.map((category) => category.id);

export const GAMES: AnyGameDefinition[] = Object.values(modules)
  .map((module) => module.default)
  .filter((game): game is AnyGameDefinition => Boolean(game && game.id && game.Component))
  .sort((a, b) => {
    const categoryDiff = CATEGORY_ORDER.indexOf(a.category) - CATEGORY_ORDER.indexOf(b.category);
    if (categoryDiff !== 0) return categoryDiff;
    return a.title.localeCompare(b.title, 'es');
  });

export function getGameById(id: string | undefined): AnyGameDefinition | undefined {
  if (!id) return undefined;
  return GAMES.find((game) => game.id === id);
}

export function getLevel(
  game: AnyGameDefinition,
  levelId: number,
): LevelDefinition<unknown> | undefined {
  return game.levels.find((level) => level.id === levelId);
}

export function getAllLevelCount(): number {
  return GAMES.reduce((sum, game) => sum + game.levels.length, 0);
}
