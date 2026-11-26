import { WS_URL } from '../config';
import { net, applyState } from './netState';

/** Thin wrapper around a native WebSocket: JSON messages, listeners, intentional-close tracking. */
class GameSocket {
  constructor() {
    this.ws = null;
    this.listeners = new Set();
  }

  connect() {
    this.close();
    return new Promise((resolve, reject) => {
      let opened = false;
      const ws = new WebSocket(WS_URL);
      this.ws = ws;
      ws.onopen = () => { opened = true; resolve(); };
      ws.onerror = () => {
        if (!opened) reject(new Error('Cannot connect to the game server. Is the backend running?'));
      };
      ws.onmessage = (e) => {
        let msg;
        try { msg = JSON.parse(e.data); } catch { return; }
        if (msg.serverTime) net.offset = msg.serverTime - Date.now();
        if (msg.type === 'state') { applyState(msg); return; } // high frequency: bypass React
        if (msg.type === 'countdown') net.startAt = msg.startAt;
        this.emit(msg);
      };
      ws.onclose = () => {
        if (this.ws === ws) { // not an intentional close()
          this.ws = null;
          this.emit({ type: 'closed' });
        }
      };
    });
  }

  send(obj) {
    if (this.ws && this.ws.readyState === WebSocket.OPEN) this.ws.send(JSON.stringify(obj));
  }

  on(fn) {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }

  emit(msg) { this.listeners.forEach((fn) => fn(msg)); }

  close() {
    if (this.ws) {
      const ws = this.ws;
      this.ws = null; // marks the close as intentional
      ws.close();
    }
  }
}

export const socket = new GameSocket();
