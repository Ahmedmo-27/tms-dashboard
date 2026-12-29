import type { Socket } from "socket.io-client";
import { getClientToken } from "./client-token";

/** Which part of the day a scan changed. Missing on events that may change anything. */
export interface ScanEventScope {
  scope?: "class" | "attendance";
  scid?: string;
  locationId?: string;
}

export interface FailedScanPayload extends ScanEventScope {
  code: string;
  member: string;
  message: string;
}

/**
 * REST clients may use NEXT_PUBLIC_TMS_API_URL with an `/api` suffix, but
 * Socket.io is served from the HTTP server root — strip the suffix for sockets.
 */
export function getSocketServerUrl(): string {
  const apiUrl = process.env.NEXT_PUBLIC_TMS_API_URL;
  if (!apiUrl) {
    throw new Error("NEXT_PUBLIC_TMS_API_URL environment variable is not set");
  }
  return apiUrl.replace(/\/api\/?$/, "");
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Handler = (...args: any[]) => void;

/** What a screen can do with the live connection. */
export interface TmsSocket {
  readonly connected: boolean;
  on(event: string, handler: Handler): void;
  off(event: string, handler?: Handler): void;
  emit(event: string, ...args: unknown[]): void;
  /** Drops this screen's handlers; the connection closes with its last user. */
  disconnect(): void;
}

interface SharedConnection {
  users: number;
  closed: boolean;
  socket: Socket | null;
  ready: Promise<Socket | null>;
}

let shared: SharedConnection | null = null;

function openConnection(authToken?: string | null): SharedConnection {
  const url = getSocketServerUrl();
  const connection: SharedConnection = { users: 0, closed: false, socket: null, ready: Promise.resolve(null) };
  // Loaded on demand so pages do not wait for the library before they appear.
  connection.ready = import("socket.io-client")
    .then(({ io }) => {
      if (connection.closed) return null;
      connection.socket = io(url, {
        transports: ["websocket", "polling"],
        reconnection: true,
        // One connection serves the tab all day, so it must outlast an outage.
        reconnectionAttempts: Infinity,
        auth: (send) => {
          Promise.resolve(authToken || getClientToken())
            .catch(() => null)
            .then((token) => send(token ? { token } : {}));
        },
      });
      return connection.socket;
    })
    .catch((error) => {
      console.error("Live updates unavailable:", error);
      if (shared === connection) shared = null;
      return null;
    });
  return connection;
}

/**
 * Join the tab's live connection. Every caller shares one, and each gets its own
 * handle: `disconnect()` only ends that caller's part. A "connect" handler added
 * after the connection is up runs right away.
 */
export function createTmsSocket(authToken?: string | null): TmsSocket {
  const connection = (shared ??= openConnection(authToken));
  connection.users += 1;
  const handlers: [string, Handler][] = [];
  let released = false;
  let attached = false;

  const attach = (socket: Socket, event: string, handler: Handler) => {
    socket.on(event, handler);
    if (event === "connect" && socket.connected) handler();
  };

  void connection.ready.then((socket) => {
    if (!socket || released) return;
    attached = true;
    handlers.forEach(([event, handler]) => attach(socket, event, handler));
  });

  return {
    get connected() {
      return !released && Boolean(connection.socket?.connected);
    },
    on(event, handler) {
      if (released) return;
      handlers.push([event, handler]);
      if (attached && connection.socket) attach(connection.socket, event, handler);
    },
    off(event, handler) {
      for (let i = handlers.length - 1; i >= 0; i--) {
        const [name, fn] = handlers[i];
        if (name !== event || (handler && fn !== handler)) continue;
        connection.socket?.off(name, fn);
        handlers.splice(i, 1);
      }
    },
    emit(event, ...args) {
      if (!released) connection.socket?.emit(event, ...args);
    },
    disconnect() {
      if (released) return;
      released = true;
      handlers.forEach(([event, handler]) => connection.socket?.off(event, handler));
      handlers.length = 0;
      connection.users -= 1;
      if (connection.users > 0) return;
      connection.closed = true;
      connection.socket?.disconnect();
      if (shared === connection) shared = null;
    },
  };
}

export function formatFailedScanToast(payload: FailedScanPayload): string {
  const member = payload.member?.trim() || "Member";
  const message = payload.message?.trim() || payload.code || "Scan failed";
  return `${member}: ${message}`;
}
