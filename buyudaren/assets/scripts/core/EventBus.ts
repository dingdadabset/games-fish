/**
 * EventBus - A typed publish/subscribe event system.
 *
 * Provides a global event bus with type-safe event handling.
 * Supports wildcard listeners, error isolation, and one-time subscriptions.
 *
 * Usage:
 *   interface MyEvents {
 *     playerDied: [playerId: string];
 *     scoreChanged: [newScore: number, oldScore: number];
 *   }
 *
 *   const bus = EventBus.instance<MyEvents>();
 *   const unsub = bus.on('playerDied', (id) => console.log(id));
 *   bus.emit('playerDied', 'p1');
 *   unsub(); // unsubscribe
 */

/** Type definition for an event map: event name -> argument tuple */
export type EventMap = Record<string, any[]>;

/** Handler function type for a specific event key */
export type EventHandler<T extends any[] = any[]> = (...args: T) => void;

/** Wildcard handler receives event name and arguments */
export type WildcardHandler = (event: string, ...args: any[]) => void;

/**
 * Typed EventBus class providing pub/sub functionality.
 * Can be used as a static singleton or instantiated per-module.
 */
export class EventBus<E extends EventMap = EventMap> {
  /** Internal storage for listeners keyed by event name */
  private listeners: Map<keyof E, Set<EventHandler>> = new Map();

  /** Wildcard listeners that receive all events */
  private wildcardListeners: Set<WildcardHandler> = new Set();

  /** Global default instance */
  private static _default: EventBus<any> | null = null;

  /**
   * Get the global default EventBus instance.
   * Creates it on first access.
   */
  static instance<T extends EventMap = EventMap>(): EventBus<T> {
    if (!EventBus._default) {
      EventBus._default = new EventBus<T>();
    }
    return EventBus._default as EventBus<T>;
  }

  /**
   * Reset the global default instance (useful for testing).
   */
  static resetInstance(): void {
    if (EventBus._default) {
      EventBus._default.clear();
      EventBus._default = null;
    }
  }

  /**
   * Subscribe to an event.
   * @param event - The event name, or '*' for wildcard
   * @param handler - The callback to invoke when the event is emitted
   * @returns An unsubscribe function
   */
  on<K extends keyof E & string>(event: K | '*', handler: K extends '*' ? WildcardHandler : EventHandler<E[K]>): () => void {
    if (event === '*') {
      this.wildcardListeners.add(handler as WildcardHandler);
      return () => {
        this.wildcardListeners.delete(handler as WildcardHandler);
      };
    }

    let set = this.listeners.get(event);
    if (!set) {
      set = new Set();
      this.listeners.set(event, set);
    }
    set.add(handler as EventHandler);

    return () => {
      this.off(event, handler);
    };
  }

  /**
   * Unsubscribe a handler from an event.
   * @param event - The event name, or '*' for wildcard
   * @param handler - The handler to remove
   */
  off<K extends keyof E & string>(event: K | '*', handler: K extends '*' ? WildcardHandler : EventHandler<E[K]>): void {
    if (event === '*') {
      this.wildcardListeners.delete(handler as WildcardHandler);
      return;
    }

    const set = this.listeners.get(event);
    if (set) {
      set.delete(handler as EventHandler);
      if (set.size === 0) {
        this.listeners.delete(event);
      }
    }
  }

  /**
   * Subscribe to an event, automatically unsubscribing after the first invocation.
   * @param event - The event name, or '*' for wildcard
   * @param handler - The callback to invoke once
   * @returns An unsubscribe function
   */
  once<K extends keyof E & string>(event: K | '*', handler: K extends '*' ? WildcardHandler : EventHandler<E[K]>): () => void {
    const wrapper = (...args: any[]) => {
      unsub();
      if (event === '*') {
        (handler as WildcardHandler)(args[0], ...args.slice(1));
      } else {
        (handler as EventHandler<E[K]>)(...args as E[K]);
      }
    };

    const unsub = this.on(event, wrapper as any);
    return unsub;
  }

  /**
   * Emit an event, invoking all registered handlers.
   * Errors thrown by individual handlers are caught and logged,
   * ensuring one failing handler does not prevent others from executing.
   * @param event - The event name
   * @param args - The arguments to pass to handlers
   */
  emit<K extends keyof E & string>(event: K, ...args: E[K]): void {
    // Invoke specific listeners
    const set = this.listeners.get(event);
    if (set) {
      for (const handler of set) {
        try {
          handler(...args);
        } catch (e) {
          console.error(`[EventBus] Error in handler for "${event}":`, e);
        }
      }
    }

    // Invoke wildcard listeners
    for (const handler of this.wildcardListeners) {
      try {
        handler(event, ...args);
      } catch (e) {
        console.error(`[EventBus] Error in wildcard handler for "${event}":`, e);
      }
    }
  }

  /**
   * Remove all listeners from this bus.
   */
  clear(): void {
    this.listeners.clear();
    this.wildcardListeners.clear();
  }

  /**
   * Get the number of listeners for a specific event.
   * @param event - The event name, or '*' for wildcard listeners
   * @returns The number of registered handlers
   */
  listenerCount<K extends keyof E & string>(event: K | '*'): number {
    if (event === '*') {
      return this.wildcardListeners.size;
    }
    const set = this.listeners.get(event);
    return set ? set.size : 0;
  }
}
