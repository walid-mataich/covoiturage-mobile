import { Client } from '@stomp/stompjs';
import SockJS from 'sockjs-client';
import { apiClient } from '../api/apiClient';

// Polyfill for older environments
if (typeof TextEncoder === 'undefined') {
  require('text-encoding-polyfill');
}

class SocketService {
  constructor() {
    this.client = null;
    this.subscriptions = new Map();   // destination → STOMP subscription object
    this.isConnected = false;
    this.isConnecting = false;
    this.userId = null;
    this.onConnectHook = null;         // called on every successful connect/reconnect

    // Queues — executed once the connection is established
    this._pendingCallbacks = [];       // onConnected callbacks waiting for connection
    this._pendingSubscriptions = [];   // { destination, callback } waiting for connection
    this._pendingSends = [];           // { destination, body } waiting for connection
  }

  // ─── Connect ─────────────────────────────────────────────────────────────
  connect(userId, onConnected) {
    // If already connected, call onConnected immediately and flush any queued subscriptions
    if (this.isConnected) {
      if (onConnected) onConnected();
      this._flushPending();
      return;
    }

    // If already connecting, just queue the callback — don't create a second client
    if (this.isConnecting) {
      if (onConnected) this._pendingCallbacks.push(onConnected);
      return;
    }

    this.isConnecting = true;
    this.userId = userId;
    if (onConnected) this._pendingCallbacks.push(onConnected);

    const baseURL = apiClient.defaults.baseURL;
    const socketURL = baseURL.replace(':8080', ':8085') + '/ws';
    console.log('[WS] Connecting to:', socketURL);

    this.client = new Client({
      connectHeaders: { 'X-User-Id': userId },
      reconnectDelay: 5000,
      heartbeatIncoming: 4000,
      heartbeatOutgoing: 4000,
      webSocketFactory: () => new SockJS(socketURL),
    });

    this.client.onConnect = () => {
      console.log('[WS] STOMP connected');
      this.isConnected = true;
      this.isConnecting = false;
      this._flushPending();
    };

    this.client.onStompError = (frame) => {
      console.error('[WS] STOMP error:', frame.headers['message']);
      this.isConnecting = false;
    };

    this.client.onWebSocketClose = () => {
      console.log('[WS] WebSocket closed');
      this.isConnected = false;
      this.isConnecting = false;
    };

    this.client.activate();
  }

  // Called once the STOMP handshake is complete — drains all queues
  _flushPending() {
    this._pendingCallbacks.forEach(cb => cb());
    this._pendingCallbacks = [];

    this._pendingSubscriptions.forEach(({ destination, callback }) => {
      this._doSubscribe(destination, callback);
    });
    this._pendingSubscriptions = [];

    this._pendingSends.forEach(({ destination, body }) => {
      this._doSend(destination, body);
    });
    this._pendingSends = [];

    // Fire the persistent reconnect hook (e.g. re-subscribe after reconnect)
    if (this.onConnectHook) this.onConnectHook();
  }

  // ─── Subscribe ───────────────────────────────────────────────────────────
  subscribe(destination, callback) {
    if (!this.isConnected) {
      // Queue it — will be executed as soon as we connect
      console.log('[WS] Queuing subscription for:', destination);
      // Remove any existing pending sub for same destination to avoid duplicates
      this._pendingSubscriptions = this._pendingSubscriptions.filter(
        s => s.destination !== destination
      );
      this._pendingSubscriptions.push({ destination, callback });
      return;
    }
    this._doSubscribe(destination, callback);
  }

  _doSubscribe(destination, callback) {
    // Unsubscribe from any existing sub on this destination first
    if (this.subscriptions.has(destination)) {
      this.subscriptions.get(destination).unsubscribe();
    }
    console.log('[WS] Subscribing to:', destination);
    const sub = this.client.subscribe(destination, (message) => {
      try {
        callback(JSON.parse(message.body));
      } catch (e) {
        console.error('[WS] Failed to parse message on', destination, e);
      }
    });
    this.subscriptions.set(destination, sub);
  }

  unsubscribe(destination) {
    // Remove from pending queue too
    this._pendingSubscriptions = this._pendingSubscriptions.filter(
      s => s.destination !== destination
    );
    const sub = this.subscriptions.get(destination);
    if (sub) {
      sub.unsubscribe();
      this.subscriptions.delete(destination);
    }
  }

  // ─── Send ────────────────────────────────────────────────────────────────
  send(destination, body) {
    if (!this.isConnected) {
      // Queue it — location updates buffered until connected
      this._pendingSends.push({ destination, body });
      return;
    }
    this._doSend(destination, body);
  }

  _doSend(destination, body) {
    this.client.publish({
      destination,
      headers: { 'X-User-Id': this.userId },
      body: JSON.stringify(body),
    });
  }

  // ─── Disconnect ──────────────────────────────────────────────────────────
  disconnect() {
    this._pendingCallbacks = [];
    this._pendingSubscriptions = [];
    this._pendingSends = [];
    this.subscriptions.forEach(sub => sub.unsubscribe());
    this.subscriptions.clear();
    if (this.client) {
      this.client.deactivate();
      this.isConnected = false;
      this.isConnecting = false;
      this.userId = null;
    }
  }
}

export const socketService = new SocketService();
