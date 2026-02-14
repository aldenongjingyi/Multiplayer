import type { ClientMessage, ServerMessage } from "./types";

type MessageHandler = (msg: ServerMessage) => void;

const WS_URL =
  typeof window !== "undefined"
    ? `ws://${window.location.hostname}:3001`
    : "ws://localhost:3001";

let ws: WebSocket | null = null;
let listeners: Set<MessageHandler> = new Set();
let connectResolve: (() => void) | null = null;
let connectReject: ((err: Error) => void) | null = null;

export function connect(): Promise<void> {
  return new Promise((resolve, reject) => {
    if (ws && ws.readyState === WebSocket.OPEN) {
      resolve();
      return;
    }

    connectResolve = resolve;
    connectReject = reject;

    ws = new WebSocket(WS_URL);

    ws.onopen = () => {
      connectResolve?.();
      connectResolve = null;
      connectReject = null;
    };

    ws.onerror = () => {
      connectReject?.(new Error("WebSocket connection failed"));
      connectResolve = null;
      connectReject = null;
    };

    ws.onclose = () => {
      ws = null;
    };

    ws.onmessage = (event) => {
      try {
        const msg: ServerMessage = JSON.parse(event.data as string);
        for (const handler of listeners) {
          handler(msg);
        }
      } catch {
        // ignore malformed
      }
    };
  });
}

export function send(msg: ClientMessage): void {
  if (ws && ws.readyState === WebSocket.OPEN) {
    ws.send(JSON.stringify(msg));
  }
}

export function onMessage(handler: MessageHandler): () => void {
  listeners.add(handler);
  return () => {
    listeners.delete(handler);
  };
}

export function disconnect(): void {
  if (ws) {
    ws.close();
    ws = null;
  }
  listeners.clear();
}

export function isConnected(): boolean {
  return ws !== null && ws.readyState === WebSocket.OPEN;
}
