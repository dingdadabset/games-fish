import type { ClientMessage, ServerMessage } from './Protocol';

type MessageHandler<T extends ServerMessage = ServerMessage> = (message: T) => void;

export class WebSocketClient {
  private socket: WebSocket | null = null;
  private handlers = new Map<string, MessageHandler[]>();
  private openHandler: (() => void) | null = null;
  private closeHandler: (() => void) | null = null;
  private errorHandler: ((message: string) => void) | null = null;

  connect(url: string): Promise<void> {
    this.close();
    return new Promise((resolve, reject) => {
      const socket = new WebSocket(url);
      this.socket = socket;

      socket.onopen = () => {
        this.openHandler?.();
        resolve();
      };

      socket.onmessage = (event) => {
        this.handleMessage(event.data);
      };

      socket.onerror = () => {
        this.errorHandler?.('WebSocket connection error');
        reject(new Error('WebSocket connection error'));
      };

      socket.onclose = () => {
        if (this.socket === socket) {
          this.socket = null;
        }
        this.closeHandler?.();
      };
    });
  }

  send(message: ClientMessage): void {
    if (!this.socket || this.socket.readyState !== WebSocket.OPEN) {
      return;
    }
    this.socket.send(JSON.stringify(message));
  }

  on<T extends ServerMessage>(type: T['type'], handler: MessageHandler<T>): void {
    const handlers = this.handlers.get(type) ?? [];
    handlers.push(handler as MessageHandler);
    this.handlers.set(type, handlers);
  }

  onOpen(handler: () => void): void {
    this.openHandler = handler;
  }

  onClose(handler: () => void): void {
    this.closeHandler = handler;
  }

  onError(handler: (message: string) => void): void {
    this.errorHandler = handler;
  }

  close(): void {
    if (!this.socket) {
      return;
    }
    this.socket.close();
    this.socket = null;
  }

  get connected(): boolean {
    return this.socket?.readyState === WebSocket.OPEN;
  }

  private handleMessage(raw: unknown): void {
    if (typeof raw !== 'string') {
      return;
    }

    let message: ServerMessage;
    try {
      message = JSON.parse(raw) as ServerMessage;
    } catch (error) {
      this.errorHandler?.('Invalid server message');
      return;
    }

    const handlers = this.handlers.get(message.type) ?? [];
    for (const handler of handlers) {
      handler(message);
    }
  }
}
