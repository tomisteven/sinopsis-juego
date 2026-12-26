import { Link } from 'react-router-dom';
import {
  ArrowRight,
  BookOpen,
  Brain,
  CheckCircle2,
  Crown,
  Gamepad2,
  Keyboard,
  Layers,
  Lightbulb,
  ListOrdered,
  ShieldCheck,
  Sparkles,
  Star,
  Trophy,
  WifiOff,
} from 'lucide-react';

const LEVEL_TITLES = [
  { range: 'Nivel 1–2', title: 'Curioso' },
  { range: 'Nivel 3–4', title: 'Aprendiz' },
  { range: 'Nivel 5–6', title: 'Estratega' },
  { range: 'Nivel 7–8', title: 'Mente ágil' },
  { range: 'Nivel 9–11', title: 'Genio' },
  { range: 'Nivel 12+', title: 'Mente Maestra' },
];

const SHORTCUTS = [
  {
    game: 'Maratón Sinapsis',
    keys: '1 2 3 4 o A B C D · Flechas · Espacio',
  },
  {
    game: 'Crucigrama Criollo',
    keys: 'A–Z · Ñ · Flechas · Espacio · Tab',
  },
  {
    game: 'Cálculo Relámpago, Ecuación X, Patrón Perdido, Balanza Oculta, Duelo de Cifras, Porcentaje Exacto, Matriz Oculta',
    keys: '1 2 3 4 o A B C D',
  },
  { game: 'Palabra Oculta', keys: 'A–Z · Ñ' },
  { game: 'Código Secreto', keys: '1–9 · Retroceso · Enter' },
  { game: 'Cámara de Dígitos', keys: '0–9 · Retroceso' },
  { game: 'Sudoku Estelar', keys: '1–9 · Flechas · Retroceso' },
  { game: 'Torre de Hanoi', keys: '1 2 3' },
  { game: '2048 Fusión, Puzzle Deslizante, Laberinto', keys: 'Flechas o W A S D' },
  { game: 'Reflejo Verde', keys: 'Espacio o Enter' },
  { game: 'Sopa de Letras', keys: 'Arrastrar o tocar la primera y la última letra' },
  {
    game: 'Duelo: Piedra, Papel o Tijera',
    keys: '1 2 3 o A B C',
  },
  { game: 'Cruce de la Rana', keys: 'Flechas o W A S D' },
  { game: 'Duelo: Reflejo Verde', keys: 'Espacio o Enter' },
  { game: 'Duelo: Simón Duelo', keys: '1–4 o 1–6' },
  { game: 'Duelo: Palabras Revueltas', keys: 'A–Z · Ñ · Retroceso · Enter' },
  { game: 'Resto de juegos', keys: 'Ratón, pantalla táctil o swipe' },
];

const FAQS = [
  {
    question: '¿Qué es el Maratón Sinapsis?',
    answer:
      'Es la modalidad de supervivencia: encadena retos de los 17 juegos sin repetir ninguno hasta agotar la bolsa. Cada acierto suma puntos según la dificultad y la velocidad; el primer fallo, una salida falsa en Reflejo Verde o quedarte sin tiempo termina la partida. Tiene 30 niveles con 10 partidas cada uno (300 partidas), agrupados en cinco tramos de seis niveles, con ranking propio y estrellas igual que el resto de juegos.',
  },
  {
    question: '¿Cómo funciona el Crucigrama Criollo?',
    answer:
      'Tiene 30 crucigramas temáticos de cultura general y español rioplatense, de 6 a 9 palabras que se cruzan, y cada uno se juega en 10 partidas con menos letras reveladas a medida que avanzas (300 partidas en total). Las palabras se cruzan en el tablero y se completan las letras que faltan. Podés escribir con el teclado físico o con el teclado en pantalla (incluye Ñ), moverte con las flechas, cambiar de dirección con Espacio y pedir pistas (cada una resta 55 puntos). El botón Pantalla completa amplía el tablero y el teclado para jugar cómodo en el iPad o la computadora.',
  },
  {
    question: '¿Cómo juego de a 2 con dos dispositivos?',
    answer:
      'Entrá a la sección Duelo desde el menú. El anfitrión elige el juego y la dificultad antes de crear la sala: Mixto (retos + cultura general), Mente rápida (solo retos de los juegos), Preguntados (solo cultura general, con 20 segundos por pregunta), Sopa de letras, Crucigrama, Piedra, Papel o Tijera, Reflejo Verde, Simón Duelo, Palabras Revueltas y Tabla Veloz; y el nivel Fácil, Normal, Difícil o Maestro, que cambia la cantidad de rondas, el tiempo, el tamaño de la sopa, las pistas del crucigrama o las opciones de las preguntas. En la sopa de letras también se elige el tiempo de resolución: Por palabra (cada palabra es una ronda con su propio reloj) o Tiempo completo (una sola ronda con reloj total para encontrar todas las palabras de una sopa gigante, de 12×12 a 18×18, con 8 a 14 palabras y diagonales). En Piedra, Papel o Tijera ambos eligen a ciegas y se revela la jugada; en Reflejo Verde hay que esperar el panel verde y reaccionar antes que el rival; en Simón Duelo se repite una secuencia de luces; en Palabras Revueltas se ordenan las letras de una palabra con una pista; y en Tabla Veloz se tocan los números en orden. Después toca «Crear sala» y comparte el código de 4 letras o el enlace; el otro abre la misma dirección web en su dispositivo, escribe el código (o toca el enlace) y se une. Los dos dispositivos necesitan conexión a internet para encontrarse; si están en la misma Wi-Fi, la partida viaja directo entre ellos, y también funciona a distancia. El juego, la dificultad y la modalidad de sopa se pueden cambiar en la sala de espera y el invitado los ve al instante. El anfitrión toca «Empezar duelo» y juegan rondas simultáneas (de 1 a 14 según el juego, la dificultad y la modalidad de sopa): en la sopa de letras se arrastra (o se toca la primera y la última letra) para encontrar cada palabra; en Tiempo completo cada palabra encontrada suma 100 puntos y hay hasta 50 de bonus si se completa el tablero; en el crucigrama se escriben las letras que faltan; y en las preguntas se toca la opción o se usan las teclas 1–4. Al terminar se puede pedir revancha con el mismo juego, dificultad y modalidad.',
  },
  {
    question: '¿Dónde se guardan mis récords y mi XP?',
    answer:
      'En el almacenamiento local de este navegador (localStorage). No hay cuentas ni servidores: tus marcas, estrellas, nivel y nombre de jugador se quedan en este dispositivo. Si borras los datos del navegador o cambias de equipo, empezarás de cero.',
  },
  {
    question: '¿Los rankings son online?',
    answer:
      'No. Cada juego tiene su propio ranking local: combina tus mejores partidas con cinco marcas de referencia CPU por nivel. Los rivales CPU son puntuaciones deterministas pensadas para que siempre tengas un objetivo competitivo, y se marcan con la etiqueta CPU.',
  },
  {
    question: '¿Puedo jugar sin conexión?',
    answer:
      'Sí. Tras la primera visita, la aplicación queda cacheada y funciona sin conexión. También puedes instalarla como app desde el menú de tu navegador («Instalar app» o «Añadir a pantalla de inicio») para abrirla a pantalla completa.',
  },
  {
    question: '¿Cómo gano estrellas y XP?',
    answer:
      'Cada partida (cada subnivel de un nivel) define tres umbrales de puntuación: 1★, 2★ y 3★. Al terminar una partida recibes las estrellas que correspondan a tu puntuación y una cantidad de XP igual a puntuación ÷ 10 + 15 por estrella. Las estrellas de cada partida son permanentes y se conserva tu mejor marca.',
  },
  {
    question: '¿Puedo repetir un nivel tantas veces como quiera?',
    answer:
      'Sí, todos los niveles y sus 10 partidas están disponibles desde el principio y se pueden repetir sin límite. Cada intento cuenta para tu ranking si entra en el top 20 de esa partida; en el ranking visible se muestran las 10 mejores partidas.',
  },
  {
    question: '¿Puedo jugar en pantalla completa?',
    answer:
      'Sí. Todos los juegos tienen un botón Pantalla completa en la pantalla previa, en la barra de la partida y en los resultados. Al tocarlo, el área de juego ocupa toda la pantalla; si el navegador permite la API de pantalla completa la usa, y si no (por ejemplo en iPhone) se aplica una capa fija del mismo tamaño. Se sale con el botón Salir de pantalla completa, con Escape o saliendo de la partida.',
  },
  {
    question: '¿Qué juegos de estrategia y entretenimiento hay?',
    answer:
      'Además de los clásicos de lógica y números, la categoría Estrategia suma 7 juegos: Dulce Explosión (match-3 de caramelos con cascadas), Bloques Blast (encajá piezas y completá líneas), Frascos Ordenados (acomodá frutas por color), Tuberías (girá cañerías para llevar el agua), Conecta 4 y Reversi Real (tableros contra la CPU) y Defensa del Portal (construí torres y frená oleadas). En Lógica están Luces Locas (apagá todas las luces con toggles en cruz o diagonal) y Campo Minado (buscaminas con banderas), y en Destreza suma Cruce de la Rana, un arcade para esquivar autos y llegar a los nenúfares. Todos tienen 30 niveles con 10 partidas cada uno.',
  },
  {
    question: '¿Se añadirán nuevos juegos y niveles?',
    answer:
      'Sinapsis está pensado para crecer. Cada minijuego es un módulo independiente con sus propios niveles, y el catálogo, los rankings, las estadísticas y el reto diario se actualizan automáticamente al añadir juegos o niveles nuevos. ¿Tienes una idea? Pásala a quien te haya preparado esta arcade.',
  },
];

export function GuidePage() {
  return (
    <div className="page guide-page">
      <div className="container">
        <header className="page-heading">
          <span className="eyebrow">
            <BookOpen size={15} aria-hidden="true" /> Guía rápida
          </span>
          <h1>
            Todo lo que necesitas para <span className="gradient-text guide-title-accent">jugar y ganar</span>
          </h1>
          <p>
            Sinapsis es una arcade mental de 39 juegos y 11.700 partidas (30 niveles con 10 partidas
            cada uno), con desafíos de lógica, palabras, reflejos, estrategia y entretenimiento.
            Aquí tienes cómo funcionan las estrellas, la XP, los rankings y los atajos de teclado
            para exprimir cada juego.
          </p>
        </header>

        <section className="guide-steps" aria-label="Cómo funciona una partida">
          <article className="guide-step panel">
            <span className="guide-step__num">1</span>
            <div className="guide-step__icon" aria-hidden="true">
              <Gamepad2 size={24} />
            </div>
            <h2>Elige juego y nivel</h2>
            <p>
              Hay 39 juegos agrupados en matemáticas, números, lógica, memoria, palabras, destreza
              y estrategia: 17 clásicos, 10 de ingenio (<strong>Sopa de Letras</strong>,{' '}
              <strong>Palabra Oculta</strong>, <strong>Porcentaje Exacto</strong>,{' '}
              <strong>Cazador de Primos</strong>, <strong>Matriz Oculta</strong>,{' '}
              <strong>Torre de Hanoi</strong>, <strong>El Intruso</strong>,{' '}
              <strong>Topo Loco</strong>, <strong>Laberinto</strong> y{' '}
              <strong>Memoria Cromática</strong>), 10 casuales y de estrategia (
              <strong>Dulce Explosión</strong>, <strong>Bloques Blast</strong>,{' '}
              <strong>Frascos Ordenados</strong>, <strong>Tuberías</strong>,{' '}
              <strong>Luces Locas</strong>, <strong>Campo Minado</strong>,{' '}
              <strong>Conecta 4</strong>, <strong>Reversi Real</strong>,{' '}
              <strong>Cruce de la Rana</strong> y <strong>Defensa del Portal</strong>) y dos modos
              especiales: el <strong>Maratón Sinapsis</strong> y el{' '}
              <strong>Crucigrama Criollo</strong>. Todos tienen 30 niveles con 10 partidas cada uno
              (300 partidas por juego, 11.700 en total) con dificultad creciente, partidas más
              largas y pantalla completa, y están desbloqueados desde el principio. Además, la
              sección <strong>Duelo</strong> suma 10 juegos en vivo para jugar de a 2 desde dos
              dispositivos.
            </p>
          </article>
          <article className="guide-step panel">
            <span className="guide-step__num">2</span>
            <div className="guide-step__icon" aria-hidden="true">
              <Star size={24} />
            </div>
            <h2>Juega y gana estrellas</h2>
            <p>
              Antes de empezar verás la mecánica, los controles, el consejo del nivel y los umbrales
              de 1★, 2★ y 3★. Al terminar, tu puntuación se convierte en estrellas y XP.
            </p>
          </article>
          <article className="guide-step panel">
            <span className="guide-step__num">3</span>
            <div className="guide-step__icon" aria-hidden="true">
              <Trophy size={24} />
            </div>
            <h2>Sube en el ranking</h2>
            <p>
              Cada juego tiene un top 10 por nivel y otro global. Compites contra tus propias marcas
              y contra cinco rivales CPU por nivel. Los empates se rompen por precisión y tiempo.
            </p>
          </article>
          <article className="guide-step panel">
            <span className="guide-step__num">4</span>
            <div className="guide-step__icon" aria-hidden="true">
              <Brain size={24} />
            </div>
            <h2>Progresa y repite</h2>
            <p>
              Acumula XP para subir de nivel y desbloquear títulos, del rango Curioso al de Mente
              Maestra. Repite cualquier nivel para mejorar tu marca o conseguir las tres estrellas.
            </p>
          </article>
        </section>

        <div className="guide-grid">
          <section className="panel guide-card guide-card--stars">
            <header className="guide-card__head">
              <span className="guide-card__icon" aria-hidden="true">
                <Star size={22} />
              </span>
              <div>
                <span className="eyebrow">Puntuación</span>
                <h2>Cómo funcionan las estrellas</h2>
              </div>
            </header>
            <p>
              Cada nivel tiene tres umbrales de puntos: uno para la primera estrella, otro para la
              segunda y otro para la tercera. Son fijos y puedes consultarlos antes de jugar en la
              pantalla de inicio del nivel.
            </p>
            <div className="star-legend">
              <div className="star-legend__row">
                <span className="star-legend__stars">
                  <Star size={15} fill="currentColor" strokeWidth={1.5} aria-hidden="true" />
                </span>
                <div>
                  <strong>1 estrella</strong>
                  <span>Nivel superado. Ya sumas XP y entras en el ranking del nivel.</span>
                </div>
              </div>
              <div className="star-legend__row">
                <span className="star-legend__stars">
                  <Star size={15} fill="currentColor" strokeWidth={1.5} aria-hidden="true" />
                  <Star size={15} fill="currentColor" strokeWidth={1.5} aria-hidden="true" />
                </span>
                <div>
                  <strong>2 estrellas</strong>
                  <span>Buen dominio de la mecánica. Suele exigir precisión y ritmo constante.</span>
                </div>
              </div>
              <div className="star-legend__row">
                <span className="star-legend__stars">
                  <Star size={15} fill="currentColor" strokeWidth={1.5} aria-hidden="true" />
                  <Star size={15} fill="currentColor" strokeWidth={1.5} aria-hidden="true" />
                  <Star size={15} fill="currentColor" strokeWidth={1.5} aria-hidden="true" />
                </span>
                <div>
                  <strong>3 estrellas</strong>
                  <span>Puntuación de maestría. Normalmente requiere cero fallos y mucha velocidad.</span>
                </div>
              </div>
            </div>
            <p className="guide-card__note">
              <Lightbulb size={15} aria-hidden="true" /> Si terminas con menos puntos que el umbral de
              1★, el nivel queda completado sin estrellas. Puedes repetirlo tantas veces como quieras:
              siempre se guarda tu mejor marca.
            </p>
          </section>

          <section className="panel guide-card guide-card--xp">
            <header className="guide-card__head">
              <span className="guide-card__icon" aria-hidden="true">
                <Sparkles size={22} />
              </span>
              <div>
                <span className="eyebrow">Progreso</span>
                <h2>XP, niveles y títulos</h2>
              </div>
            </header>
            <p>
              Cada partida terminada te da XP: <strong>puntuación ÷ 10 + 15 por estrella</strong>. La
              XP acumulada sube tu nivel de jugador; cada nivel exige un poco más que el anterior.
            </p>
            <ol className="title-list">
              {LEVEL_TITLES.map((item) => (
                <li key={item.title}>
                  <span>{item.range}</span>
                  <strong>{item.title}</strong>
                </li>
              ))}
            </ol>
            <p className="guide-card__note">
              <Crown size={15} aria-hidden="true" /> Tu nivel y tu título aparecen en la cabecera y en
              tu perfil. Puedes cambiar nombre y avatar cuando quieras.
            </p>
          </section>
        </div>

        <section className="panel guide-keyboard">
          <header className="guide-card__head">
            <span className="guide-card__icon" aria-hidden="true">
              <Keyboard size={22} />
            </span>
            <div>
              <span className="eyebrow">Controles</span>
              <h2>Atajos de teclado</h2>
            </div>
          </header>
          <p>
            Todos los juegos se pueden jugar con ratón o pantalla táctil. Si estás en un teclado,
            estos atajos te harán más rápido:
          </p>
          <div className="shortcut-list">
            {SHORTCUTS.map((item) => (
              <div key={item.game} className="shortcut-row">
                <span>{item.game}</span>
                <div className="shortcut-keys">
                  {item.keys.split(' · ').map((chunk) =>
                    chunk.split(' ').map((key) => (
                      <kbd key={`${item.game}-${chunk}-${key}`} className="keycap">
                        {key}
                      </kbd>
                    )),
                  )}
                </div>
              </div>
            ))}
          </div>
        </section>

        <div className="guide-grid">
          <section className="panel guide-card guide-card--ranking">
            <header className="guide-card__head">
              <span className="guide-card__icon" aria-hidden="true">
                <Trophy size={22} />
              </span>
              <div>
                <span className="eyebrow">Rankings</span>
                <h2>Mejores partidas y rivales CPU</h2>
              </div>
            </header>
            <ul className="guide-list">
              <li>
                <ListOrdered size={18} aria-hidden="true" />
                <div>
                  <strong>Top 10 visible en cada juego.</strong>
                  <span>
                    Puedes ver el ranking de un nivel concreto o el de todos los niveles del juego.
                    En el Salón de la fama también está el top global entre todos los juegos.
                  </span>
                </div>
              </li>
              <li>
                <Layers size={18} aria-hidden="true" />
                <div>
                  <strong>Se guardan tus 20 mejores partidas por nivel.</strong>
                  <span>
                    Así el ranking no crece sin límite y siempre recoge lo mejor de cada nivel.
                    Las partidas se ordenan por puntuación, precisión y tiempo.
                  </span>
                </div>
              </li>
              <li>
                <ShieldCheck size={18} aria-hidden="true" />
                <div>
                  <strong>TODO es local y privado.</strong>
                  <span>
                    No hay cuentas, servidores ni datos personales. Puedes reiniciar tu progreso
                    desde el perfil cuando quieras.
                  </span>
                </div>
              </li>
              <li>
                <WifiOff size={18} aria-hidden="true" />
                <div>
                  <strong>Modo offline incluido.</strong>
                  <span>
                    La app se instala como PWA y funciona sin conexión después de la primera carga.
                  </span>
                </div>
              </li>
            </ul>
          </section>

          <section className="panel guide-card guide-card--faq">
            <header className="guide-card__head">
              <span className="guide-card__icon" aria-hidden="true">
                <CheckCircle2 size={22} />
              </span>
              <div>
                <span className="eyebrow">Dudas frecuentes</span>
                <h2>Preguntas rápidas</h2>
              </div>
            </header>
            <div className="faq-list">
              {FAQS.map((faq) => (
                <details key={faq.question} className="faq-item">
                  <summary>{faq.question}</summary>
                  <p>{faq.answer}</p>
                </details>
              ))}
            </div>
          </section>
        </div>

        <section className="guide-cta panel">
          <div>
            <span className="eyebrow">Listo para empezar</span>
            <h2>Tu mente ya está calentando.</h2>
            <p>Elige un juego, marca un objetivo y consigue tus primeras estrellas.</p>
          </div>
          <div className="guide-cta__actions">
            <Link
              to="/"
              className="btn btn--primary btn--lg"
              onClick={() => {
                window.setTimeout(() => {
                  document.getElementById('catalogo')?.scrollIntoView({ behavior: 'smooth' });
                }, 100);
              }}
            >
              Elegir un juego <ArrowRight size={18} aria-hidden="true" />
            </Link>
            <Link to="/rankings" className="btn btn--ghost btn--lg">
              <Trophy size={18} aria-hidden="true" /> Ver rankings
            </Link>
          </div>
        </section>
      </div>
    </div>
  );
}
