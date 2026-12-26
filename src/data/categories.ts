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
    description: 'Crucigramas, sopa de letras, palabras ocultas y cultura general.',
    color: '#f7c948',
  },
  {
    id: 'matematicas',
    name: 'Matemáticas',
    plural: 'Matemáticas',
    description: 'Cálculo, ecuaciones, porcentajes y números a toda velocidad.',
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
    description: 'Patrones, matrices, torres, luces y campo minado para pensar de otra forma.',
    color: '#b39dff',
  },
  {
    id: 'memoria',
    name: 'Memoria',
    plural: 'Memoria',
    description: 'Memoria visual, secuencias y colores para entrenar lo que recuerdas.',
    color: '#ff7f9f',
  },
  {
    id: 'destreza',
    name: 'Destreza',
    plural: 'Destreza',
    description: 'Reflejos, intrusos, topos, laberintos y cruces de rana a toda velocidad.',
    color: '#ffc24b',
  },
  {
    id: 'estrategia',
    name: 'Estrategia',
    plural: 'Estrategia',
    description: 'Match-3, bloques, ordenar frascos, tuberías, tableros y defensa en tiempo real.',
    color: '#7ef0c1',
  },
];

export const CATEGORY_MAP: Record<CategoryId, CategoryMeta> = Object.fromEntries(
  CATEGORIES.map((category) => [category.id, category]),
) as Record<CategoryId, CategoryMeta>;

export function getCategory(id: CategoryId): CategoryMeta {
  return CATEGORY_MAP[id];
}
