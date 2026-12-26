import type { DataConnection, Peer as PeerInstance } from 'peerjs';
import {
  cleanPlayerName,
  duelRoundCount,
  generateRoomCode,
  isDuelDifficulty,
  isDuelMode,
  isSopaTiming,
  isValidRoomCode,
  normalizeRoomCode,
  roomPeerId,
  type DuelSetup,
  type HostToGuest,
  type HostWelcome,
  type GuestHello,
  type GuestToHost,
} from './logic';

type PeerConstructor = typeof import('peerjs').default;

let peerLoader: Promise<PeerConstructor> | null = null;

/** Carga PeerJS bajo demanda: el resto de la app no paga su peso hasta que se juega un duelo. */
function loadPeer(): Promise<PeerConstructor> {
  if (!peerLoader) {
    peerLoader = import('peerjs')
      .then((module) => {
        const ctor = (module.default ?? (module as unknown as { Peer?: PeerConstructor }).Peer) as
          | PeerConstructor
          | undefined;
        if (typeof ctor !== 'function') throw new Error('PeerJS no está disponible');
        return ctor;
      })
      .catch((error) => {
        peerLoader = null;
        throw error;
      });
  }
  return peerLoader;
}

export function describePeerError(type?: string): string {
  switch (type) {
    case 'peer-unavailable':
      return 'No encontramos una sala con ese código. Revisá que el anfitrión siga esperando en la pantalla.';
    case 'unavailable-id':
      return 'Ese código de sala ya está en uso. Intentá crear la sala de nuevo.';
    case 'network':
    case 'server-error':
    case 'socket-error':
    case 'socket-closed':
    case 'ssl-unavailable':
    case 'disconnected':
      return 'No hay conexión con el servicio de salas. Revisá tu conexión a internet e intentá de nuevo.';
    case 'browser-incompatible':
    case 'webrtc':
      return 'Este navegador no permite conexiones entre dispositivos. Probá con Chrome, Edge o Safari actualizados.';
    case 'invalid-id':
    case 'invalid-key':
      return 'No se pudo iniciar la sala. Intentá de nuevo.';
    default:
      return 'No se pudo conectar la sala. Intentá de nuevo.';
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

/* ==========================================================================
   Anfitrión
   ========================================================================== */

export interface HostRoomCallbacks {
  /** La sala ya está publicada y acepta un rival. */
  onReady: (code: string) => void;
  /** El rival se conectó y se presentó. */
  onGuestJoined: (name: string) => void;
  /** Mensajes del rival durante la partida (respuestas y pedidos de revancha). */
  onGuestMessage: (message: Exclude<GuestToHost, GuestHello>) => void;
  /** El rival cerró la conexión. */
  onGuestLeft: () => void;
  /** Error antes de que la sala quede lista. */
  onError: (message: string) => void;
}

export interface HostRoom {
  send: (message: HostToGuest) => void;
  close: () => void;
}

const MAX_CODE_ATTEMPTS = 6;

export function createHostRoom(
  hostName: string,
  getSetup: () => DuelSetup,
  callbacks: HostRoomCallbacks,
): HostRoom {
  let destroyed = false;
  let peer: PeerInstance | null = null;
  let connection: DataConnection | null = null;
  let ready = false;
  let guestJoined = false;
  let currentCode: string | null = null;
  let codeAttempts = 0;
  let connectHandler: ((conn: DataConnection) => void) | null = null;

  const cleanupPeer = () => {
    if (!peer) return;
    const current = peer;
    peer = null;
    try {
      if (connectHandler) current.off('connection', connectHandler);
      current.destroy();
    } catch {
      /* La sala ya estaba cerrada. */
    }
  };

  const startWithNewCode = () => {
    if (destroyed) return;
    codeAttempts += 1;
    let code = generateRoomCode();
    // Se evita repetir el último código si el identificador estaba ocupado.
    for (let guard = 0; guard < 5 && code === currentCode; guard += 1) {
      code = generateRoomCode();
    }

    loadPeer()
      .then((PeerCtor) => {
        if (destroyed) return;
        cleanupPeer();
        currentCode = code;
        const instance = new PeerCtor(roomPeerId(code), { debug: 0 });
        peer = instance;

        instance.on('open', () => {
          if (destroyed || peer !== instance) return;
          ready = true;
          callbacks.onReady(code);
        });

        const handleConnection = (conn: DataConnection) => {
          if (destroyed || guestJoined || connection) {
            try {
              conn.close();
            } catch {
              /* ignorar */
            }
            return;
          }
          connection = conn;

          conn.on('data', (raw: unknown) => {
            if (destroyed || connection !== conn || !isRecord(raw)) return;
            if (!guestJoined) {
              if (raw.type !== 'hello' || typeof raw.name !== 'string') return;
              const guestName = cleanPlayerName(raw.name, 'Rival');
              guestJoined = true;
              const setup = getSetup();
              const welcome: HostWelcome = {
                type: 'welcome',
                hostName: cleanPlayerName(hostName, 'Anfitrión'),
                totalRounds: duelRoundCount(setup.mode, setup.difficulty, setup.sopaTiming),
                mode: setup.mode,
                difficulty: setup.difficulty,
                sopaTiming: setup.sopaTiming,
              };
              try {
                conn.send(welcome);
              } catch {
                /* la conexión se cerró mientras se enviaba */
              }
              callbacks.onGuestJoined(guestName);
              return;
            }
            const message = raw as unknown as GuestToHost;
            if (message.type === 'answer' || message.type === 'rematch-request') {
              callbacks.onGuestMessage(message);
            }
          });

          conn.on('close', () => {
            if (destroyed || connection !== conn) return;
            connection = null;
            if (guestJoined) {
              guestJoined = false;
              callbacks.onGuestLeft();
            }
          });

          conn.on('error', () => {
            if (destroyed || connection !== conn) return;
            connection = null;
            if (guestJoined) {
              guestJoined = false;
              callbacks.onGuestLeft();
            }
          });
        };

        connectHandler = handleConnection;
        instance.on('connection', handleConnection);

        instance.on('error', (error: { type?: string }) => {
          if (destroyed || peer !== instance) return;
          if (!ready && error?.type === 'unavailable-id' && codeAttempts < MAX_CODE_ATTEMPTS) {
            cleanupPeer();
            startWithNewCode();
            return;
          }
          if (!ready) {
            callbacks.onError(describePeerError(error?.type));
            cleanupPeer();
            return;
          }
          if (!guestJoined) callbacks.onError(describePeerError(error?.type));
        });
      })
      .catch(() => {
        if (!destroyed) callbacks.onError(describePeerError());
      });
  };

  startWithNewCode();

  return {
    send(message: HostToGuest) {
      if (destroyed || !connection) return;
      try {
        connection.send(message);
      } catch {
        /* Si la conexión se cortó, el evento close se encarga de avisar. */
      }
    },
    close() {
      if (destroyed) return;
      destroyed = true;
      const conn = connection;
      connection = null;
      guestJoined = false;
      if (conn) {
        try {
          conn.close();
        } catch {
          /* ignorar */
        }
      }
      cleanupPeer();
    },
  };
}

/* ==========================================================================
   Invitado
   ========================================================================== */

export interface GuestRoomCallbacks {
  /** El anfitrión respondió y la conexión está lista; incluye el juego y la dificultad elegidos. */
  onConnected: (hostName: string, setup: DuelSetup) => void;
  /** Mensajes del anfitrión: cambios de configuración, inicio, ronda, resultado y fin de partida. */
  onMessage: (message: Exclude<HostToGuest, HostWelcome>) => void;
  /** Se perdió la conexión con el anfitrión. */
  onLeft: () => void;
  /** No se pudo establecer la conexión. */
  onError: (message: string) => void;
}

export interface GuestRoom {
  send: (message: GuestToHost) => void;
  close: () => void;
}

const GUEST_CONNECT_TIMEOUT_MS = 16_000;

export function joinHostRoom(
  codeInput: string,
  guestName: string,
  callbacks: GuestRoomCallbacks,
): GuestRoom {
  const code = normalizeRoomCode(codeInput);
  let destroyed = false;
  let peer: PeerInstance | null = null;
  let connection: DataConnection | null = null;
  let connected = false;
  let failed = false;
  let timeoutId: number | null = null;

  const cleanup = () => {
    if (timeoutId !== null) {
      window.clearTimeout(timeoutId);
      timeoutId = null;
    }
    const conn = connection;
    connection = null;
    if (conn) {
      try {
        conn.close();
      } catch {
        /* ignorar */
      }
    }
    const current = peer;
    peer = null;
    if (current) {
      try {
        current.destroy();
      } catch {
        /* ignorar */
      }
    }
  };

  const failWith = (message: string) => {
    if (destroyed || failed || connected) return;
    failed = true;
    cleanup();
    callbacks.onError(message);
  };

  if (!isValidRoomCode(code)) {
    // Se informa de forma asíncrona para que la UI siempre reciba la respuesta por callback.
    window.setTimeout(() => callbacks.onError('El código de sala tiene que tener 4 letras.'), 0);
    return {
      send() {},
      close() {
        destroyed = true;
      },
    };
  }

  loadPeer()
    .then((PeerCtor) => {
      if (destroyed) return;
      const instance = new PeerCtor({ debug: 0 });
      peer = instance;

      timeoutId = window.setTimeout(() => {
        timeoutId = null;
        failWith(
          'La conexión tardó demasiado. Revisá el código y que el anfitrión siga esperando en la pantalla.',
        );
      }, GUEST_CONNECT_TIMEOUT_MS);

      instance.on('open', () => {
        if (destroyed || failed || peer !== instance) return;
        const conn = instance.connect(roomPeerId(code), { reliable: true });
        connection = conn;

        conn.on('open', () => {
          if (destroyed || failed || connection !== conn) return;
          const hello: GuestHello = {
            type: 'hello',
            name: cleanPlayerName(guestName, 'Rival'),
          };
          try {
            conn.send(hello);
          } catch {
            failWith('No se pudo enviar la presentación a la sala. Intentá de nuevo.');
          }
        });

        conn.on('data', (raw: unknown) => {
          if (destroyed || failed || connection !== conn || !isRecord(raw)) return;
          if (!connected) {
            if (raw.type !== 'welcome') return;
            const hostName = cleanPlayerName(
              typeof raw.hostName === 'string' ? raw.hostName : 'Anfitrión',
              'Anfitrión',
            );
            const setup: DuelSetup = {
              mode: isDuelMode(raw.mode) ? raw.mode : 'mixto',
              difficulty: isDuelDifficulty(raw.difficulty) ? raw.difficulty : 'normal',
              sopaTiming: isSopaTiming(raw.sopaTiming) ? raw.sopaTiming : 'palabra',
            };
            connected = true;
            if (timeoutId !== null) {
              window.clearTimeout(timeoutId);
              timeoutId = null;
            }
            callbacks.onConnected(hostName, setup);
            return;
          }
          const message = raw as unknown as HostToGuest;
          if (
            message.type === 'config' ||
            message.type === 'start' ||
            message.type === 'round' ||
            message.type === 'round-result' ||
            message.type === 'match-end'
          ) {
            callbacks.onMessage(message);
          }
        });

        conn.on('close', () => {
          if (destroyed || connection !== conn) return;
          connection = null;
          if (!connected) {
            failWith('No se pudo entrar a la sala. Verificá el código e intentá de nuevo.');
          } else {
            callbacks.onLeft();
          }
        });

        conn.on('error', () => {
          if (destroyed || connection !== conn) return;
          if (!connected) {
            failWith('No se pudo conectar con la sala. Verificá el código e intentá de nuevo.');
          }
        });
      });

      instance.on('error', (error: { type?: string }) => {
        if (destroyed || failed || peer !== instance) return;
        if (connected) {
          callbacks.onLeft();
          return;
        }
        failWith(describePeerError(error?.type));
      });
    })
    .catch(() => {
      failWith('No se pudo cargar el servicio de salas. Revisá tu conexión a internet e intentá de nuevo.');
    });

  return {
    send(message: GuestToHost) {
      if (destroyed || !connection) return;
      try {
        connection.send(message);
      } catch {
        /* Si la conexión se cortó, el evento close se encarga de avisar. */
      }
    },
    close() {
      if (destroyed) return;
      destroyed = true;
      cleanup();
    },
  };
}
