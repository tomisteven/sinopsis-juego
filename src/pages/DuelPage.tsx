import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
} from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import {
  ArrowLeft,
  ArrowRight,
  Check,
  CircleCheck,
  CircleX,
  Clock,
  Copy,
  Crown,
  LoaderCircle,
  LogIn,
  Plus,
  RotateCcw,
  Smartphone,
  Sparkles,
  Swords,
  Trophy,
  Users,
  Wifi,
  WifiOff,
  X,
  Zap,
} from 'lucide-react';
import { useAppState } from '../store/store';
import { sfx } from '../lib/audio';
import { formatClock, formatSeconds } from '../lib/format';
import { clamp } from '../lib/random';
import {
  DUEL_ANSWER_GRACE_MS,
  DUEL_DIFFICULTY_META,
  DUEL_MODE_META,
  DUEL_RESULT_MS,
  MAX_PLAYER_NAME_LENGTH,
  SOPA_TIMING_META,
  buildDuelDeck,
  buildMatchSummary,
  cleanPlayerName,
  describeDuelSetup,
  duelRoundCount,
  isDuelDifficulty,
  isDuelMode,
  isSopaTiming,
  isValidRoomCode,
  normalizeDuelAnswerValue,
  normalizeRoomCode,
  resolveDuelRound,
  rpsChoiceLabel,
  type DuelAnswer,
  type DuelAnswerValue,
  type DuelDifficulty,
  type DuelMatchSummary,
  type DuelMode,
  type DuelRound,
  type DuelRoundResult,
  type DuelSetup,
  type GuestHello,
  type GuestToHost,
  type HostToGuest,
  type HostWelcome,
  type PlayerRoundOutcome,
  type SopaTiming,
} from '../games/duelo-sinapsis/logic';
import { createHostRoom, joinHostRoom } from '../games/duelo-sinapsis/net';
import { DuelQuestion, type DuelRoundPhase } from '../games/duelo-sinapsis/QuestionView';
import { DuelSetupPicker } from '../games/duelo-sinapsis/SetupPicker';

type DuelStage =
  | 'menu'
  | 'host-waiting'
  | 'guest-connecting'
  | 'guest-waiting'
  | 'match'
  | 'summary';
type DuelRole = 'host' | 'guest';

interface RoomHandle {
  send: (message: HostToGuest | GuestToHost) => void;
  close: () => void;
}

interface HostRuntime {
  deck: DuelRound[];
  pos: number;
  hostScore: number;
  guestScore: number;
  hostCorrect: number;
  guestCorrect: number;
  hostWords: number;
  guestWords: number;
  totalWords: number;
  hostAnswer: DuelAnswer | null;
  guestAnswer: DuelAnswer | null;
  resolved: boolean;
  round: DuelRound | null;
}

interface Notice {
  title: string;
  text: string;
}

export function DuelPage() {
  const appState = useAppState();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();

  const profileName =
    appState.profile.name && appState.profile.name !== 'Jugador' ? appState.profile.name : '';
  const codigoParam = normalizeRoomCode(searchParams.get('codigo') ?? '');

  const [playerName, setPlayerName] = useState(profileName);
  const [joinCodeInput, setJoinCodeInput] = useState(() => codigoParam);
  const joinInputRef = useRef<HTMLInputElement>(null);
  const wantsJoin = searchParams.get('unirse') === '1';
  const [stage, setStage] = useState<DuelStage>('menu');
  const [role, setRole] = useState<DuelRole | null>(null);
  const [menuError, setMenuError] = useState<string | null>(null);
  const [notice, setNotice] = useState<Notice | null>(null);

  const [hostName, setHostName] = useState('');
  const [guestName, setGuestName] = useState('');
  const [guestJoined, setGuestJoined] = useState(false);
  const [roomCode, setRoomCode] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  const [mode, setMode] = useState<DuelMode>('mixto');
  const [difficulty, setDifficulty] = useState<DuelDifficulty>('normal');
  const [sopaTiming, setSopaTiming] = useState<SopaTiming>('palabra');
  const [lobbySetupOpen, setLobbySetupOpen] = useState(false);

  const [round, setRound] = useState<DuelRound | null>(null);
  const [roundPhase, setRoundPhase] = useState<DuelRoundPhase>('answering');
  const [mySelected, setMySelected] = useState<DuelAnswerValue | null>(null);
  const [timeLeftMs, setTimeLeftMs] = useState(0);
  const [hostScore, setHostScore] = useState(0);
  const [guestScore, setGuestScore] = useState(0);
  const [roundResult, setRoundResult] = useState<DuelRoundResult | null>(null);
  const [summary, setSummary] = useState<DuelMatchSummary | null>(null);
  const [rematchRequested, setRematchRequested] = useState(false);
  const [guestRematchSent, setGuestRematchSent] = useState(false);
  const [totalRounds, setTotalRounds] = useState(() => duelRoundCount('mixto', 'normal'));
  const [sopaSolved, setSopaSolved] = useState<{ cells: number[]; wordIds: number[] }>({
    cells: [],
    wordIds: [],
  });

  /* ---------------- refs de estado y sala ---------------- */

  const stageRef = useRef<DuelStage>('menu');
  const roleRef = useRef<DuelRole | null>(null);
  const setupRef = useRef<DuelSetup>({ mode, difficulty, sopaTiming });
  const hostNameRef = useRef('');
  const guestNameRef = useRef('');
  const guestJoinedRef = useRef(false);
  const roundRef = useRef<DuelRound | null>(null);
  const phaseRef = useRef<DuelRoundPhase>('answering');
  const hostRuntimeRef = useRef<HostRuntime | null>(null);
  const roomRef = useRef<RoomHandle | null>(null);
  const answeredRef = useRef(false);
  const answerStartRef = useRef(0);
  const deadlineRef = useRef(0);
  const graceTimerRef = useRef<number | null>(null);
  const nextTimerRef = useRef<number | null>(null);
  const sopaProgressRef = useRef<number[]>([]);

  stageRef.current = stage;
  roleRef.current = role;
  setupRef.current = { mode, difficulty, sopaTiming };
  hostNameRef.current = hostName;
  guestNameRef.current = guestName;
  guestJoinedRef.current = guestJoined;
  roundRef.current = round;
  phaseRef.current = roundPhase;

  const finishAnswerRef = useRef<(value: DuelAnswerValue | null) => void>(() => {});
  const resolveHostRef = useRef<() => void>(() => {});
  const handleGuestMessageRef = useRef<(message: Exclude<GuestToHost, GuestHello>) => void>(
    () => {},
  );
  const handleHostMessageRef = useRef<(message: Exclude<HostToGuest, HostWelcome>) => void>(
    () => {},
  );
  const onGuestLeftRef = useRef<() => void>(() => {});
  const onHostLeftRef = useRef<() => void>(() => {});
  const onHostErrorRef = useRef<(message: string) => void>(() => {});
  const onGuestErrorRef = useRef<(message: string) => void>(() => {});

  /* ---------------- helpers de estado ---------------- */

  function goStage(next: DuelStage) {
    stageRef.current = next;
    setStage(next);
  }

  function goRole(next: DuelRole | null) {
    roleRef.current = next;
    setRole(next);
  }

  function setHostNameBoth(name: string) {
    hostNameRef.current = name;
    setHostName(name);
  }

  function setGuestNameBoth(name: string) {
    guestNameRef.current = name;
    setGuestName(name);
  }

  function clearGraceTimer() {
    if (graceTimerRef.current !== null) {
      window.clearTimeout(graceTimerRef.current);
      graceTimerRef.current = null;
    }
  }

  function clearNextTimer() {
    if (nextTimerRef.current !== null) {
      window.clearTimeout(nextTimerRef.current);
      nextTimerRef.current = null;
    }
  }

  function clearMatchTimers() {
    clearGraceTimer();
    clearNextTimer();
  }

  function closeRoom() {
    const current = roomRef.current;
    roomRef.current = null;
    if (current) {
      try {
        current.close();
      } catch {
        /* la sala ya estaba cerrada */
      }
    }
  }

  function resetToMenu(error: string | null = null) {
    clearMatchTimers();
    closeRoom();
    answeredRef.current = false;
    deadlineRef.current = 0;
    answerStartRef.current = 0;
    hostRuntimeRef.current = null;
    goStage('menu');
    goRole(null);
    setNotice(null);
    setRoomCode(null);
    setGuestJoined(false);
    guestJoinedRef.current = false;
    setRound(null);
    roundRef.current = null;
    setRoundResult(null);
    setSummary(null);
    setMySelected(null);
    setTimeLeftMs(0);
    setHostScore(0);
    setGuestScore(0);
    setRematchRequested(false);
    setGuestRematchSent(false);
    setCopied(false);
    setLobbySetupOpen(false);
    setSopaSolved({ cells: [], wordIds: [] });
    sopaProgressRef.current = [];
    setMenuError(error);
  }

  /** Aplica el juego, la dificultad y la modalidad de sopa que manda el anfitrión. */
  function applyHostSetup(
    nextMode: unknown,
    nextDifficulty: unknown,
    nextSopaTiming: unknown = 'palabra',
  ) {
    const safeMode: DuelMode = isDuelMode(nextMode) ? nextMode : 'mixto';
    const safeDifficulty: DuelDifficulty = isDuelDifficulty(nextDifficulty) ? nextDifficulty : 'normal';
    const safeTiming: SopaTiming = isSopaTiming(nextSopaTiming) ? nextSopaTiming : 'palabra';
    setMode(safeMode);
    setDifficulty(safeDifficulty);
    setSopaTiming(safeTiming);
    setTotalRounds(duelRoundCount(safeMode, safeDifficulty, safeTiming));
  }

  function handleSetupChange(
    nextMode: DuelMode,
    nextDifficulty: DuelDifficulty,
    nextSopaTiming: SopaTiming = sopaTiming,
  ) {
    if (
      nextMode === mode &&
      nextDifficulty === difficulty &&
      nextSopaTiming === sopaTiming
    ) {
      return;
    }
    setMode(nextMode);
    setDifficulty(nextDifficulty);
    setSopaTiming(nextSopaTiming);
    setTotalRounds(duelRoundCount(nextMode, nextDifficulty, nextSopaTiming));
    sfx.play('click');
    if (roleRef.current === 'host' && stageRef.current === 'host-waiting') {
      roomRef.current?.send({
        type: 'config',
        mode: nextMode,
        difficulty: nextDifficulty,
        sopaTiming: nextSopaTiming,
        totalRounds: duelRoundCount(nextMode, nextDifficulty, nextSopaTiming),
      });
    }
  }

  /* ---------------- flujo de rondas ---------------- */

  function startAnswering(currentRound: DuelRound) {
    if (answeredRef.current) return;
    const now = performance.now();
    answerStartRef.current = now;
    deadlineRef.current = now + currentRound.timeLimitMs;
    phaseRef.current = 'answering';
    setRoundPhase('answering');
    setTimeLeftMs(currentRound.timeLimitMs);
    if (roleRef.current === 'host') {
      clearGraceTimer();
      graceTimerRef.current = window.setTimeout(() => {
        graceTimerRef.current = null;
        resolveHostRef.current();
      }, currentRound.timeLimitMs + DUEL_ANSWER_GRACE_MS);
    }
    sfx.play('go');
  }

  function beginRound(nextRound: DuelRound) {
    clearMatchTimers();
    roundRef.current = nextRound;
    answeredRef.current = false;
    answerStartRef.current = 0;
    deadlineRef.current = 0;
    sopaProgressRef.current = [];
    if (roleRef.current === 'host') {
      const runtime = hostRuntimeRef.current;
      if (runtime) {
        runtime.round = nextRound;
        runtime.pos = nextRound.id - 1;
        runtime.hostAnswer = null;
        runtime.guestAnswer = null;
        runtime.resolved = false;
      }
    }
    setRound(nextRound);
    setRoundResult(null);
    setMySelected(null);
    setTimeLeftMs(nextRound.timeLimitMs);
    const nextPhase: DuelRoundPhase =
      (nextRound.kind === 'quiz' && nextRound.reveal) || nextRound.kind === 'simon'
        ? 'reveal'
        : 'answering';
    phaseRef.current = nextPhase;
    setRoundPhase(nextPhase);
    if (nextPhase === 'answering') startAnswering(nextRound);
  }

  function finishAnswer(value: DuelAnswerValue | null) {
    if (answeredRef.current) return;
    if (phaseRef.current !== 'answering') return;
    const currentRound = roundRef.current;
    if (!currentRound) return;
    answeredRef.current = true;
    const now = performance.now();
    const ms =
      value === null
        ? currentRound.timeLimitMs
        : Math.max(
            0,
            Math.min(
              currentRound.timeLimitMs,
              Math.round(now - answerStartRef.current),
            ),
          );
    setMySelected(value);
    phaseRef.current = 'waiting';
    setRoundPhase('waiting');
    setTimeLeftMs(value === null ? 0 : Math.max(0, deadlineRef.current - now));
    if (value !== null) sfx.play('select');
    const answer: DuelAnswer = { value, ms };

    if (roleRef.current === 'host') {
      const runtime = hostRuntimeRef.current;
      if (!runtime || !runtime.round || runtime.round.id !== currentRound.id || runtime.resolved) {
        return;
      }
      runtime.hostAnswer = answer;
      if (runtime.guestAnswer) resolveHostRef.current();
    } else {
      roomRef.current?.send({
        type: 'answer',
        roundId: currentRound.id,
        value,
        ms,
      });
    }
  }

  /** Respuesta de la sopa (casillas) o del crucigrama (palabra): se valida antes de enviarla. */
  function handleValueAnswer(value: DuelAnswerValue) {
    if (phaseRef.current !== 'answering' || answeredRef.current) return;
    const currentRound = roundRef.current;
    if (!currentRound) return;
    const normalized = normalizeDuelAnswerValue(currentRound, value);
    if (normalized === null) return;
    finishAnswer(normalized);
  }

  function handleRevealDone() {
    if (phaseRef.current !== 'reveal') return;
    const currentRound = roundRef.current;
    if (!currentRound) return;
    startAnswering(currentRound);
  }

  function resolveHostRound() {
    if (roleRef.current !== 'host') return;
    const runtime = hostRuntimeRef.current;
    const currentRound = roundRef.current;
    if (!runtime || !currentRound || runtime.resolved || !runtime.round) return;
    if (runtime.round.id !== currentRound.id) return;
    const hostAnswer = runtime.hostAnswer ?? { value: null, ms: currentRound.timeLimitMs };
    const guestAnswer = runtime.guestAnswer ?? { value: null, ms: currentRound.timeLimitMs };
    runtime.hostAnswer = hostAnswer;
    runtime.guestAnswer = guestAnswer;
    runtime.resolved = true;
    clearGraceTimer();

    const result = resolveDuelRound(currentRound, hostAnswer, guestAnswer);
    runtime.hostScore += result.host.points;
    runtime.guestScore += result.guest.points;
    runtime.hostCorrect += result.host.correct ? 1 : 0;
    runtime.guestCorrect += result.guest.correct ? 1 : 0;
    if (currentRound.kind === 'sopa' && currentRound.sopaMode === 'completa') {
      // Tiempo completo: se guardan las palabras encontradas por cada jugador para el resumen.
      runtime.hostWords += Array.isArray(result.host.value) ? result.host.value.length : 0;
      runtime.guestWords += Array.isArray(result.guest.value) ? result.guest.value.length : 0;
      runtime.totalWords += currentRound.words.length;
    }

    setHostScore(runtime.hostScore);
    setGuestScore(runtime.guestScore);
    setRoundResult(result);
    setMySelected(hostAnswer.value);
    phaseRef.current = 'result';
    setRoundPhase('result');
    sfx.play(result.host.correct ? 'correct' : result.guest.correct ? 'wrong' : 'tick');

    roomRef.current?.send({
      type: 'round-result',
      result,
      hostScore: runtime.hostScore,
      guestScore: runtime.guestScore,
      isLast: currentRound.id >= runtime.deck.length,
    });

    clearNextTimer();
    nextTimerRef.current = window.setTimeout(() => {
      nextTimerRef.current = null;
      if (roleRef.current !== 'host') return;
      const current = hostRuntimeRef.current;
      if (!current) return;
      if (currentRound.id < current.deck.length) {
        const nextRound = current.deck[currentRound.id];
        if (!nextRound) return;
        beginRound(nextRound);
        roomRef.current?.send({ type: 'round', round: nextRound });
      } else {
        const matchSummary = buildMatchSummary({
          hostName: hostNameRef.current,
          guestName: guestNameRef.current,
          hostScore: current.hostScore,
          guestScore: current.guestScore,
          hostCorrect: current.hostCorrect,
          guestCorrect: current.guestCorrect,
          rounds: current.deck.length,
          ...(current.totalWords > 0
            ? {
                hostWords: current.hostWords,
                guestWords: current.guestWords,
                totalWords: current.totalWords,
              }
            : {}),
        });
        setSummary(matchSummary);
        setRematchRequested(false);
        goStage('summary');
        roomRef.current?.send({ type: 'match-end', summary: matchSummary });
        sfx.play(matchSummary.winner === 'host' ? 'win' : 'start');
      }
    }, DUEL_RESULT_MS);
  }

  /* ---------------- creación / unión a la sala ---------------- */

  function startHosting() {
    if (stageRef.current !== 'menu') return;
    if (typeof navigator !== 'undefined' && navigator.onLine === false) {
      setMenuError(
        'No hay conexión a internet. Para jugar de a 2 necesitás internet para que los dispositivos se encuentren (aunque estén en la misma Wi-Fi).',
      );
      return;
    }
    setMenuError(null);
    const name = cleanPlayerName(playerName, 'Anfitrión');
    setHostNameBoth(name);
    setGuestNameBoth('');
    setGuestJoined(false);
    guestJoinedRef.current = false;
    setRoomCode(null);
    setCopied(false);
    setSummary(null);
    setRoundResult(null);
    setSopaSolved({ cells: [], wordIds: [] });
    setLobbySetupOpen(false);
    goRole('host');
    goStage('host-waiting');
    sfx.play('select');

    const hostRoom = createHostRoom(name, () => setupRef.current, {
      onReady: (code) => {
        if (roleRef.current !== 'host' || stageRef.current !== 'host-waiting') return;
        setRoomCode(code);
        sfx.play('start');
      },
      onGuestJoined: (name) => {
        if (roleRef.current !== 'host') return;
        setGuestNameBoth(name);
        setGuestJoined(true);
        guestJoinedRef.current = true;
        sfx.play('match');
      },
      onGuestMessage: (message) => handleGuestMessageRef.current(message),
      onGuestLeft: () => onGuestLeftRef.current(),
      onError: (message) => onHostErrorRef.current(message),
    });
    roomRef.current = {
      send: (message) => hostRoom.send(message as HostToGuest),
      close: () => hostRoom.close(),
    };
  }

  function startJoining() {
    if (stageRef.current !== 'menu') return;
    if (typeof navigator !== 'undefined' && navigator.onLine === false) {
      setMenuError(
        'No hay conexión a internet. Para jugar de a 2 necesitás internet para que los dispositivos se encuentren (aunque estén en la misma Wi-Fi).',
      );
      return;
    }
    const code = normalizeRoomCode(joinCodeInput);
    if (!isValidRoomCode(code)) {
      setMenuError('El código de sala tiene que tener 4 letras. Por ejemplo: PATO.');
      return;
    }
    setMenuError(null);
    setJoinCodeInput(code);
    const name = cleanPlayerName(playerName, 'Rival');
    setGuestNameBoth(name);
    setRoomCode(code);
    setSummary(null);
    setRoundResult(null);
    goRole('guest');
    goStage('guest-connecting');
    sfx.play('select');

    const guestRoom = joinHostRoom(code, name, {
      onConnected: (host, setup) => {
        if (roleRef.current !== 'guest') return;
        applyHostSetup(setup.mode, setup.difficulty, setup.sopaTiming);
        setHostNameBoth(host);
        goStage('guest-waiting');
        sfx.play('match');
      },
      onMessage: (message) => handleHostMessageRef.current(message),
      onLeft: () => onHostLeftRef.current(),
      onError: (message) => onGuestErrorRef.current(message),
    });
    roomRef.current = {
      send: (message) => guestRoom.send(message as GuestToHost),
      close: () => guestRoom.close(),
    };
  }

  function hostStartMatch() {
    if (roleRef.current !== 'host' || !roomRef.current || !guestJoinedRef.current) return;
    clearMatchTimers();
    const deck = buildDuelDeck(mode, difficulty, Math.random, sopaTiming);
    hostRuntimeRef.current = {
      deck,
      pos: 0,
      hostScore: 0,
      guestScore: 0,
      hostCorrect: 0,
      guestCorrect: 0,
      hostWords: 0,
      guestWords: 0,
      totalWords: 0,
      hostAnswer: null,
      guestAnswer: null,
      resolved: false,
      round: null,
    };
    setHostScore(0);
    setGuestScore(0);
    setRoundResult(null);
    setSummary(null);
    setRematchRequested(false);
    setGuestRematchSent(false);
    setSopaSolved({ cells: [], wordIds: [] });
    sopaProgressRef.current = [];
    setTotalRounds(deck.length);
    goStage('match');
    const firstRound = deck[0];
    roomRef.current.send({
      type: 'start',
      hostName: hostNameRef.current,
      guestName: guestNameRef.current,
      totalRounds: deck.length,
      mode,
      difficulty,
      sopaTiming,
      round: firstRound,
    });
    sfx.play('start');
    beginRound(firstRound);
  }

  function requestRematch() {
    if (roleRef.current !== 'guest' || guestRematchSent) return;
    roomRef.current?.send({ type: 'rematch-request' });
    setGuestRematchSent(true);
    sfx.play('click');
  }

  async function copyInvite() {
    if (!inviteUrl) return;
    try {
      await navigator.clipboard.writeText(inviteUrl);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      setCopied(false);
    }
  }

  /* ---------------- mensajes recibidos ---------------- */

  function handleGuestMessage(message: Exclude<GuestToHost, GuestHello>) {
    if (roleRef.current !== 'host') return;
    if (message.type === 'answer') {
      const runtime = hostRuntimeRef.current;
      const currentRound = roundRef.current;
      if (!runtime || !currentRound || runtime.resolved || !runtime.round) return;
      if (message.roundId !== runtime.round.id || message.roundId !== currentRound.id) return;
      if (runtime.guestAnswer) return;
      const limit = currentRound.timeLimitMs;
      const value = normalizeDuelAnswerValue(currentRound, message.value);
      const ms = Number.isFinite(message.ms) ? clamp(Math.round(message.ms), 0, limit) : limit;
      runtime.guestAnswer = value === null ? { value: null, ms: limit } : { value, ms };
      if (runtime.hostAnswer) resolveHostRef.current();
      return;
    }
    if (message.type === 'rematch-request') {
      if (stageRef.current === 'summary') {
        setRematchRequested(true);
        sfx.play('select');
      }
    }
  }

  function handleHostMessage(message: Exclude<HostToGuest, HostWelcome>) {
    if (roleRef.current !== 'guest') return;
    if (message.type === 'config') {
      if (stageRef.current !== 'guest-waiting') return;
      applyHostSetup(message.mode, message.difficulty, message.sopaTiming);
      if (Number.isInteger(message.totalRounds) && message.totalRounds > 0) {
        setTotalRounds(message.totalRounds);
      }
      return;
    }
    if (message.type === 'start') {
      clearMatchTimers();
      applyHostSetup(message.mode, message.difficulty, message.sopaTiming);
      if (Number.isInteger(message.totalRounds) && message.totalRounds > 0) {
        setTotalRounds(message.totalRounds);
      }
      setHostNameBoth(message.hostName);
      setGuestNameBoth(message.guestName);
      setHostScore(0);
      setGuestScore(0);
      setRoundResult(null);
      setSummary(null);
      setRematchRequested(false);
      setGuestRematchSent(false);
      setSopaSolved({ cells: [], wordIds: [] });
      sopaProgressRef.current = [];
      goStage('match');
      sfx.play('start');
      beginRound(message.round);
      return;
    }
    if (message.type === 'round') {
      if (stageRef.current !== 'match') return;
      beginRound(message.round);
      return;
    }
    if (message.type === 'round-result') {
      const currentRound = roundRef.current;
      if (!currentRound || currentRound.id !== message.result.roundId) return;
      clearMatchTimers();
      setHostScore(message.hostScore);
      setGuestScore(message.guestScore);
      setRoundResult(message.result);
      setMySelected(message.result.guest.value);
      answeredRef.current = true;
      phaseRef.current = 'result';
      setRoundPhase('result');
      sfx.play(
        message.result.guest.correct
          ? 'correct'
          : message.result.host.correct
            ? 'wrong'
            : 'tick',
      );
      return;
    }
    if (message.type === 'match-end') {
      clearMatchTimers();
      setSummary(message.summary);
      goStage('summary');
      sfx.play(message.summary.winner === 'guest' ? 'win' : 'start');
    }
  }

  onGuestLeftRef.current = () => {
    if (roleRef.current !== 'host') return;
    const currentStage = stageRef.current;
    clearMatchTimers();
    closeRoom();
    if (currentStage === 'match') {
      setNotice({
        title: 'Tu rival se desconectó',
        text: 'Se cortó la conexión con el otro dispositivo. Volvé al inicio para crear una sala nueva.',
      });
    } else {
      resetToMenu(
        currentStage === 'host-waiting'
          ? 'Tu rival se desconectó antes de empezar.'
          : 'Tu rival salió de la sala.',
      );
    }
  };

  onHostLeftRef.current = () => {
    if (roleRef.current !== 'guest') return;
    const currentStage = stageRef.current;
    clearMatchTimers();
    closeRoom();
    if (currentStage === 'match') {
      setNotice({
        title: 'Se cortó la conexión',
        text: 'El anfitrión salió de la partida o se perdió la conexión. Volvé al inicio para jugar otra vez.',
      });
    } else {
      resetToMenu(
        currentStage === 'guest-waiting'
          ? 'El anfitrión cerró la sala.'
          : 'El anfitrión salió de la sala.',
      );
    }
  };

  onHostErrorRef.current = (message: string) => {
    if (roleRef.current !== 'host') return;
    resetToMenu(message);
  };

  onGuestErrorRef.current = (message: string) => {
    if (roleRef.current !== 'guest') return;
    resetToMenu(message);
  };

  finishAnswerRef.current = finishAnswer;
  resolveHostRef.current = resolveHostRound;
  handleGuestMessageRef.current = handleGuestMessage;
  handleHostMessageRef.current = handleHostMessage;

  /* ---------------- efectos ---------------- */

  useEffect(() => {
    if (codigoParam && isValidRoomCode(codigoParam)) {
      setJoinCodeInput(codigoParam);
    }
  }, [codigoParam]);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    if (stage === 'match') {
      if (window.innerWidth < 960) {
        const timer = window.setTimeout(() => {
          document
            .querySelector('.duel-arena')
            ?.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }, 40);
        return () => window.clearTimeout(timer);
      }
      return;
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, [stage, round?.id]);

  useEffect(() => {
    if (stage !== 'match' || roundPhase !== 'result') return;
    const timer = window.setTimeout(() => {
      document
        .querySelector('.duel-result-banner')
        ?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }, 60);
    return () => window.clearTimeout(timer);
  }, [stage, roundPhase, round?.id]);

  useEffect(() => {
    if (stage === 'menu' && wantsJoin && !codigoParam) {
      joinInputRef.current?.focus();
    }
  }, [stage, wantsJoin, codigoParam]);

  // Cuenta atrás de la ronda cuando la respuesta está habilitada.
  useEffect(() => {
    if (stage !== 'match' || roundPhase !== 'answering' || !round) return;
    const tick = () => {
      const left = Math.max(0, deadlineRef.current - performance.now());
      setTimeLeftMs(left);
      if (left <= 0) {
        // En la sopa de tiempo completo se envían las palabras encontradas hasta el momento.
        const current = roundRef.current;
        const partial =
          current && current.kind === 'sopa' && current.sopaMode === 'completa'
            ? sopaProgressRef.current
            : [];
        finishAnswerRef.current(partial.length > 0 ? [...partial] : null);
      }
    };
    tick();
    const id = window.setInterval(tick, 100);
    return () => window.clearInterval(id);
  }, [stage, roundPhase, round?.id]);

  // Recuerda las palabras de la sopa que este jugador ya encontró para marcarlas en las próximas rondas.
  useEffect(() => {
    if (!roundResult || !round || round.kind !== 'sopa' || round.sopaMode !== 'palabra') return;
    const own = role === 'host' ? roundResult.host : roundResult.guest;
    if (!own.correct || !Array.isArray(roundResult.correct)) return;
    const cells = roundResult.correct;
    setSopaSolved((prev) => ({
      cells: [...new Set([...prev.cells, ...cells])],
      wordIds: prev.wordIds.includes(round.wordId) ? prev.wordIds : [...prev.wordIds, round.wordId],
    }));
  }, [roundResult, round, role]);

  useEffect(() => {
    if (!import.meta.env.DEV) return;
    const target = window as typeof window & {
      __duelDebug?: {
        currentRound: () => DuelRound | null;
        deck: () => DuelRound[] | null;
      };
    };
    target.__duelDebug = {
      currentRound: () => roundRef.current,
      deck: () => hostRuntimeRef.current?.deck ?? null,
    };
    return () => {
      delete target.__duelDebug;
    };
  }, []);

  useEffect(
    () => () => {
      if (graceTimerRef.current !== null) window.clearTimeout(graceTimerRef.current);
      if (nextTimerRef.current !== null) window.clearTimeout(nextTimerRef.current);
      const current = roomRef.current;
      roomRef.current = null;
      if (current) {
        try {
          current.close();
        } catch {
          /* ignorar */
        }
      }
    },
    [],
  );

  const inviteUrl = useMemo(() => {
    if (!roomCode || typeof window === 'undefined') return '';
    return `${window.location.origin}${window.location.pathname}#/duelo?codigo=${roomCode}`;
  }, [roomCode]);

  const isHost = role === 'host';
  const myDisplayName = isHost ? hostName : guestName;
  const rivalDisplayName = isHost ? guestName : hostName;

  const phaseTimeRatio = round
    ? clamp(timeLeftMs / Math.max(1, round.timeLimitMs), 0, 1)
    : 0;
  const isLow = roundPhase === 'answering' && phaseTimeRatio <= 0.25;
  const completeRound = Boolean(round && round.kind === 'sopa' && round.sopaMode === 'completa');
  const rpsRound = Boolean(round && round.kind === 'rps');
  const boardWordsTotal =
    round && round.kind === 'sopa' && round.sopaMode === 'completa' ? round.words.length : 0;

  const ownOutcome = roundResult ? (isHost ? roundResult.host : roundResult.guest) : null;
  const otherOutcome = roundResult ? (isHost ? roundResult.guest : roundResult.host) : null;
  const countFoundWords = (outcome: PlayerRoundOutcome | null) =>
    outcome && Array.isArray(outcome.value) ? outcome.value.length : 0;
  const ownFoundWords = completeRound ? countFoundWords(ownOutcome) : 0;
  const otherFoundWords = completeRound ? countFoundWords(otherOutcome) : 0;
  const bothCorrect = Boolean(ownOutcome?.correct && otherOutcome?.correct);
  const neitherCorrect = !ownOutcome?.correct && !otherOutcome?.correct;
  const roundHeadline = rpsRound
    ? ownOutcome && otherOutcome
      ? ownOutcome.correct
        ? '¡Ganaste la ronda!'
        : otherOutcome.correct
          ? `Ronda para ${rivalDisplayName}`
          : '¡Empate!'
      : ''
    : completeRound
      ? ownOutcome && otherOutcome
        ? ownOutcome.points === otherOutcome.points
          ? ownFoundWords === 0
            ? 'Nadie encontró palabras'
            : '¡Empataron!'
          : ownOutcome.points > otherOutcome.points
            ? '¡Punto para vos!'
            : `Punto para ${rivalDisplayName}`
        : ''
      : bothCorrect
        ? '¡Los dos acertaron!'
        : ownOutcome?.correct
          ? '¡Punto para vos!'
          : otherOutcome?.correct
            ? `Punto para ${rivalDisplayName}`
            : 'Nadie acertó esta vez';
  const cardTone =
    roundPhase === 'result' && ownOutcome && otherOutcome
      ? rpsRound
        ? ownOutcome.correct
          ? 'is-ok'
          : otherOutcome.correct
            ? 'is-bad'
            : 'is-muted'
        : completeRound
          ? ownFoundWords > 0 && ownFoundWords >= otherFoundWords
            ? 'is-ok'
            : ownFoundWords > 0
              ? 'is-bad'
              : 'is-muted'
          : ownOutcome.correct
            ? 'is-ok'
            : ownOutcome.value !== null
              ? 'is-bad'
              : 'is-muted'
      : '';
  const showAnswerLine =
    !completeRound &&
    !bothCorrect &&
    Boolean(
      round &&
        (round.kind === 'quiz' ||
          round.kind === 'sopa' ||
          round.kind === 'crucigrama' ||
          round.kind === 'anagrama' ||
          round.kind === 'simon'),
    );
  const wrongLabel = (outcome: PlayerRoundOutcome) =>
    round?.kind === 'reflejo' && outcome.value === 0 ? 'salió antes de tiempo' : 'respuesta incorrecta';

  const summaryIWon = summary ? summary.winner === (isHost ? 'host' : 'guest') : false;
  const summaryDraw = summary?.winner === 'draw';

  return (
    <div className="page duel-page">
      <div className="container">
        {stage === 'menu' && (
          <>
            <header className="page-heading duel-heading">
              <span className="eyebrow">
                <Swords size={15} aria-hidden="true" /> Duelo Sinapsis · 2 jugadores
              </span>
              <h1>
                Desafiá a alguien <span className="gradient-text">en vivo</span>
              </h1>
              <p>
                Dos dispositivos, una partida: elegí el juego y la dificultad, y desafiá a tu rival
                en rondas simultáneas. Cada uno responde en su propia pantalla y suma puntos por
                acertar rápido.
              </p>
            </header>

            <section className="panel duel-menu">
              <div className="duel-name-field">
                <label htmlFor="duel-name">¿Cómo te llamás?</label>
                <input
                  id="duel-name"
                  className="duel-input"
                  value={playerName}
                  onChange={(event) => setPlayerName(event.target.value)}
                  placeholder="Tu nombre o apodo"
                  maxLength={MAX_PLAYER_NAME_LENGTH}
                  autoComplete="nickname"
                />
              </div>

              <div className="duel-setup-menu">
                <div className="duel-setup-menu__head">
                  <span className="duel-kicker">Para la sala que crees</span>
                  <p>Elegí a qué se juega y el nivel. Si te unís a una sala, jugás lo que eligió el anfitrión.</p>
                </div>
                <DuelSetupPicker
                  mode={mode}
                  difficulty={difficulty}
                  sopaTiming={sopaTiming}
                  onChange={handleSetupChange}
                />
              </div>

              {menuError && (
                <p className="duel-error" role="alert">
                  <CircleX size={17} aria-hidden="true" /> {menuError}
                </p>
              )}

              <div className="duel-menu__grid">
                <article className="duel-mode-card duel-mode-card--host">
                  <span className="duel-mode-card__icon" aria-hidden="true">
                    <Crown size={24} />
                  </span>
                  <span className="duel-kicker">Anfitrión</span>
                  <h2>Crear una sala</h2>
                  <p>Te damos un código de 4 letras para que tu rival se una desde su dispositivo.</p>
                  <button type="button" className="btn btn--primary btn--lg" onClick={startHosting}>
                    <Plus size={18} aria-hidden="true" /> Crear sala
                  </button>
                </article>

                <article className="duel-mode-card duel-mode-card--guest">
                  <span className="duel-mode-card__icon" aria-hidden="true">
                    <LogIn size={24} />
                  </span>
                  <span className="duel-kicker">Rival</span>
                  <h2>Unirse con código</h2>
                  <p>Escribí el código de 4 letras que te pasó quien creó la sala.</p>
                  <div className="duel-join-row">
                    <input
                      ref={joinInputRef}
                      className="duel-input duel-code-input"
                      value={joinCodeInput}
                      onChange={(event) => {
                        setJoinCodeInput(normalizeRoomCode(event.target.value));
                        setMenuError(null);
                      }}
                      onKeyDown={(event) => {
                        if (event.key === 'Enter') startJoining();
                      }}
                      placeholder="PATO"
                      maxLength={4}
                      autoCapitalize="characters"
                      autoComplete="off"
                      spellCheck={false}
                      aria-label="Código de sala de 4 letras"
                    />
                    <button type="button" className="btn btn--primary btn--lg" onClick={startJoining}>
                      <ArrowRight size={18} aria-hidden="true" /> Unirse
                    </button>
                  </div>
                </article>
              </div>

              <ul className="duel-menu__notes">
                <li>
                  <Wifi size={15} aria-hidden="true" />
                  <span>
                    Los dos dispositivos necesitan internet para encontrarse; si están en la misma
                    Wi-Fi, la partida viaja directo entre ustedes.
                  </span>
                </li>
                <li>
                  <Smartphone size={15} aria-hidden="true" />
                  <span>
                    Funciona en iPad, celular y computadora: cada jugador usa su propia pantalla.
                  </span>
                </li>
                <li>
                  <Zap size={15} aria-hidden="true" />
                  <span>
                    Rondas simultáneas según el juego y la dificultad: sopa de letras (por palabra
                    o tiempo completo), crucigrama, preguntados, piedra, papel o tijera, reflejo
                    verde, simón, palabras revueltas, tabla veloz, mente rápida o el mixto clásico.
                    Acierto = 100 pts + hasta 50 por rapidez.
                  </span>
                </li>
              </ul>
            </section>
          </>
        )}

        {stage === 'host-waiting' && (
          <section className="panel duel-lobby">
            <span className="eyebrow">
              <Crown size={15} aria-hidden="true" /> Sala de espera
            </span>
            <h1>{roomCode ? 'Tu sala está lista' : 'Creando sala…'}</h1>
            <p className="duel-lobby__lead">
              Pasale el código a tu rival o compartile el enlace. Cuando se una, empezá el duelo.
            </p>

            {!roomCode ? (
              <div className="duel-waiting" role="status" aria-live="polite">
                <LoaderCircle className="duel-spin" size={22} aria-hidden="true" /> Creando sala…
              </div>
            ) : (
              <>
                <div className="duel-code" aria-label={`Código de sala: ${roomCode}`}>
                  {roomCode.split('').map((letter, index) => (
                    <span key={index} className="duel-code__letter">
                      {letter}
                    </span>
                  ))}
                </div>

                <div className="duel-invite">
                  <input
                    className="duel-input duel-invite__url"
                    readOnly
                    value={inviteUrl}
                    onFocus={(event) => event.currentTarget.select()}
                    onClick={(event) => event.currentTarget.select()}
                    aria-label="Enlace para invitar a la sala"
                  />
                  <button type="button" className="btn btn--secondary" onClick={copyInvite}>
                    {copied ? (
                      <>
                        <Check size={17} aria-hidden="true" /> Enlace copiado
                      </>
                    ) : (
                      <>
                        <Copy size={17} aria-hidden="true" /> Copiar enlace
                      </>
                    )}
                  </button>
                </div>

                <div
                  className={`duel-status ${guestJoined ? 'is-ready' : ''}`}
                  role="status"
                  aria-live="polite"
                >
                  {guestJoined ? (
                    <>
                      <CircleCheck size={18} aria-hidden="true" /> ¡{guestName} se unió a la sala!
                    </>
                  ) : (
                    <>
                      <LoaderCircle className="duel-spin" size={18} aria-hidden="true" /> Esperando a
                      tu rival…
                    </>
                  )}
                </div>

                <div className="duel-lobby__setup">
                  <p className="duel-lobby__setup-line">
                    <Swords size={15} aria-hidden="true" />
                    Se juega a <strong>{DUEL_MODE_META[mode].name}</strong>
                    <span
                      className="duel-diff-tag"
                      style={{ color: DUEL_DIFFICULTY_META[difficulty].accent }}
                    >
                      {DUEL_DIFFICULTY_META[difficulty].label}
                    </span>
                  </p>
                  <p className="duel-lobby__setup-detail">
                    {describeDuelSetup(mode, difficulty, sopaTiming)}
                  </p>
                  <button
                    type="button"
                    className="duel-change-btn"
                    onClick={() => setLobbySetupOpen((open) => !open)}
                    aria-expanded={lobbySetupOpen}
                  >
                    {lobbySetupOpen ? 'Listo' : 'Cambiar juego o dificultad'}
                  </button>
                  {lobbySetupOpen && (
                    <div className="duel-lobby__picker">
                      <DuelSetupPicker
                        mode={mode}
                        difficulty={difficulty}
                        sopaTiming={sopaTiming}
                        onChange={handleSetupChange}
                      />
                    </div>
                  )}
                </div>

                <div className="duel-lobby__actions">
                  <button
                    type="button"
                    className="btn btn--primary btn--lg"
                    onClick={hostStartMatch}
                    disabled={!guestJoined}
                  >
                    <Swords size={18} aria-hidden="true" /> Empezar duelo
                  </button>
                  <button type="button" className="btn btn--ghost" onClick={() => resetToMenu()}>
                    Cancelar
                  </button>
                </div>
              </>
            )}

            {!roomCode && (
              <div className="duel-lobby__actions">
                <button type="button" className="btn btn--ghost" onClick={() => resetToMenu()}>
                  Cancelar
                </button>
              </div>
            )}
            <p className="duel-lobby__hint">
              Vos sos <strong>{hostName || 'Anfitrión'}</strong>. El rival ve el juego y la
              dificultad que elijas; gana quien sume más puntos al terminar las rondas.
            </p>
          </section>
        )}

        {stage === 'guest-connecting' && (
          <section className="panel duel-lobby">
            <span className="eyebrow">
              <LogIn size={15} aria-hidden="true" /> Unirse a una sala
            </span>
            <h1>Conectando con la sala {joinCodeInput || roomCode}…</h1>
            <div className="duel-waiting" role="status" aria-live="polite">
              <LoaderCircle className="duel-spin" size={22} aria-hidden="true" /> Buscando al
              anfitrión…
            </div>
            <div className="duel-lobby__actions">
              <button type="button" className="btn btn--ghost" onClick={() => resetToMenu()}>
                Cancelar
              </button>
            </div>
          </section>
        )}

        {stage === 'guest-waiting' && (
          <section className="panel duel-lobby">
            <span className="eyebrow">
              <Users size={15} aria-hidden="true" /> Sala {roomCode}
            </span>
            <h1>¡Conectado!</h1>
            <p className="duel-lobby__lead">
              Ya estás en la sala de <strong>{hostName}</strong>. Esperando que empiece el duelo…
            </p>
            <div className="duel-players-preview">
              <div className="duel-preview-player duel-preview-player--host">
                <span className="duel-kicker">Anfitrión</span>
                <strong>{hostName}</strong>
              </div>
              <span className="duel-scoreboard__vs" aria-hidden="true">
                VS
              </span>
              <div className="duel-preview-player duel-preview-player--guest">
                <span className="duel-kicker">Vos</span>
                <strong>{guestName}</strong>
              </div>
            </div>
            <div className="duel-lobby__setup">
              <p className="duel-lobby__setup-line">
                <Swords size={15} aria-hidden="true" />
                Se juega a <strong>{DUEL_MODE_META[mode].name}</strong>
                <span
                  className="duel-diff-tag"
                  style={{ color: DUEL_DIFFICULTY_META[difficulty].accent }}
                >
                  {DUEL_DIFFICULTY_META[difficulty].label}
                </span>
              </p>
              <p className="duel-lobby__setup-detail">
                {describeDuelSetup(mode, difficulty, sopaTiming)}
              </p>
            </div>
            <div className="duel-waiting" role="status" aria-live="polite">
              <LoaderCircle className="duel-spin" size={20} aria-hidden="true" /> Esperando que{' '}
              {hostName} toque «Empezar duelo»…
            </div>
            <div className="duel-lobby__actions">
              <button type="button" className="btn btn--ghost" onClick={() => resetToMenu()}>
                Salir
              </button>
            </div>
          </section>
        )}

        {stage === 'match' && round && (
          <section
            className="duel-arena"
            style={{ '--round-accent': round.accent } as CSSProperties}
          >
            <div className="duel-arena__top">
              <div className="duel-round-info">
                <span className="duel-kicker">
                  {completeRound
                    ? round.eyebrow
                    : `Ronda ${round.id} de ${totalRounds} · ${round.eyebrow}`}
                </span>
                <h1>{round.title}</h1>
              </div>
              {!completeRound && (
                <div className="duel-progress" aria-hidden="true">
                  {Array.from({ length: totalRounds }, (_, index) => (
                    <i
                      key={index}
                      className={
                        index + 1 < round.id
                          ? 'is-done'
                          : index + 1 === round.id
                            ? 'is-current'
                            : ''
                      }
                    />
                  ))}
                </div>
              )}
              <button
                type="button"
                className="duel-exit"
                onClick={() => resetToMenu()}
                aria-label="Salir de la partida"
              >
                <X size={16} aria-hidden="true" /> Salir
              </button>
            </div>

            <div className="duel-scoreboard" aria-label="Marcador">
              <div className={`duel-score duel-score--host ${isHost ? 'is-me' : ''}`}>
                <span className="duel-score__tag">{isHost ? 'Vos' : 'Rival'}</span>
                <span className="duel-score__name">{hostName || 'Anfitrión'}</span>
                <strong>{hostScore}</strong>
              </div>
              <span className="duel-scoreboard__vs" aria-hidden="true">
                VS
              </span>
              <div className={`duel-score duel-score--guest ${!isHost ? 'is-me' : ''}`}>
                <span className="duel-score__tag">{!isHost ? 'Vos' : 'Rival'}</span>
                <span className="duel-score__name">{guestName || 'Rival'}</span>
                <strong>{guestScore}</strong>
              </div>
            </div>

            {roundPhase === 'reveal' ? (
              <div className="duel-hud duel-hud--reveal">
                <span className="duel-kicker">
                  {round.kind === 'simon'
                    ? 'Mirá la secuencia: el tiempo empieza cuando termine'
                    : 'Memorizá: el tiempo empieza cuando desaparezca'}
                </span>
                <div className="timer-bar" aria-hidden="true">
                  <div className="timer-bar__fill" style={{ width: '100%' }} />
                </div>
              </div>
            ) : roundPhase === 'result' ? null : (
              <div className="duel-hud">
                <div className={`duel-time ${isLow ? 'is-low' : ''}`}>
                  <Clock size={15} aria-hidden="true" />
                  <strong>{completeRound ? formatClock(timeLeftMs) : formatSeconds(timeLeftMs)}</strong>
                </div>
                <div
                  className={`timer-bar ${isLow ? 'is-low' : ''}`}
                  role="progressbar"
                  aria-label="Tiempo restante de la ronda"
                  aria-valuemin={0}
                  aria-valuemax={round.timeLimitMs}
                  aria-valuenow={Math.round(timeLeftMs)}
                >
                  <div className="timer-bar__fill" style={{ width: `${phaseTimeRatio * 100}%` }} />
                </div>
              </div>
            )}

            <div
              className={`duel-card ${cardTone}`}
            >
              {roundPhase !== 'reveal' && (
                <h2 className={`duel-prompt duel-prompt--${round.kind}`}>{round.prompt}</h2>
              )}
              <DuelQuestion
                key={round.id}
                round={round}
                phase={roundPhase}
                value={mySelected}
                foundCells={sopaSolved.cells}
                foundWordIds={sopaSolved.wordIds}
                rivalValue={otherOutcome?.value ?? null}
                rivalName={rivalDisplayName}
                onProgress={(wordIds) => {
                  sopaProgressRef.current = wordIds;
                }}
                onAnswer={handleValueAnswer}
                onRevealDone={handleRevealDone}
              />
            </div>

            <div className="duel-status-area" aria-live="polite">
              {roundPhase === 'answering' && (
                <p className="duel-hint">
                  {round.kind === 'quiz' &&
                    'Respondé con las opciones o las teclas 1–4. Cuanto más rápido, más puntos.'}
                  {round.kind === 'sopa' &&
                    (round.sopaMode === 'completa'
                      ? 'Arrastrá el dedo o el mouse de la primera a la última letra. Encontrá todas las palabras que puedas antes de que se acabe el tiempo: cada una suma 100 pts.'
                      : 'Arrastrá el dedo o el mouse de la primera a la última letra. También podés tocar la primera letra y después la última.')}
                  {round.kind === 'crucigrama' &&
                    'Escribí las letras que faltan. La palabra se envía sola cuando está bien o tocá «Responder».'}
                  {round.kind === 'rps' &&
                    'Elegí tu jugada con clic, toque o teclas 1–3 (o A–C). Se revela cuando ambos eligen; quien vence suma 100 pts + hasta 50 por rapidez.'}
                  {round.kind === 'reflejo' &&
                    'Esperá a que el panel se ponga verde y tocalo lo más rápido posible. Si tocás antes, perdés la ronda.'}
                  {round.kind === 'simon' &&
                    'Repetí la secuencia tocando los paneles en orden (o con las teclas 1–4 / 1–6). Si te equivocás, se termina tu ronda.'}
                  {round.kind === 'anagrama' &&
                    'Tocá las letras para armar la palabra de la pista. Tocá «Borrar» o la tecla Retroceso para deshacer; también podés escribir con el teclado.'}
                  {round.kind === 'tabla' &&
                    'Tocá los números en orden lo más rápido posible. Si te equivocás, seguí con el número que corresponde.'}
                </p>
              )}

              {roundPhase === 'waiting' && (
                <p className="duel-waiting-line">
                  <LoaderCircle className="duel-spin" size={17} aria-hidden="true" />{' '}
                  {mySelected === null ? 'Se acabó tu tiempo. ' : 'Respuesta enviada. '}
                  Esperando a {rivalDisplayName}…
                </p>
              )}

              {roundPhase === 'result' && roundResult && ownOutcome && otherOutcome && (
                <div className={`duel-result-banner ${cardTone}`}>
                  <strong className="duel-result-banner__title">{roundHeadline}</strong>
                  <div className="duel-result-banner__rows">
                    {rpsRound ? (
                      <>
                        <span>
                          <b>Vos:</b> {rpsChoiceLabel(ownOutcome.value)}
                          {ownOutcome.correct ? ` · +${ownOutcome.points} pts` : ''}
                        </span>
                        <span>
                          <b>{rivalDisplayName}:</b> {rpsChoiceLabel(otherOutcome.value)}
                          {otherOutcome.correct ? ` · +${otherOutcome.points} pts` : ''}
                        </span>
                      </>
                    ) : completeRound ? (
                      <>
                        <span>
                          <b>Vos:</b> {ownFoundWords} de {boardWordsTotal} palabras
                          {ownOutcome.points > 0
                            ? ` · +${ownOutcome.points} pts${
                                ownOutcome.correct ? ` en ${formatClock(ownOutcome.ms)}` : ''
                              }`
                            : ''}
                        </span>
                        <span>
                          <b>{rivalDisplayName}:</b> {otherFoundWords} de {boardWordsTotal} palabras
                          {otherOutcome.points > 0
                            ? ` · +${otherOutcome.points} pts${
                                otherOutcome.correct ? ` en ${formatClock(otherOutcome.ms)}` : ''
                              }`
                            : ''}
                        </span>
                      </>
                    ) : (
                      <>
                        <span>
                          <b>Vos:</b>{' '}
                          {ownOutcome.correct
                            ? `+${ownOutcome.points} pts en ${formatSeconds(ownOutcome.ms)}`
                            : ownOutcome.value === null
                              ? 'sin respuesta'
                              : wrongLabel(ownOutcome)}
                        </span>
                        <span>
                          <b>{rivalDisplayName}:</b>{' '}
                          {otherOutcome.correct
                            ? `+${otherOutcome.points} pts en ${formatSeconds(otherOutcome.ms)}`
                            : otherOutcome.value === null
                              ? 'sin respuesta'
                              : wrongLabel(otherOutcome)}
                        </span>
                      </>
                    )}
                  </div>
                  {showAnswerLine && (
                    <p className="duel-result-banner__answer">
                      {round.kind === 'quiz' ? (
                        <>
                          {neitherCorrect ? 'La respuesta correcta era ' : 'La respuesta era '}
                          <strong>{round.options[round.answer]}</strong>.
                        </>
                      ) : round.kind === 'simon' ? (
                        <>
                          La secuencia era{' '}
                          <strong>{round.sequence.map((pad) => pad + 1).join(' · ')}</strong>.
                        </>
                      ) : (
                        <>
                          La palabra era{' '}
                          <strong>
                            {round.kind === 'sopa' && round.sopaMode === 'palabra'
                              ? round.targetWord
                              : round.kind === 'crucigrama' || round.kind === 'anagrama'
                                ? round.answerWord
                                : ''}
                          </strong>
                          .
                        </>
                      )}
                    </p>
                  )}
                  <small>
                    {round.id >= totalRounds
                      ? isHost
                        ? 'Calculando el resultado final…'
                        : 'Esperando el resultado final…'
                      : isHost
                        ? 'Siguiente ronda en un instante…'
                        : 'Esperando la próxima ronda…'}
                  </small>
                </div>
              )}
            </div>
          </section>
        )}

        {stage === 'summary' && summary && (
          <section className="panel duel-summary">
            <span className="eyebrow">
              <Trophy size={15} aria-hidden="true" /> Duelo terminado
            </span>
            <h1>
              {summaryDraw ? '¡Empate!' : summaryIWon ? (
                <>
                  ¡Ganaste, <span className="gradient-text">{myDisplayName}</span>!
                </>
              ) : (
                <>Ganó {rivalDisplayName}</>
              )}
            </h1>
            <p className="duel-summary__lead">
              {summaryDraw
                ? 'Quedaron igualados en puntos y aciertos. La revancha lo decide todo.'
                : summaryIWon
                  ? 'Más rápido y más preciso: te llevaste el duelo.'
                  : 'La próxima es tuya: pedí la revancha y ajustá la estrategia.'}
            </p>
            <p className="duel-summary__config">
              <span>{DUEL_MODE_META[mode].name}</span>
              <span>{DUEL_DIFFICULTY_META[difficulty].label}</span>
              {mode === 'sopa' && <span>{SOPA_TIMING_META[sopaTiming].label}</span>}
              <span>
                {summary.rounds} {summary.rounds === 1 ? 'ronda' : 'rondas'}
              </span>
            </p>

            <div className="duel-summary__scores">
              <div
                className={`duel-final-card duel-final-card--host ${
                  summary.winner === 'host' ? 'is-winner' : ''
                } ${isHost ? 'is-me' : ''}`}
              >
                {summary.winner === 'host' && (
                  <Crown className="duel-final-card__crown" size={22} aria-hidden="true" />
                )}
                <span className="duel-score__tag">{isHost ? 'Vos' : 'Rival'}</span>
                <strong className="duel-final-card__name">{summary.hostName}</strong>
                <span className="duel-final-card__score">
                  {summary.hostScore} <small>pts</small>
                </span>
                <span className="duel-final-card__correct">
                  {summary.totalWords !== undefined
                    ? `${summary.hostWords ?? 0} de ${summary.totalWords} palabras`
                    : `${summary.hostCorrect} de ${summary.rounds} aciertos`}
                </span>
              </div>

              <span className="duel-scoreboard__vs" aria-hidden="true">
                VS
              </span>

              <div
                className={`duel-final-card duel-final-card--guest ${
                  summary.winner === 'guest' ? 'is-winner' : ''
                } ${!isHost ? 'is-me' : ''}`}
              >
                {summary.winner === 'guest' && (
                  <Crown className="duel-final-card__crown" size={22} aria-hidden="true" />
                )}
                <span className="duel-score__tag">{!isHost ? 'Vos' : 'Rival'}</span>
                <strong className="duel-final-card__name">{summary.guestName}</strong>
                <span className="duel-final-card__score">
                  {summary.guestScore} <small>pts</small>
                </span>
                <span className="duel-final-card__correct">
                  {summary.totalWords !== undefined
                    ? `${summary.guestWords ?? 0} de ${summary.totalWords} palabras`
                    : `${summary.guestCorrect} de ${summary.rounds} aciertos`}
                </span>
              </div>
            </div>

            {isHost && rematchRequested && (
              <p className="duel-rematch-note" role="status">
                <Sparkles size={16} aria-hidden="true" /> {summary.guestName} quiere la revancha.
              </p>
            )}

            <div className="duel-summary__actions">
              {isHost ? (
                <>
                  <button type="button" className="btn btn--primary btn--lg" onClick={hostStartMatch}>
                    <RotateCcw size={18} aria-hidden="true" /> Revancha
                  </button>
                  <button type="button" className="btn btn--ghost" onClick={() => resetToMenu()}>
                    <ArrowLeft size={17} aria-hidden="true" /> Salir
                  </button>
                </>
              ) : (
                <>
                  <button
                    type="button"
                    className="btn btn--primary btn--lg"
                    onClick={requestRematch}
                    disabled={guestRematchSent}
                  >
                    {guestRematchSent ? (
                      <>
                        <Check size={18} aria-hidden="true" /> Revancha pedida
                      </>
                    ) : (
                      <>
                        <RotateCcw size={18} aria-hidden="true" /> Pedir revancha
                      </>
                    )}
                  </button>
                  <button type="button" className="btn btn--ghost" onClick={() => resetToMenu()}>
                    <ArrowLeft size={17} aria-hidden="true" /> Salir
                  </button>
                </>
              )}
            </div>
            <p className="duel-summary__hint">
              {isHost
                ? 'Si tocás Revancha, tu rival recibe una partida nueva con otras rondas.'
                : guestRematchSent
                  ? `Le avisamos a ${hostName} que querés jugar otra.`
                  : 'La revancha la inicia el anfitrión.'}
            </p>
          </section>
        )}

        {stage === 'menu' && (
          <p className="duel-back-row">
            <button
              type="button"
              className="duel-back-link"
              onClick={() => navigate('/')}
            >
              <ArrowLeft size={16} aria-hidden="true" /> Volver a la portada
            </button>
          </p>
        )}
      </div>

      {notice && (
        <div
          className="duel-notice-backdrop"
          role="alertdialog"
          aria-modal="true"
          aria-labelledby="duel-notice-title"
        >
          <div className="duel-notice">
            <span className="duel-notice__icon" aria-hidden="true">
              <WifiOff size={26} />
            </span>
            <h2 id="duel-notice-title">{notice.title}</h2>
            <p>{notice.text}</p>
            <button type="button" className="btn btn--primary btn--lg" onClick={() => resetToMenu()}>
              <ArrowLeft size={18} aria-hidden="true" /> Volver al inicio
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
