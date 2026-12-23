import type { CategoryId } from '../types/game';

export interface CategoryMeta {
  id: CategoryId;
  name: string;
  plural: string;
  description: string;
  color: string;
}

export const CATEGORIES: CategoryMeta[] = [
  {
    id: 'especial',
    name: 'Supervivencia',
    plural: 'Supervivencia',
    description: 'Los 17 juegos en una sola racha: suma puntos hasta que falles.',
    color: '#ff9d4d',
  },
  {
    id: 'palabras',
    name: 'Palabras',
    plural: 'Palabras',
    description: 'Crucigramas, vocabulario rioplatense y cultura general.',
    color: '#f7c948',
  },
  {
    id: 'matematicas',
    name: 'Matemáticas',
    plural: 'Matemáticas',
    description: 'Cálculo, ecuaciones y números a toda velocidad.',
    color: '#5cd6ff',
  },
  {
    id: 'numeros',
    name: 'Números',
    plural: 'Números',
    description: 'Puzles, memoria y reflejos con cifras, dígitos y patrones.',
    color: '#ff8f6b',
  },
  {
    id: 'logica',
    name: 'Lógica',
    plural: 'Lógica',
    description: 'Patrones, deducción y acertijos para pensar de otra forma.',
    color: '#b39dff',
  },
  {
    id: 'memoria',
    name: 'Memoria',
    plural: 'Memoria',
    description: 'Entrena lo que recuerdas y lo que logras retener.',
    color: '#ff7f9f',
  },
  {
    id: 'destreza',
    name: 'Destreza',
    plural: 'Destreza',
    description: 'Reflejos, precisión y velocidad mental.',
    color: '#ffc24b',
  },
];

export const CATEGORY_MAP: Record<CategoryId, CategoryMeta> = Object.fromEntries(
  CATEGORIES.map((category) => [category.id, category]),
) as Record<CategoryId, CategoryMeta>;

export function getCategory(id: CategoryId): CategoryMeta {
  return CATEGORY_MAP[id];
}
