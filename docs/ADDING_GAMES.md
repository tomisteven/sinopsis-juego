# Añadir nuevos juegos y niveles

Sinapsis está diseñado para crecer sin tocar el resto de la aplicación. El catálogo, los rankings,
el reto del día, las estadísticas y la navegación se generan automáticamente a partir de los
minijuegos que encuentre en `src/games/`.

## La idea en 30 segundos

```
src/games/
  calculo-relampago/
    index.tsx      ← definición del juego + componente React
    levels.ts      ← las 300 partidas: 30 niveles × 10 subniveles (con levelHelpers)
    logic.ts       ← lógica pura (generadores, puntuación, validaciones)
    logic.test.ts  ← tests unitarios de la lógica
  suma-exacta/
  ...
```

- `src/games/registry.ts` usa `import.meta.glob('./*/index.tsx')`: **cualquier carpeta nueva con un
  `export default` que sea un `GameDefinition` aparece automáticamente**.
- Los niveles son **datos**: un array `LEVELS` en `levels.ts`, exportado dentro de la definición del
  juego. Todos los juegos del catálogo tienen **30 niveles** y cada nivel se divide en **10 partidas**
  (subniveles): **300 partidas por juego** (11.700 en el catálogo). Los niveles se agrupan en 5
  dificultades (Fácil, Medio, Difícil, Experto y Maestro, 6 niveles = 60 partidas cada una) y
  `src/games/levelHelpers.ts` ofrece los ayudantes para generarlos con dificultad progresiva
  (`LEVEL_COUNT`, `BASE_LEVEL_COUNT`, `SUBLEVELS_PER_LEVEL`, `baseLevelOf`, `sublevelOf`, `levelLabel`,
  `makeLevel`, `progressForLevel`, `tierForLevel`, `lerpInt`, `tieredTargets`, `targetsForMax`).
- Los rankings, estrellas, XP, rivales CPU, historial y reto diario se calculan solos a partir de
  `levels` y de los resultados que notifica el juego. La **pantalla completa** también es automática:
  `GamePage` la añade a cualquier juego sin código extra.

## Crear un juego nuevo en un comando

```bash
npm run new:game -- mi-juego "Mi Juegazo" logica
# npm run new:game -- <slug> "<Título>" [matematicas|logica|memoria|destreza|estrategia]
```

El script crea `src/games/mi-juego/` con:

- `logic.ts`: generador de preguntas de ejemplo (`El doble de N`) y tipos.
- `levels.ts`: 300 partidas (30 niveles × 10) con dificultad y umbrales crecientes usando `levelHelpers`.
- `index.tsx`: definición completa, componente jugable usando el motor compartido
  `useSpeedQuiz`, textos de ayuda y consejo.
- `logic.test.ts`: test unitario del generador y de los niveles.

El juego recién creado compila, tiene 300 partidas y se puede jugar inmediatamente. Después solo
tienes que sustituir la mecánica de ejemplo por la tuya, ajustar los niveles y escribir tests para
tu lógica.

## Añadir o modificar niveles

Los niveles viven en `src/games/<slug>/levels.ts`. La forma recomendada es generar las 300 partidas
(30 niveles × 10 subniveles) con los ayudantes de `src/games/levelHelpers.ts`:

```ts
import type { LevelDefinition } from '../../types/game';
import {
  LEVEL_COUNT,
  lerpInt,
  makeLevel,
  progressForLevel,
  tieredTargets,
} from '../levelHelpers';
import type { MiConfig } from './logic';

const NAMES = ['Primer paso', 'Calentando', 'Buen ritmo', 'Números grandes', 'Contrarreloj', 'Mente maestra'];

function buildLevels(): LevelDefinition<MiConfig>[] {
  return Array.from({ length: LEVEL_COUNT }, (_, index) => {
    const id = index + 1;                            // 1..300: nivel 1 = ids 1..10, nivel 2 = 11..20...
    const t = progressForLevel(id);                  // 0 en la partida 1 → 1 en la partida 300
    const config: MiConfig = {
      rounds: lerpInt(5, 16, t),                     // sube de a poco entre partidas
      timeLimitMs: lerpInt(30, 80, t) * 1000,        // más tiempo para partidas más largas
      maxValue: lerpInt(10, 80, t),
    };
    const summary = `${config.rounds} preguntas con números hasta ${config.maxValue}.`;
    return makeLevel(id, NAMES, config, summary, tieredTargets(id, [360, 520, 700]));
  });
}

export const LEVELS = buildLevels();
```

Cada nivel base (1..30) tiene 10 partidas con ids consecutivos: el nivel 1 son los ids 1–10, el nivel
2 los ids 11–20, y así hasta el 300. `baseLevelOf(id)` devuelve el nivel (1..30), `sublevelOf(id)`
la partida dentro del nivel (1..10) y `levelLabel(id)` la etiqueta compacta (`"1.3"`, `"30.10"`).
`makeLevel` asigna `difficulty` por nivel base: niveles 1–6 Fácil, 7–12 Medio, 13–18 Difícil, 19–24
Experto y 25–30 Maestro (60 partidas por dificultad). Todas las partidas de un mismo nivel comparten
nombre base + número romano de la dificultad (`Primer paso I`, …, `Mente maestra V`) y se distinguen
por su id y su etiqueta `nivel.partida`. `progressForLevel(id)` recorre 0..1 a lo largo de las 300
partidas para que la dificultad suba de a poco; `tieredTargets(id, [1★, 2★, 3★])` sube los umbrales
por tramo de dificultad y `targetsForMax(maxScore)` los calcula a partir de la puntuación máxima
teórica de la mecánica. Si prefieres datos escritos a mano, `LEVELS` puede ser un array literal con
300 objetos `LevelDefinition`:

```ts
const LEVELS: LevelDefinition<MiConfig>[] = [
  {
    id: 1,                       // consecutivo: 1, 2, 3... hasta 300
    name: 'Primer paso I',
    difficulty: 'Fácil',         // Fácil | Medio | Difícil | Experto | Maestro
    summary: 'Una frase que explique el reto del nivel.',
    config: { rounds: 5, timeLimitMs: 30_000, maxValue: 10 },
    targets: [180, 260, 330],    // umbrales [1★, 2★, 3★], estrictamente crecientes
  },
  // ... 300 partidas en total
];
```

Al añadir o ajustar una partida:

- Aparece en el selector de niveles (agrupado por “Nivel N”), en la pantalla de inicio de la partida,
  en el historial del ranking y en el desglose «Récord por partida».
- Genera automáticamente **5 rivales CPU** con marcas derivadas de `targets[2]`.
- Participa en el ranking «Todos» del juego, en el ranking global y en el reto del día.
- No hay que cambiar nada en el registro, en las rutas ni en los selectores.

Reglas que conviene respetar:

1. `id` empieza en 1 y no tiene huecos.
2. `LEVELS` tiene exactamente 300 partidas: 30 niveles × 10 subniveles (el test de registro lo
   comprueba).
3. `targets` tiene exactamente 3 valores crecientes y positivos. El tercero es la referencia para
   generar los rivales CPU; se recomienda que ronde los 1000 puntos (los juegos existentes usan
   entre 450 y 1000 según el nivel).
4. `difficulty` usa uno de los valores admitidos para que reciba su color.
5. `summary` es obligatorio y se muestra antes de jugar.
6. Añade tests en `logic.test.ts` que cubran la lógica del nivel si cambia de configuración.

> El test `src/games/registry.test.ts` valida automáticamente que los ids sean consecutivos, que
> cada juego tenga exactamente 300 partidas (30 niveles × 10) y que los umbrales sean crecientes. No
> hay que actualizar ningún contador al añadir juegos o niveles: el catálogo, los rankings y el reto
> diario se calculan a partir de `GAMES`.

## El contrato de un juego

```ts
import type { GameDefinition, GameProps } from '../../types/game';
import { LEVELS } from './levels';

export interface MiConfig {
  rounds: number;
  timeLimitMs: number;
}

const miJuego: GameDefinition<MiConfig> = {
  id: 'mi-juego',                 // kebab-case, único, usado en la URL y los récords
  title: 'Mi Juego',
  tagline: 'Una frase corta para la cabecera.',
  description: 'Dos o tres líneas para la tarjeta del catálogo.',
  category: 'logica',             // especial | palabras | matematicas | numeros | logica | memoria | destreza | estrategia
  icon: Puzzle,                   // cualquier icono de lucide-react
  accent: '#b39dff',              // color de acento en hex
  howTo: ['Paso 1', 'Paso 2', 'Paso 3'],
  controls: ['Toca la respuesta', 'Teclas 1–4 o A–D'],
  tip: 'Consejo opcional para el briefing.',
  levels: LEVELS,
  Component: MiComponente,
};

export default miJuego;
```

El componente recibe:

```ts
function MiComponente({ level, api }: GameProps<MiConfig>) {
  // level.config → la configuración del nivel seleccionado
  // level.targets → umbrales de estrellas
  // api.finish(resultado) → termina la partida
}
```

### `api.finish(resultado)`

Cuando la partida acaba (por tiempo, por rondas, por fallo o por victoria), el juego llama **una
sola vez** a `api.finish`:

```ts
api.finish({
  score: 782,              // entero ≥ 0; los juegos existentes rondan 0–1000
  accuracy: 90,            // 0–100; se muestra en rankings
  correct: 9,              // aciertos (estadísticas globales)
  total: 10,               // oportunidades (aciertos + fallos)
  durationMs: 34_500,      // duración real de la partida
  details: [               // métricas extra que se muestran en la pantalla de resultados
    { label: 'Aciertos', value: '9/10' },
    { label: 'Tiempo', value: '34.5 s' },
  ],
});
```

El motor (`src/store/logic.ts`) se encarga de todo lo demás:

- Calcula las estrellas con `starsForScore(score, level.targets)`.
- Calcula la XP: `puntuación ÷ 10 + 15 × estrellas`.
- Actualiza la mejor marca del nivel, las estrellas acumuladas y las estadísticas.
- Guarda la partida en el ranking (top 20 por nivel; se muestran 10).
- Devuelve el resumen a la página de juego, que muestra resultados, puesto y récord.

### Buenas prácticas para el componente

- **Una sola llamada a `finish`**: usa una ref/flag (`finishedRef`) para evitar llamadas dobles si
  coinciden dos condiciones de fin (por ejemplo, tiempo agotado y última ronda).
- **Limpia temporizadores e intervalos** en el `return` de los `useEffect` y antes de terminar.
- **No cambies el estado después de `finish`**: la página desmonta el componente al recibir el
  resultado.
- **La prop `api` es estable** durante toda la partida (la página la memoriza). Puedes usarla en
  dependencias de efectos sin miedo a reiniciar temporizadores.
- Para juegos de preguntas contrarreloj, reutiliza `useSpeedQuiz` y los componentes
  `QuizHud`, `QuizOptions`, `QuizFeedback` de `src/components/quiz/QuizUI.tsx`. Ya resuelven
  ronda actual, bonus de velocidad, feedback, bloqueo de opciones, teclado 1–4 / A–D y limpieza de
  temporizadores.
- Para juegos con tablero propio (memoria, reflejo, tablero deslizante…), mantén la lógica pura en
  `logic.ts` y los efectos temporales en el componente con `useRef` para los valores que cambian
  rápido.
- Respeta `prefers-reduced-motion` (las animaciones decorativas ya se desactivan globalmente) y
  añade `aria-label` a botones e iconos.
- Diseña para móvil: los estilos compartidos ya adaptan el HUD y las rejillas; comprueba tu juego a
  390 px de ancho.

## Puntuación, estrellas y rivales CPU

- Cada nivel tiene tres umbrales `[1★, 2★, 3★]`. Una puntuación menor que el primer umbral completa
  el nivel sin estrellas; las estrellas ya ganadas nunca bajan.
- Los rankings mezclan las partidas locales del jugador con **5 marcas CPU por partida**.
- Las marcas CPU son deterministas (`hash(gameId:nivelId:nombre)`) y se calculan como
  `targets[2] × (0.63 + 0.38 × habilidad + jitter)`, con tope en 1000 puntos. Por eso el umbral de
  3★ debe ser representativo de una gran partida: si es demasiado bajo, los rivales quedarán
  fáciles; si es demasiado alto, quedarán fuera de alcance.
- Empates: más puntuación → más precisión → menos tiempo → partida del jugador local primero.

## Tests y comprobaciones

```bash
npm test          # Vitest: lógica de los juegos, Maratón, Crucigrama y Duelo, store, rankings, reto diario y registro
npm run lint      # TypeScript estricto (tsc --noEmit)
npm run build     # tsc + build de producción
```

Al añadir un juego:

1. Escribe tests de tu lógica pura en `logic.test.ts` (respuesta correcta entre las opciones,
   rangos, sistemas resolubles, tableros resolubles, puntuaciones máximas, etc.).
2. Ejecuta `npm test` y `npm run build`.
3. Prueba a mano: empezar, terminar (ganando y perdiendo si aplica), reintentar, siguiente nivel,
   cambio de nivel, ranking por nivel y ranking «Todos», pantalla completa y versión móvil.

## Cambiar la puntuación de un juego existente

Cada juego tiene su función de puntuación pura en `logic.ts` (por ejemplo `scoreMemoria`,
`scoreTabla`, `scoreCaza`, `scoreCodigoSolve`, `scoreDeslizante`, `scoreReflejo`). Si la cambias:

1. Actualiza los `targets` de los niveles afectados para que sigan siendo alcanzables y
   competitivos frente a los rivales CPU.
2. Actualiza sus tests unitarios.
3. Comprueba que el máximo real de la mecánica ronda los 1000 puntos (los bots topan en 1000).

## Publicar una versión nueva (PWA)

- `npm run build` genera `dist/` con rutas relativas (`base: './'`), así que se puede servir desde
  cualquier subcarpeta o CDN estático.
- La app usa `HashRouter` (`/#/juego/...`), por lo que no necesita reglas de rewrite en el servidor.
- Si cambias el service worker o los recursos base, actualiza la constante `VERSION` en
  `public/sw.js` (actualmente `sinapsis-v1.12.0`; súbela, por ejemplo, a `sinapsis-v1.13.0`) para
  invalidar la caché antigua.
- Los iconos PWA viven en `public/icons/` y `public/apple-touch-icon.png`; el manifiesto está en
  `public/manifest.webmanifest`.

## Ideas para seguir creciendo

- Añadir categorías nuevas: amplía `CategoryId` en `src/types/game.ts` y `CATEGORIES` en
  `src/data/categories.ts`; el filtro del catálogo y los estilos se adaptan solos.
- Rankings online: los selectores (`src/store/selectors.ts`) aíslan la lectura de rankings; se
  podría sustituir la fuente local + CPU por una API sin tocar los juegos.
- Logros o misiones diarias: el store ya guarda partidas, precisión, tiempo, estrellas y XP por
  juego y nivel.
