import { io, type Socket } from 'socket.io-client';

import { env } from '@/config/env';
import { STORAGE_KEYS } from '@/constants/config';
import { secureStorage } from '@/services/storage/secureStorage';

type Handler = (payload: never) => void;

let socket: Socket | null = null;

/**
 * Feature listeners (request events etc.). Kept here, not on the socket, so they
 * survive disconnect → connect (logout/login, app restart of the socket).
 */
const listeners = new Map<string, Set<Handler>>();

function attach(s: Socket, event: string, handler: Handler) {
  s.on(event, handler as (...args: unknown[]) => void);
}

export const socketClient = {
  connect(): Socket {
    if (socket) return socket;

    socket = io(env.apiUrl, {
      transports: ['websocket'],
      reconnection: true,
      reconnectionDelay: 1000,
      reconnectionDelayMax: 10000,
      // Callback form: re-reads the token on every (re)connect attempt.
      auth: (cb) => {
        secureStorage.getItem(STORAGE_KEYS.accessToken).then((token) => cb({ token }));
      },
    });

    listeners.forEach((set, event) => set.forEach((h) => attach(socket!, event, h)));
    return socket;
  },

  /** Subscribe to a server event. Works before connect(). Returns an unsubscribe fn. */
  on<T>(event: string, handler: (payload: T) => void): () => void {
    const h = handler as Handler;
    if (!listeners.has(event)) listeners.set(event, new Set());
    listeners.get(event)!.add(h);
    if (socket) attach(socket, event, h);
    return () => {
      listeners.get(event)?.delete(h);
      socket?.off(event, h as (...args: unknown[]) => void);
    };
  },

  emit(event: string, payload: unknown): boolean {
    if (!socket?.connected) return false;
    socket.emit(event, payload);
    return true;
  },

  /**
   * Emit and wait for the server's acknowledgement. Resolves null when the socket
   * is offline or the server didn't answer within `timeoutMs`.
   */
  async emitWithAck<T>(event: string, payload: unknown, timeoutMs = 8_000): Promise<T | null> {
    if (!socket?.connected) return null;
    try {
      return (await socket.timeout(timeoutMs).emitWithAck(event, payload)) as T;
    } catch {
      return null;
    }
  },

  isConnected(): boolean {
    return !!socket?.connected;
  },

  /**
   * Emit, connecting first if needed. Used by the background location task,
   * which can run while the app is closed and no socket is open yet.
   * Resolves false if the socket couldn't connect within `timeoutMs`.
   */
  async emitWhenConnected(event: string, payload: unknown, timeoutMs = 10_000): Promise<boolean> {
    const s = socketClient.connect();
    if (s.connected) {
      s.emit(event, payload);
      return true;
    }
    return new Promise((resolve) => {
      const done = (ok: boolean) => {
        clearTimeout(timer);
        s.off('connect', onConnect);
        resolve(ok);
      };
      const onConnect = () => {
        s.emit(event, payload);
        done(true);
      };
      const timer = setTimeout(() => done(false), timeoutMs);
      s.on('connect', onConnect);
    });
  },

  disconnect(): void {
    socket?.removeAllListeners();
    socket?.disconnect();
    socket = null;
  },
};
