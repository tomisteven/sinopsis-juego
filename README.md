# Sinapsis — Arcade Mental

Una arcade mental completa en español: **39 juegos (17 minijuegos clásicos, 10 de ingenio, 10 de estrategia y entretenimiento, Maratón Sinapsis y Crucigrama Criollo), 11.700 partidas (30 niveles × 10 partidas por juego), Duelo 2 jugadores en vivo con 10 juegos y rankings de mejores partidas**
repartidos entre matemáticas, números, lógica, memoria, destreza, palabras y supervivencia.
Pensada para partidas cada vez más largas, para jugar sin conexión y para crecer añadiendo juegos y
niveles sin fricción.

![Stack](https://img.shields.io/badge/React_19-TypeScript-0b7285) ![Build](https://img.shields.io/badge/Vite_7-listo-646cff) ![Tests](https://img.shields.io/badge/Vitest-255_tests-2e7d32) ![PWA](https://img.shields.io/badge/PWA-offline-cdf564)

## Lo que incluye

- **39 juegos con 30 niveles y 10 partidas por nivel (300 partidas por juego, 11.700 en total)**:
  17 minijuegos clásicos, 10 de ingenio (**Sopa de Letras**, **Palabra Oculta**, **Porcentaje
  Exacto**, **Cazador de Primos**, **Matriz Oculta**, **Torre de Hanoi**, **El Intruso**, **Topo
  Loco**, **Laberinto** y **Memoria Cromática**), 10 de estrategia y entretenimiento (**Dulce
  Explosión**, **Bloques Blast**, **Frascos Ordenados**, **Tuberías**, **Luces Locas**, **Campo
  Minado**, **Conecta 4**, **Reversi Real**, **Cruce de la Rana** y **Defensa del Portal**), el
  **Maratón Sinapsis** y el **Crucigrama Criollo**. La dificultad sube de a poco partida a
  partida: 5 dificultades (Fácil, Medio, Difícil, Experto y Maestro), 6 niveles (60 partidas) por
  dificultad, y partidas cada vez más largas. La barra lateral agrupa las partidas por nivel
  (“Nivel 1 · 10 partidas”) con etiquetas `1.1` a `30.10`.
- **Nuevos juegos casuales y de estrategia**:
  - **Dulce Explosión**: match-3 de caramelos con intercambios, cascadas y metas de puntos en
    tableros de 5×5 a 8×8.
  - **Bloques Blast**: encajá manos de tres piezas en el tablero, completá filas y columnas y
    llegá a la meta de líneas antes de quedarte sin espacio.
  - **Frascos Ordenados**: acomodá frutas por color pasando la ficha de arriba de un frasco a otro
    con lugar, con movimientos limitados, deshacer y par de referencia.
  - **Tuberías**: girá cañerías para conectar la entrada de agua con la salida en grillas de 4×4 a
    8×8, con piezas de adorno y puntuación por eficiencia de giros.
  - **Luces Locas**: apagá todas las luces de una grilla de 3×3 a 5×5 con patrones de cambio en
    cruz o en diagonal, toques limitados y par de jugadas.
  - **Campo Minado**: buscaminas clásico de 5×5 a 10×10 con primera casilla segura, banderas,
    cronómetro y puntuación por velocidad.
  - **Conecta 4**: estrategia de fichas contra la CPU en tableros de 5×5 a 7×7, con una IA que
    bloquea amenazas y profundiza su búsqueda según el nivel.
  - **Reversi Real**: el clásico Othello/Reversi contra la CPU en tableros de 4×4 a 8×8, con
    volteo de fichas, pases automáticos y evaluación posicional.
  - **Cruce de la Rana**: arcade de tráfico en movimiento: esquivá autos y camiones en carriles
    lentos y rápidos y llegá a los nenúfares antes de que se acabe el tiempo.
  - **Defensa del Portal**: estrategia en tiempo real con tres mapas, torres Arquero, Cañón e
    Hielo, oleadas de monstruos con jefes, oro, vidas y mejora de dificultad.
- **Pantalla completa en todos los juegos**: botón en la pantalla previa, en la barra de la partida
  y en los resultados. Usa la Fullscreen API cuando está disponible y, como respaldo (iOS/iPadOS o
  navegadores que la bloquean), una capa fija a pantalla completa; se sale con el botón, con Escape
  o saliendo de la partida.
- **Maratón Sinapsis («hasta que te confundas»)**: encadena retos de los 17 juegos sin repetir hasta
  agotar la bolsa. Cada acierto suma puntos según dificultad y velocidad; el primer fallo termina la
  partida. 30 niveles con 10 partidas cada uno (300 partidas) con preguntas, sumas, tablas, cazas,
  reflejos, puzles deslizantes y revelaciones en una sola racha, con ranking, estrellas y XP propios.
- **Crucigrama Criollo**: 30 crucigramas temáticos de cultura general y español rioplatense (comidas,
  fauna, paisajes, historia argentina, música, literatura universal, ciencia y tecnología), cada uno
  con 10 variantes de pistas (300 partidas en total). Las palabras se cruzan en el tablero, algunas
  letras ya vienen reveladas y las demás se completan con teclado físico o en pantalla (con Ñ),
  pistas, comprobación y **modo pantalla completa**.
- **Duelo Sinapsis (2 jugadores en vivo)**: partida simultánea entre dos dispositivos (iPad, celular
  o computadora). Uno crea una sala con un código de 4 letras y el otro se une con el código o el
  enlace. El anfitrión elige entre **10 juegos** (Mixto, Mente rápida, Preguntados, Sopa de letras,
  Crucigrama, Piedra, Papel o Tijera, Reflejo Verde, Simón Duelo, Palabras Revueltas y Tabla Veloz)
  y **4 dificultades** (Fácil, Normal, Difícil y Maestro), con 1 a 14 rondas según la combinación.
  En **Sopa de letras** se elige además el **tiempo de resolución**: *Por palabra* (cada palabra es
  una ronda con su propio reloj) o *Tiempo completo* (una sola ronda con reloj total para encontrar
  todas las palabras de una sopa gigante de 12×12 a 18×18, con 8 a 14 palabras y diagonales); cada
  palabra encontrada vale 100 pts y hay hasta 50 pts de bonus por completar el tablero.
  **Preguntados** da **20 segundos por pregunta**. Los 5 juegos nuevos son interactivos y rápidos:
  **Piedra, Papel o Tijera** (ambos eligen a ciegas y se revela el duelo), **Reflejo Verde** (esperar
  el verde y reaccionar antes que el rival), **Simón Duelo** (repetir secuencias de luces),
  **Palabras Revueltas** (ordenar letras con una pista) y **Tabla Veloz** (tocar números en orden).
  Cada acierto suma 100 puntos + hasta 50 de bonus por rapidez; hay revancha, desconexión avisada y
  empates resueltos por aciertos.
- **8 categorías**: Supervivencia, Palabras, Matemáticas, Números, Lógica, Memoria, Destreza y
  Estrategia.
- **Ranking propio en cada juego**: top 10 por nivel, top 10 del conjunto del juego y salón de la
  fama global entre todos los juegos.
- **Rivales CPU deterministas**: 5 marcas de referencia por nivel para que siempre haya un objetivo
  que cazar, además de tus propias marcas locales.
- **Estrellas y XP**: cada nivel tiene umbrales de 1★, 2★ y 3★; la XP sube tu nivel de jugador y
  desbloquea títulos (de *Curioso* a *Mente Maestra*).
- **Reto del día**: un juego y un nivel deterministas que cambian cada día.
- **Perfil editable**: nombre, avatar, barra de XP y opción de reiniciar el progreso.
- **Persistencia local**: todo se guarda en `localStorage`; sin cuentas, sin servidor y sin anuncios.
- **PWA offline**: instalable y funcional sin conexión tras la primera carga.
- **Identidad arcade animada**: paleta neón (violeta, rosa, cian, lima y ámbar), fondo con
  auroras y grilla en movimiento, botones con volumen 3D y brillo, tarjetas de juego con
  inclinación y destello al pasar el cursor, tipografía redondeada y microanimaciones en toda la
  web; todo se desactiva con `prefers-reduced-motion`.
- **Diseño responsive y accesible**: móvil, tablet y escritorio; navegación por teclado, foco
  visible, etiquetas ARIA, `prefers-reduced-motion` y contraste cuidado.
- **Extensible por diseño**: nuevos juegos se detectan automáticamente y nuevos niveles son solo
  datos. Incluye un generador de juegos y documentación.

## Los 39 juegos

Todos tienen **30 niveles** con **10 partidas cada uno** (300 partidas por juego).

| Juego | Categoría | Mecánica | Partidas |
| --- | --- | --- | --- |
| **Maratón Sinapsis** | Supervivencia | Los 17 juegos en una racha: acierta para sumar puntos, sube de dificultad cada 4 retos y pierde con el primer fallo. | 300 |
| **Crucigrama Criollo** | Palabras | 30 crucigramas de cultura general y español rioplatense: palabras que se cruzan, letras reveladas, casillas para completar, pistas y pantalla completa. | 300 |
| **Sopa de Letras** | Palabras | Encuentra las palabras escondidas en la grilla (de 6×6 a 12×12) arrastrando o tocando inicio y fin; diagonales, ambos sentidos y palabras al revés. | 300 |
| **Palabra Oculta** | Palabras | Lee la pista y descubre la palabra letra por letra antes de quedarte sin corazones; de 1 a 5 palabras por nivel y teclado físico o en pantalla. | 300 |
| **Cálculo Relámpago** | Matemáticas | Operatoria (+ − × ÷ y dos pasos) contrarreloj con opción múltiple y bonus de velocidad. | 300 |
| **Suma Exacta** | Matemáticas | Encuentra en el tablero las fichas cuya suma da exactamente el objetivo. | 300 |
| **Ecuación X** | Matemáticas | Despeja la incógnita en ecuaciones lineales, con paréntesis y soluciones negativas. | 300 |
| **Porcentaje Exacto** | Matemáticas | Calcula porcentajes, descuentos, aumentos y porcentajes inversos a toda velocidad con opción múltiple. | 300 |
| **Cazador de Primos** | Matemáticas | Toca todos los números que cumplan la regla (primos, múltiplos, cuadrados perfectos o paridad) en tableros de 9 a 25 casillas. | 300 |
| **Patrón Perdido** | Lógica | Deduce el número que falta en secuencias aritméticas, geométricas, Fibonacci, cuadráticas y entrelazadas. | 300 |
| **Código Secreto** | Lógica | Abre la caja fuerte con pistas de dígitos exactos y desubicados, sin repetir cifras. | 300 |
| **Balanza Oculta** | Lógica | Resuelve sistemas de ecuaciones con símbolos y deduce el valor del símbolo señalado. | 300 |
| **Matriz Oculta** | Lógica | Observa la matriz, deduce el patrón que siguen filas y columnas y elige el número que falta. | 300 |
| **Torre de Hanoi** | Lógica | Mueve la torre de discos entre tres postes sin apoyar un disco grande sobre uno chico; de 3 a 7 discos con movimientos y tiempo limitados. | 300 |
| **2048 Fusión** | Números | Desliza y fusiona fichas iguales para duplicarlas; del 3×3 con meta 16 al 5×5 con meta 4096. | 300 |
| **Sudoku Estelar** | Números | Sudokus con solución única, del mini 4×4 al 9×9 más exigente, con pistas, conflictos y cronómetro. | 300 |
| **Nonograma Numérico** | Números | Pistas numéricas por fila y columna para descubrir dibujos ocultos únicos, de 5×5 a 10×10. | 300 |
| **Cámara de Dígitos** | Números | Memoriza números cada vez más largos y escríbelos en orden directo, inverso o creciente. | 300 |
| **Duelo de Cifras** | Números | Compara enteros, decimales, negativos y cifras gigantes para encontrar el mayor o el menor a toda velocidad. | 300 |
| **Memoria Gemela** | Memoria | Encuentra todas las parejas de cartas con límite de movimientos y tiempo. | 300 |
| **Simón Numérico** | Memoria | Observa y repite secuencias crecientes de paneles iluminados; un fallo termina la partida. | 300 |
| **Memoria Cromática** | Memoria | Memoriza la paleta de colores y descubre qué casilla cambió de tono; grillas de 2×2 a 4×4 con cambios cada vez más sutiles. | 300 |
| **Tabla Veloz** | Destreza | El clásico Schulte: toca los números en orden ascendente o descendente lo más rápido posible. | 300 |
| **Caza Números** | Destreza | Caza la tarjeta que cumple el objetivo (exacto, mayor, menor, múltiplo, único par/impar) antes de que se escape. | 300 |
| **Reflejo Verde** | Destreza | Mide tu tiempo de reacción: espera el verde, evita los cebos ámbar y pulsa cuanto antes. | 300 |
| **El Intruso** | Destreza | Encuentra el símbolo diferente en grillas de 2×2 a 6×6 con formas, números y letras cada vez más parecidos. | 300 |
| **Topo Loco** | Destreza | Atrapa topos 🐹 que asoman por nueve agujeros y esquiva las bombas 💣 antes de que se acabe el tiempo. | 300 |
| **Laberinto** | Destreza | Guía el punto hasta la estrella en laberintos de 5×5 a 13×13 con flechas, WASD, botones o deslizando el dedo. | 300 |
| **Puzzle Deslizante** | Lógica | Resuelve el 8-puzzle y el 15-puzzle con movimientos limitados; todos los tableros tienen solución garantizada. | 300 |
| **Dulce Explosión** | Estrategia | Match-3 de caramelos: intercambiá vecinos, armá tres en línea, encadená cascadas y llegá a la meta de puntos antes de quedarte sin movimientos. | 300 |
| **Bloques Blast** | Estrategia | Encajá piezas de formas variadas en un tablero de 6×6 a 8×8, completá filas y columnas y sumá puntos con líneas simultáneas. | 300 |
| **Frascos Ordenados** | Estrategia | Pasá la ficha de arriba de un frasco a otro con lugar hasta dejar cada frasco lleno de un solo color, con movimientos y par limitados. | 300 |
| **Tuberías** | Estrategia | Girá piezas de cañería en grillas de 4×4 a 8×8 para conectar la entrada de agua con la salida usando la menor cantidad de giros posible. | 300 |
| **Luces Locas** | Lógica | Apagá todas las luces de una grilla de 3×3 a 5×5 tocando casillas que cambian también a sus vecinas, con patrones en cruz o diagonal. | 300 |
| **Campo Minado** | Lógica | Buscaminas de 5×5 a 10×10: abrí casillas seguras, leé los números, marcá minas con banderas y despejá el campo antes de explotar. | 300 |
| **Conecta 4** | Estrategia | Soltá fichas por turnos contra la CPU en tableros de 5×5 a 7×7 y armá cuatro en línea antes que ella; la IA mejora con cada nivel. | 300 |
| **Reversi Real** | Estrategia | Othello/Reversi contra la CPU en tableros de 4×4 a 8×8: encerrá fichas rivales para voltearlas y terminá con la mayoría. | 300 |
| **Cruce de la Rana** | Destreza | Cruzá carriles de tráfico con autos y camiones en movimiento y llegá a los nenúfares antes de que se agote el tiempo. | 300 |
| **Defensa del Portal** | Estrategia | Construí torres Arquero, Cañón e Hielo alrededor del camino, administrá el oro y frená oleadas de monstruos con jefes antes de que lleguen al portal. | 300 |

## Duelo Sinapsis: cómo jugar de a 2

La sección **Duelo** (`/#/duelo`, también en la navegación) es un modo multijugador en tiempo real
para dos personas, cada una con su propio dispositivo:

1. **Anfitrión:** escribe su nombre, elige el **juego** y la **dificultad**, y toca **Crear sala**.
   La app le da un código de 4 letras y un enlace para compartir (`/#/duelo?codigo=XXXX`).
2. **Rival:** abre la misma URL de la app, escribe el código o abre el enlace, pone su nombre y toca
   **Unirse**. Ve el juego y la dificultad elegidos por el anfitrión; si este los cambia en la sala
   de espera, se actualizan al instante. Cuando está conectado, el anfitrión toca **Empezar duelo**.
3. **Partida:** rondas simultáneas en las que ambos ven lo mismo, responden en su pantalla y la
   corrección se revela cuando los dos respondieron o se agotó el tiempo.
4. **Puntaje:** 100 puntos por acierto + hasta 50 de bonus de velocidad (en Piedra, Papel o Tijera
   solo suma quien gana la ronda; los empates no dan puntos). Gana quien suma más puntos; si
   empatan, quien acertó más rondas. Al final el invitado puede pedir revancha y el anfitrión
   iniciarla con rondas nuevas del mismo juego y dificultad.

### Juegos del duelo

| Juego | Qué se juega | Cómo se responde |
| --- | --- | --- |
| **Mixto** | Retos de opción múltiple de los 12 juegos compatibles + preguntas de cultura general (2 argentinas, 1 del mundo y 1 de ciencia). | Opciones o teclas 1–4. |
| **Mente rápida** | Solo retos de opción múltiple de los juegos de Sinapsis (cálculo, lógica, memoria, atención, sudoku, nonograma, 2048…), sin repetir juego. | Opciones o teclas 1–4. |
| **Preguntados** | Solo preguntas de cultura general del banco de 48 (Argentina, Mundo y Ciencia y cultura); 20 segundos por pregunta. | Opciones o teclas 1–4. |
| **Sopa de letras** | Sopas gigantes de 12×12 a 18×18 con 8 a 14 palabras y diagonales. Dos modalidades: **Por palabra** (cada palabra es una ronda con su propio tiempo) o **Tiempo completo** (una sola ronda con reloj total para encontrar todas las palabras; 100 pts por palabra y hasta 50 de bonus si se completa el tablero). | Arrastrar de la primera a la última letra, o tocar la primera y después la última. |
| **Crucigrama** | Pistas de palabras de los 30 crucigramas de Sinapsis; cada ronda trae letras reveladas como ayuda según la dificultad. | Escribir las letras que faltan; se envía sola al completar la palabra correcta o con **Responder** / Enter. |
| **Piedra, Papel o Tijera** | Cada jugador elige a ciegas Piedra ✊, Papel ✋ o Tijera ✌️; se revela cuando ambos eligen (o se acaba el tiempo). Gana quien vence la jugada; si uno no elige, gana el otro; si empatan, nadie suma. | Botones o teclas 1–3 / A–C. |
| **Reflejo Verde** | El panel permanece ámbar y en un momento aleatorio se pone verde. Hay que tocarlo cuanto antes: si tocás antes de tiempo perdés la ronda. El bonus de rapidez depende de los milisegundos de reacción. | Tocar el panel o pulsar Espacio / Enter. |
| **Simón Duelo** | Se ilumina una secuencia de 4 a 6 luces en 4 o 6 paneles; hay que memorizarla y repetirla en orden. Un toque equivocado termina la ronda. | Tocar los paneles o teclas 1–4 / 1–6. |
| **Palabras Revueltas** | Letras desordenadas y una pista: hay que formar la palabra correcta. Se envía sola al completarla; si el orden no es correcto, se puede borrar y seguir probando. | Tocar las letras, escribir con el teclado físico, Retroceso y Borrar. |
| **Tabla Veloz** | Una tabla con los números del 1 al N desordenados; hay que tocarlos en orden ascendente o descendente antes que el rival. | Tocar los números en orden. |

### Dificultades de los modos clásicos

| Dificultad | Mixto | Mente rápida | Preguntados | Sopa (por palabra) | Sopa (tiempo completo) | Crucigrama |
| --- | --- | --- | --- | --- | --- | --- |
| **Fácil** | 8 rondas (4 retos + 4 trivia), más tiempo | 8 retos, niveles 0–2 | 8 preguntas, 3 opciones, 20 s | 12×12, 8 palabras, 30 s cada una, diagonal ↘ | 12×12, 8 palabras, 150 s en total, diagonal ↘ | 6 pistas de 4–6 letras, 12 s, 2 letras reveladas |
| **Normal** | 10 rondas (6 retos + 4 trivia) | 10 retos, niveles 0–3 | 10 preguntas, 4 opciones, 20 s | 14×14, 10 palabras, 26 s, diagonales ↘ y ↗ | 14×14, 10 palabras, 165 s, diagonales ↘ y ↗ | 8 pistas de 5–8 letras, 10 s, 1.ª letra revelada |
| **Difícil** | 10 rondas (6 retos + 4 trivia), retos avanzados | 12 retos, niveles 1–4 | 10 preguntas, 4 opciones, 20 s | 16×16, 12 palabras, 22 s, también al revés | 16×16, 12 palabras, 180 s, también al revés | 8 pistas de 6–10 letras, 8 s, 1 letra interior revelada |
| **Maestro** | 12 rondas (8 retos + 4 trivia), reloj exigente | 12 retos, niveles 2–4, menos tiempo | 12 preguntas, 4 opciones, 20 s | 18×18, 14 palabras, 19 s, también al revés | 18×18, 14 palabras, 195 s, también al revés | 10 pistas de 8–12 letras, 7 s, sin letras reveladas |

### Dificultades de los 5 juegos nuevos

| Dificultad | Piedra, Papel o Tijera | Reflejo Verde | Simón Duelo | Palabras Revueltas | Tabla Veloz |
| --- | --- | --- | --- | --- | --- |
| **Fácil** | 5 rondas, 12 s por jugada | 5 rondas, espera de 1,8 a 3,8 s, reacción máxima 2,6 s | 5 secuencias de 4 luces en 4 paneles | 5 palabras de 4 a 6 letras, 14 s | 5 tableros de 3×3, del 1 al 9, 12 s |
| **Normal** | 7 rondas, 10 s por jugada | 6 rondas, espera de 1,5 a 3,2 s, reacción máxima 2,3 s | 6 secuencias de 5 luces en 4 paneles | 6 palabras de 5 a 8 letras, 13 s | 6 tableros de 4×4, del 1 al 16, 18 s |
| **Difícil** | 9 rondas, 8 s por jugada | 7 rondas, espera de 1,2 a 2,7 s, reacción máxima 2 s | 7 secuencias de 5 luces en 6 paneles | 8 palabras de 6 a 10 letras, 12 s | 7 tableros de 4×4, del 16 al 1, 16 s |
| **Maestro** | 11 rondas, 6 s por jugada | 8 rondas, espera de 0,9 a 2,2 s, reacción máxima 1,7 s | 8 secuencias de 6 luces en 6 paneles | 10 palabras de 7 a 12 letras, 11 s | 8 tableros de 5×5, del 25 al 1, 24 s |

**Conexión:** la sala se encuentra mediante el broker público de PeerJS (`peerjs`, que solo se carga
al entrar al Duelo) y el intercambio de jugadas viaja directo entre los dos dispositivos por WebRTC
(P2P). Hace falta conexión a internet para el encuentro inicial —también si están en la misma Wi-Fi—
y funciona igual en la misma red o a distancia. Por eso conviene usar la URL HTTPS publicada (por
ejemplo la de Netlify) en ambos dispositivos; los juegos individuales siguen funcionando offline.

## Stack

- **React 19 + TypeScript 5.9** en modo estricto.
- **Vite 7** con rutas relativas (`base: './'`) y **HashRouter** para funcionar en cualquier hosting
  estático o subcarpeta.
- **CSS moderno a medida** (sin framework de UI): tokens, glassmorphism oscuro, acentos por juego,
  animaciones respetuosas con movimiento reducido.
- **Vitest** para la lógica pura, el store, los rankings y la validación automática del registro.
- **Service Worker y manifiesto propios** (sin dependencias de PWA externas) y fuentes locales
  Outfit + JetBrains Mono.
- **PeerJS bajo demanda** para el multijugador P2P del Duelo (no entra en el bundle principal).

## Empezar

Requisitos: Node.js 20.19+ (probado con Node 22) y npm.

**En Windows, la forma más rápida:** haz doble clic en `iniciar.bat`. Instala las dependencias si
hacen falta, arranca el servidor y abre el juego en tu navegador.

Manual:

```bash
npm install
npm run dev        # http://localhost:5173
```

Otros comandos:

```bash
npm test           # 255 tests unitarios (44 archivos)
npm run lint       # comprobación de tipos (tsc --noEmit)
npm run build      # types + build de producción en dist/
npm run preview    # sirve dist/ en http://localhost:4173
npm run new:game -- mi-juego "Mi Juego" logica   # genera un minijuego nuevo
```

> El proyecto incluye un `.npmrc` con `legacy-peer-deps=true` para evitar un fallo conocido de
> resolución de peers de npm 11 con Vitest 4. `npm ci` también funciona.

## Estructura del proyecto

```
.
├─ public/
│  ├─ icons/                  iconos PWA (192, 512 y maskable)
│  ├─ manifest.webmanifest    manifiesto instalable
│  ├─ sw.js                   service worker (caché offline versionada)
│  └─ favicon.svg
├─ scripts/
│  └─ scaffold-game.mjs       generador de minijuegos (npm run new:game)
├─ docs/
│  └─ ADDING_GAMES.md         guía completa para añadir juegos y niveles
├─ src/
│  ├─ components/             cabecera, tarjetas, rankings, modal de perfil, QuizUI...
│  ├─ data/
│  │  ├─ categories.ts        metadatos y colores de las 8 categorías
│  │  └─ bots.ts              generación determinista de rivales CPU
│  ├─ games/
│  │  ├─ registry.ts          auto-descubrimiento vía import.meta.glob
│  │  ├─ levelHelpers.ts      30 niveles × 10 partidas (300), dificultad por tramos, nombres y umbrales
│  │  ├─ <slug>/              un directorio por juego: index.tsx + levels.ts + logic.ts + tests
│  │  └─ duelo-sinapsis/      lógica, barajas, sopa, crucigrama, selector, protocolo y PeerJS del Duelo
│  ├─ hooks/
│  │  └─ useSpeedQuiz.ts      motor de preguntas contrarreloj reutilizable
│  ├─ lib/
│  │  ├─ audio.ts             efectos de sonido sintetizados con Web Audio
│  │  ├─ daily.ts             reto del día determinista
│  │  ├─ format.ts            formato de tiempo, cifras y fechas
│  │  ├─ random.ts            RNG con semilla, barajado y distractores
│  │  └─ scoring.ts           estrellas, XP, niveles y títulos
│  ├─ pages/                  Home, GamePage, Rankings, Guide, DuelPage
│  ├─ store/
│  │  ├─ logic.ts             reducer puro: applyRun, pruneRuns, estado inicial
│  │  ├─ selectors.ts         rankings combinados, estadísticas, puestos
│  │  ├─ store.ts             store externo + useSyncExternalStore + persistencia
│  │  └─ types.ts
│  ├─ styles/                 base.css, layout.css, game.css, numbers.css, maraton.css, crucigrama.css, duelo.css, extra-games.css, casual.css, touch.css, arcade.css (tema visual animado)
│  ├─ types/game.ts           contrato GameDefinition, LevelDefinition, GameApi
│  ├─ App.tsx
│  └─ main.tsx
├─ index.html
├─ iniciar.bat                lanzador para Windows (doble clic)
├─ netlify.toml               build, publish y cabeceras para Netlify
├─ vite.config.ts
└─ vitest.config.ts
```

## Arquitectura en breve

### Motor de juego y ranking

`GamePage` es el shell común de todos los minijuegos:

1. Muestra el briefing del nivel (resumen, controles, consejo y umbrales de estrellas) y el ranking
   del juego en la barra lateral.
2. Monta el componente del juego con `level` y una prop `api` **estable**.
3. Cuando el juego llama a `api.finish(result)`, el store puro `applyRun` calcula estrellas, XP,
   récord personal, estadísticas y poda las partidas (top 20 por nivel).
4. La pantalla de resultados muestra puntuación, estrellas animadas, métricas, XP, puesto en el
   ranking, récord y acciones para reintentar, pasar al siguiente nivel o ver el ranking.

Los rankings se calculan al vuelo con `getLeaderboard` / `getGlobalLeaderboard`, mezclando las
partidas locales con las marcas CPU del nivel. Los empates se resuelven por precisión, tiempo y, por
último, prioridad para la partida local.

### Añadir juegos y niveles

- **Nivel o partida nueva:** añade un objeto al array `LEVELS` de `levels.ts` del juego (o amplía su
  generador con `levelHelpers.ts`, que produce las 300 partidas: 30 niveles × 10 subniveles). No hay
  que tocar nada más: aparece en el selector agrupado por nivel, los rankings, el desglose por
  partida, el reto diario y los rivales CPU.
- **Juego nuevo:** ejecuta `npm run new:game -- <slug> "<Título>" <categoría>` o crea
  `src/games/<slug>/index.tsx` exportando por defecto un `GameDefinition`. El registro lo descubre
  automáticamente con `import.meta.glob`. Todos los juegos del catálogo tienen 300 partidas (30
  niveles × 10) y la pantalla completa la aporta `GamePage` sin código extra.

Consulta [docs/ADDING_GAMES.md](docs/ADDING_GAMES.md) para el contrato completo, el sistema de
puntuación, cómo funcionan los rivales CPU y la checklist de pruebas.

### Persistencia y privacidad

- Clave de almacenamiento: `sinapsis:v1:state`.
- Se guardan: perfil (nombre, avatar, XP), progreso por juego/nivel, mejores partidas, preferencias
  de sonido y estadísticas agregadas.
- `parseStoredState` sanea los datos leídos para tolerar versiones antiguas o almacenamiento corrupto.
- Los juegos individuales no hacen llamadas de red en tiempo de ejecución: funcionan de forma local.
  La única excepción es el **Duelo**, que usa internet para el encuentro inicial entre dispositivos y
  luego intercambia las jugadas por WebRTC; no hay cuentas ni se envían datos a ningún servidor
  propio.
- El perfil permite **Reiniciar progreso** (borra récords, estrellas, partidas y XP; conserva nombre,
  avatar y ajustes de sonido).

### PWA y offline

- `public/sw.js` cachea el shell y los recursos de la primera carga; la navegación usa red primero
  con `index.html` cacheado como respaldo.
- El registro del service worker solo se activa en producción (`import.meta.env.PROD`).
- Para publicar cambios importantes, incrementa `VERSION` en `public/sw.js`.
- Los juegos individuales, el Maratón, el Crucigrama y el menú del Duelo funcionan offline; para
  **jugar un Duelo entre dos dispositivos hace falta conexión a internet** (el encuentro inicial usa
  el broker de PeerJS y las jugadas viajan por WebRTC).

### Optimización para iPad y móviles

- **iPad 10ª generación**: en vertical (820×1180) usa navegación superior, catálogo a 2 columnas y
  juegos a tamaño completo; en horizontal (1180×820) recupera el layout de 3 columnas, 4 métricas y
  sidebar lateral. Sin barra inferior en tablet.
- **Táctil real**: gestos por Pointer Events con captura en 2048 (swipe + D-pad de 46 px) y swipe
  vertical preciso en Puzzle Deslizante sin disparar clicks fantasma; `touch-action: none` solo
  dentro del tablero. Objetivos táctiles de 44 px+ en navegación, teclados y acciones.
- **iOS / iPadOS**: safe areas (`env(safe-area-inset-*)`), `100dvh`, sin zoom por doble toque
  (`touch-action: manipulation`), input de 16 px para evitar el auto-zoom, sin hover pegajoso
  (`@media (hover: none)` con feedback `:active`), overscroll contenido y audio desbloqueado dentro
  del primer gesto. La pantalla completa usa la Fullscreen API y, cuando el navegador la bloquea
  (iPhone), una capa fija a viewport completo con `100dvh` y safe areas.
- **Rendimiento móvil**: la capa visual `arcade.css` reduce el desenfoque de las auroras, oculta
  estrellas/anillos decorativos y achica la grilla en pantallas chicas; los efectos de hover solo
  se activan con puntero real (`@media (hover: hover)`), `backdrop-filter` es más ligero y las
  fuentes son locales.
- **PWA instalable**: metadatos `apple-mobile-web-app-*`, icono `apple-touch-icon` de 180 px y
  barra de estado translúcida con cabecera adaptada al safe-area superior.

## Pruebas

```bash
npm test
```

Cobertura actual: **255 tests en 44 archivos**.

- `registry.test.ts`: auto-descubrimiento, ids únicos, 300 partidas por juego (30 niveles × 10;
  11.700 en total), ids consecutivos y umbrales crecientes.
- `logic.test.ts` por juego: propiedades matemáticas de cada generador (la solución satisface la
  ecuación, la balanza tiene solución única, los tableros deslizantes son resolubles, exactamente
  una tarjeta cumple la regla de Caza Números, los sudokus y nonogramas tienen solución única, las
  fusiones de 2048 respetan el orden y las reglas, etc.) y funciones de puntuación.
- `store/logic.test.ts`: `applyRun`, récords, XP, poda, rankings con CPU, desempates, estadísticas y
  saneo del estado persistido.
- `lib/scoring.test.ts`, `lib/daily.test.ts`: estrellas, niveles, títulos, formato, aleatoriedad,
  reto del día.
- `maraton-sinapsis/logic.test.ts`: los 17 juegos × 30 niveles base (300 partidas) de dificultad
  generan retos válidos (respuesta correcta entre las opciones, sumas resolubles, objetivo único en
  Caza Números, puzzle desordenado, revelaciones coherentes), recompensas, escalado de dificultad y
  bolsa sin repeticiones.
- `crucigrama-criollo/logic.test.ts`: los 30 crucigramas base y sus 300 variantes son conexos y
  consistentes (cada palabra cruza otra, encaja con la grilla y no repite), las pistas no contienen
  la respuesta, cada partida tiene letras reveladas y huecos por completar, proporción de pistas por
  dificultad, navegación entre casillas, pistas y puntuación.
- Juegos nuevos: `sopa-letras` (generación de tableros, palabras en línea recta y direcciones
  permitidas), `palabra-oculta` (banco de 231 respuestas con pista, selección por nivel y
  normalización de letras), `porcentaje-exacto` y `matriz-oculta` (generadores con opciones y
  respuesta correcta), `cazador-de-primos` (reglas, tableros y objetivos), `el-intruso` (grillas y
  símbolo distinto), `topo-loco` (spawns y puntuación), `memoria-cromatica` (color cambiado y
  diferencia de tono), `torre-de-hanoi` (movimientos válidos y solución mínima) y `laberinto`
  (laberintos perfectos conexos, BFS del camino más corto y puntuación).
- Juegos de estrategia y entretenimiento: `dulce-explosion` (detección de grupos, intercambios
  válidos, cascadas y tableros jugables), `bloques-blast` (piezas normalizadas, encajes, líneas
  simples y múltiples y manos jugables), `frascos-ordenados` (puzzles solubles con solución inversa
  verificada, movimientos y deshacer), `tuberias` (rotación de piezas, caminos conexos, flujo de
  agua y eficiencia), `luces-locas` (patrones en cruz y diagonal, desorden reversible y resolución),
  `campo-minado` (minas seguras en el primer toque, cascadas de ceros, banderas, victoria y
  derrota), `conecta-4` (gravedad, cuatro en línea en todas las direcciones, CPU que gana y
  bloquea), `reversi-real` (volteo de fichas, jugadas legales, pases y CPU posicional),
  `cruce-rana` (carriles, vehículos, choques, meta y puntuación) y `defensa-portal` (mapas
  conexos, torres, oleadas, economía, simulación de victoria y derrota).
- `duelo-sinapsis/logic.test.ts`: banco de 48 preguntas de cultura general, códigos de sala, 10
  modos y 4 dificultades, barajas de los 5 modos clásicos (Mixto, Mente rápida, Preguntados, Sopa de
  letras y Crucigrama) y de los 5 juegos interactivos nuevos (Piedra, Papel o Tijera, Reflejo Verde,
  Simón Duelo, Palabras Revueltas y Tabla Veloz) en los 4 niveles, opciones barajadas, puntuación
  con bonus de velocidad para opción múltiple, sopa de letras por palabra y de tiempo completo
  (tableros de 12×12 a 18×18, palabras en cualquier dirección, 100 pts por palabra y bonus al
  completar el tablero), 20 s por pregunta en Preguntados, casillas de sopa y palabras de
  crucigrama, resolución de RPS (victoria, empate y ausencia), reflejos, secuencias de Simón,
  anagramas y tablas, desempates y limpieza de nombres.

La experiencia táctil se comprueba en navegador real con **Chromium y WebKit (motor de Safari)** en
perfiles de iPad 10ª gen (820×1180 y 1180×820), iPhone (390×844) y móvil pequeño (320×568): gestos
swipe táctiles, teclados numéricos y de letras, pantalla completa nativa y de respaldo CSS, modales,
safe areas simuladas y modo offline. El **Duelo** se prueba con dos contextos de Chromium conectados
por PeerJS/WebRTC: partidas completas de Mixto, Sopa de letras (arrastre, toque inicio-fin, intento
fallido, tiempo agotado, revancha y desconexión), Crucigrama (teclado, autocorrección, botón
Responder, tiempo agotado), rondas de Preguntados y Mente rápida, y partidas completas de los 5
juegos nuevos (Piedra, Papel o Tijera, Reflejo Verde, Simón Duelo, Palabras Revueltas y Tabla
Veloz), además de la sincronización del juego y la dificultad elegidos por el anfitrión; WebKit se
usa para validar la interfaz y el aviso cuando el navegador no ofrece WebRTC (el WebKit de escritorio
de Playwright no incluye WebRTC, mientras que Safari de iPadOS/iPhone sí lo soporta).

## Despliegue

```bash
npm run build
```

El proyecto incluye `netlify.toml`, así que Netlify ya conoce el comando de build
(`npm run build`), la carpeta publicada (`dist`), Node 22 y las cabeceras de caché para
`/assets/*`, `sw.js` y el manifiesto. Al usar `base: './'` y `HashRouter` no hacen falta reglas
de reescritura ni redirecciones.

### Netlify (recomendado: repositorio Git)

1. Sube el proyecto a GitHub/GitLab (sin `node_modules` ni `dist`; ya están en `.gitignore`).
2. En Netlify: **Add new site → Import an existing project** y elige el repositorio.
3. Netlify lee `netlify.toml`: build `npm run build`, publish `dist`, Node 22. Pulsa **Deploy**.
4. Cada `git push` a la rama principal vuelve a desplegar automáticamente.

### Netlify Drop (sin Git, la opción más rápida)

1. Ejecuta `npm run build` en tu equipo (la carpeta `dist/` ya viene generada en este proyecto).
2. Entra en [app.netlify.com/drop](https://app.netlify.com/drop) y arrastra **la carpeta `dist`**
   (no el proyecto completo). Debe contener `index.html` en su raíz.
3. Netlify te da una URL `https://tu-sitio.netlify.app`. Para actualizar, vuelve a compilar y
   arrastra la nueva carpeta `dist`.

> Netlify Drop no aplica las cabeceras de `netlify.toml`; la app funciona igual. Para caché
> personalizada y despliegue continuo usa la opción con Git.

### Netlify CLI (opcional)

```bash
npx netlify-cli login
npx netlify-cli init          # vincular o crear el sitio
npx netlify-cli deploy --build --prod
```

### Después de publicar

- Netlify sirve HTTPS automáticamente; el service worker solo se registra en la build de producción,
  así que la PWA y el modo offline funcionan nada más abrir la URL.
- En iPad/iPhone: Safari → **Compartir → Añadir a pantalla de inicio** para abrirla como app.
- Si cambias recursos base (iconos, manifiesto o `sw.js`), sube la constante `VERSION` de
  `public/sw.js` para invalidar la caché antigua en los dispositivos que ya la visitaron.

También puedes publicar `dist/` en cualquier otro hosting estático (Vercel, Cloudflare Pages, GitHub
Pages, Nginx…): funciona igualmente sin configurar rewrites.

## Notas de diseño

- **Estética**: fondo tinta profundo, superficies de cristal, acento lima para acciones y un color
  propio por juego y por categoría; tipografía Outfit para UI y JetBrains Mono para cifras.
- **Sonido**: efectos sintetizados en tiempo real con Web Audio (sin archivos de audio) y botón de
  silencio persistente en la cabecera.
- **Accesibilidad**: enlace «Saltar al contenido», foco visible, `aria-pressed`/`aria-live` en
  controles dinámicos, nombres accesibles en botones de juegos y soporte de teclado en todos los
  juegos (1–4/A–D, 0–9, Espacio/Enter, flechas/WASD o swipe).
- **Rendimiento**: sin dependencias pesadas en runtime; el bundle de producción ronda los 276 kB
  gzip de JS y 56 kB gzip de CSS (incluida la capa visual animada `arcade.css`, los estilos de los
  10 juegos de ingenio y los 10 juegos de estrategia en `casual.css`), con fuentes locales
  autoalojadas y subsets por `unicode-range`. PeerJS
  (~32 kB gzip) se carga en un chunk aparte únicamente al entrar al Duelo.

---

Hecho para mentes curiosas. Elige un juego, marca un objetivo y sube al podio.
