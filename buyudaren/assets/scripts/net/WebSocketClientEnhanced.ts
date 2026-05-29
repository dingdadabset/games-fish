import type { ClientMessage, ServerMessage } from './Protocol';
import { EventBus } from '../core/EventBus';

/** Possible connection states */
export type ConnectionState = 'disconnected' | 'connecting' | 'connected' | 'reconnecting';

/** Handler type for incoming server messages */
type MessageHandler<T extends ServerMessage = ServerMessage> = (message: T) => void;

/** Handler type for connection state changes */
type StateChangeHandler = (state: ConnectionState) => void;

/**
 * WebSocketClientEnhanced - An enhanced WebSocket wrapper with auto-reconnect,
 * heartbeat, and offline message queue.
 *
 * Built on top of the existing Protocol types and EventBus for event dispatch.
 *
 * Features:
 * - Auto-reconnect with exponential backoff (1s, 2s, 4s, 8s, 16s, max 5 retries)
 * - Heartbeat ping/pong (sends ping every 15s, timeout at 45s without response)
 * - Offline queue (buffers messages while disconnected, flushes on reconnect)
 * - Connection state observable
 *
 * Usage:
 *   const ws = new WebSocketClientEnhanced();
 *   await ws.connect('ws://localhost:3000');
 *   ws.on('welcome', (msg) => console.log(msg.playerId));
 *   ws.send({ type: 'join_room', roomId: 'r1', name: 'Player1' });
 */
export class WebSocketClientEnhanced {
  /** Maximum number of reconnection attempts */
  private static readonly MAX_RETRIES = 5;

  /** Heartbeat interval in milliseconds */
  private static readonly HEARTBEAT_INTERVAL_MS = 15000;

  /** Heartbeat timeout - if no pong received within this time, connection is dead */
  private static readonly HEARTBEAT_TIMEOUT_MS = 45000;

  /** Maximum offline queue size */
  private static readonly MAX_QUEUE_SIZE = 50;

  /** Backoff schedule in milliseconds */
  private static readonly BACKOFF_MS = [1000, 2000, 4000, 8000, 16000];

  private socket: WebSocket | null = null;
  private _state: ConnectionState = 'disconnected';
  private url: string = '';
  private retryCount: number = 0;
  private shouldReconnect: boolean = true;

  /** Event bus for server message dispatch */
  private messageBus: EventBus = new EventBus();

  /** State change handlers */
  private stateHandlers: Set<StateChangeHandler> = new Set();

  /** Offline message queue */
  private queue: ClientMessage[] = [];

  /** Timer handles */
  private heartbeatTimer: ReturnType<typeof setInterval> | null = null;
  private heartbeatTimeoutTimer: ReturnType<typeof setTimeout> | null = null;
  private reconnectTimer: ReturnType<typeof setTimeout> | null = null;

  /** Timestamp of last pong received */
  private lastPongAt: number = 0;

  /**
   * Get the current connection state.
   */
  get state(): ConnectionState {
    return this._state;
  }

  /**
   * Whether the client is currently connected.
   */
  get connected(): boolean {
    return this._state === 'connected';
  }

  /**
   * Connect to a WebSocket server.
   * @param url - The WebSocket URL to connect to
   * @returns A promise that resolves on successful connection
   */
  connect(url: string): Promise<void> {
    this.url = url;
    this.shouldReconnect = true;
    this.retryCount = 0;
    return this.doConnect();
  }

  /**
   * Send a message to the server.
   * If disconnected, the message is queued and sent on reconnect.
   * @param message - The client message to send
   */
  send(message: ClientMessage): void {
    if (this._state === 'connected' && this.socket && this.socket.readyState === WebSocket.OPEN) {
      this.socket.send(JSON.stringify(message));
    } else {
      this.enqueue(message);
    }
  }

  /**
   * Subscribe to a specific server message type.
   * @param type - The message type to listen for
   * @param handler - The callback to invoke when the message is received
   * @returns An unsubscribe function
   */
  on<T extends ServerMessage>(type: T['type'], handler: MessageHandler<T>): () => void {
    return this.messageBus.on(type as string, handler as any);
  }

  /**
   * Subscribe to connection state changes.
   * @param handler - The callback invoked with the new state
   * @returns An unsubscribe function
   */
  onStateChange(handler: StateChangeHandler): () => void {
    this.stateHandlers.add(handler);
    return () => {
      this.stateHandlers.delete(handler);
    };
  }

  /**
   * Close the connection and stop reconnection attempts.
   */
  close(): void {
    this.shouldReconnect = false;
    this.clearTimers();
    if (this.socket) {
      this.socket.onclose = null;
      this.socket.onerror = null;
      this.socket.onmessage = null;
      this.socket.onopen = null;
      this.socket.close();
      this.socket = null;
    }
    this.setState('disconnected');
  }

  /**
   * Destroy the client and clean up all resources.
   * After calling destroy, the instance should not be reused.
   */
  destroy(): void {
    this.close();
    this.messageBus.clear();
    this.stateHandlers.clear();
    this.queue.length = 0;
  }

  /** Perform the actual WebSocket connection */
  private doConnect(): Promise<void> {
    this.setState('connecting');

    return new Promise<void>((resolve, reject) => {
      try {
        const socket = new WebSocket(this.url);
        this.socket = socket;

        socket.onopen = () => {
          this.retryCount = 0;
          this.lastPongAt = Date.now();
          this.setState('connected');
          this.startHeartbeat();
          this.flushQueue();
          resolve();
        };

        socket.onmessage = (event) => {
          this.handleMessage(event.data);
        };

        socket.onerror = () => {
          if (this._state === 'connecting') {
            reject(new Error('WebSocket connection error'));
          }
        };

        socket.onclose = () => {
          if (this.socket === socket) {
            this.socket = null;
          }
          this.stopHeartbeat();
          if (this.shouldReconnect && this._state !== 'disconnected') {
            this.attemptReconnect();
          } else {
            this.setState('disconnected');
          }
        };
      } catch (e) {
        this.setState('disconnected');
        reject(e);
      }
    });
  }

  /** Handle incoming raw message data */
  private handleMessage(raw: unknown): void {
    if (typeof raw !== 'string') {
      return;
    }

    let message: ServerMessage;
    try {
      message = JSON.parse(raw) as ServerMessage;
    } catch {
      return;
    }

    // Track pong for heartbeat
    if (message.type === 'pong') {
      this.lastPongAt = Date.now();
      this.resetHeartbeatTimeout();
    }

    // Dispatch to listeners
    this.messageBus.emit(message.type, message as any);
  }

  /** Attempt reconnection with exponential backoff */
  private attemptReconnect(): void {
    if (this.retryCount >= WebSocketClientEnhanced.MAX_RETRIES) {
      this.setState('disconnected');
      return;
    }

    this.setState('reconnecting');
    const delay = WebSocketClientEnhanced.BACKOFF_MS[this.retryCount] ?? WebSocketClientEnhanced.BACKOFF_MS[WebSocketClientEnhanced.BACKOFF_MS.length - 1];
    this.retryCount++;

    this.reconnectTimer = setTimeout(() => {
      this.reconnectTimer = null;
      if (!this.shouldReconnect) {
        return;
      }
      this.doConnect().catch(() => {
        // Connection failed; onclose will trigger another attempt
      });
    }, delay);
  }

  /** Start the heartbeat interval */
  private startHeartbeat(): void {
    this.stopHeartbeat();
    this.lastPongAt = Date.now();

    this.heartbeatTimer = setInterval(() => {
      if (this._state === 'connected' && this.socket && this.socket.readyState === WebSocket.OPEN) {
        this.socket.send(JSON.stringify({ type: 'ping', clientTime: Date.now() }));
      }
    }, WebSocketClientEnhanced.HEARTBEAT_INTERVAL_MS);

    this.resetHeartbeatTimeout();
  }

  /** Stop the heartbeat interval and timeout */
  private stopHeartbeat(): void {
    if (this.heartbeatTimer !== null) {
      clearInterval(this.heartbeatTimer);
      this.heartbeatTimer = null;
    }
    if (this.heartbeatTimeoutTimer !== null) {
      clearTimeout(this.heartbeatTimeoutTimer);
      this.heartbeatTimeoutTimer = null;
    }
  }

  /** Reset the heartbeat timeout timer */
  private resetHeartbeatTimeout(): void {
    if (this.heartbeatTimeoutTimer !== null) {
      clearTimeout(this.heartbeatTimeoutTimer);
    }
    this.heartbeatTimeoutTimer = setTimeout(() => {
      // No pong received within timeout, force disconnect
      if (this.socket) {
        this.socket.close();
      }
    }, WebSocketClientEnhanced.HEARTBEAT_TIMEOUT_MS);
  }

  /** Add a message to the offline queue */
  private enqueue(message: ClientMessage): void {
    if (this.queue.length >= WebSocketClientEnhanced.MAX_QUEUE_SIZE) {
      // Drop the oldest message
      this.queue.shift();
    }
    this.queue.push(message);
  }

  /** Flush all queued messages */
  private flushQueue(): void {
    if (!this.socket || this.socket.readyState !== WebSocket.OPEN) {
      return;
    }
    while (this.queue.length > 0) {
      const msg = this.queue.shift()!;
      this.socket.send(JSON.stringify(msg));
    }
  }

  /** Clear all timers */
  private clearTimers(): void {
    this.stopHeartbeat();
    if (this.reconnectTimer !== null) {
      clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
  }

  /** Update connection state and notify handlers */
  private setState(newState: ConnectionState): void {
    if (this._state === newState) {
      return;
    }
    this._state = newState;
    for (const handler of this.stateHandlers) {
      try {
        handler(newState);
      } catch (e) {
        console.error('[WebSocketClientEnhanced] Error in state change handler:', e);
      }
    }
  }
}
