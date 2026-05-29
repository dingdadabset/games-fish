/**
 * StateMachine - A generic finite state machine.
 *
 * Provides typed state management with lifecycle hooks, transition guards,
 * and state history tracking.
 *
 * Usage:
 *   type FishState = 'idle' | 'swimming' | 'fleeing' | 'caught';
 *
 *   const fsm = new StateMachine<FishState>('idle');
 *   fsm.addState('idle', { onEnter: () => console.log('now idle') });
 *   fsm.addState('swimming', { onUpdate: (dt) => move(dt) });
 *   fsm.addTransition('idle', 'swimming');
 *   fsm.addTransition('swimming', 'fleeing', () => isPlayerNear());
 *   fsm.transition('swimming'); // returns true if successful
 */

/** Configuration for a state's lifecycle hooks */
export interface StateConfig<S extends string> {
  /** Called when entering this state. Receives the previous state name (or null on first entry). */
  onEnter?: (from: S | null) => void;
  /** Called when exiting this state. Receives the next state name. */
  onExit?: (to: S) => void;
  /** Called every frame/tick while in this state. */
  onUpdate?: (dt: number) => void;
}

/** A transition guard function. Returns true if the transition is allowed. */
export type TransitionGuard<S extends string> = (from: S, to: S) => boolean;

interface TransitionDef<S extends string> {
  to: S;
  guard?: TransitionGuard<S>;
}

/**
 * Generic finite state machine class.
 * @template S - A string literal union type representing all possible states.
 */
export class StateMachine<S extends string> {
  /** Map of state names to their configurations */
  private states: Map<S, StateConfig<S>> = new Map();

  /** Map of valid transitions: from -> list of possible transitions */
  private transitions: Map<S, TransitionDef<S>[]> = new Map();

  /** The current active state */
  private _current: S;

  /** History of visited states (most recent last) */
  private _history: S[] = [];

  /** Maximum number of history entries to keep */
  private maxHistory: number;

  /**
   * Create a new StateMachine.
   * @param initialState - The starting state
   * @param maxHistory - Maximum number of states to keep in history (default: 10)
   */
  constructor(initialState: S, maxHistory: number = 10) {
    this._current = initialState;
    this.maxHistory = maxHistory;
    this._history.push(initialState);
  }

  /**
   * Get the current state.
   */
  get current(): S {
    return this._current;
  }

  /**
   * Get the state history (copy). Most recent state is last.
   */
  get history(): readonly S[] {
    return [...this._history];
  }

  /**
   * Register a state with optional lifecycle hooks.
   * @param name - The state name
   * @param config - Lifecycle hook configuration
   */
  addState(name: S, config: StateConfig<S> = {}): void {
    this.states.set(name, config);
  }

  /**
   * Register a valid transition between two states.
   * @param from - The source state
   * @param to - The target state
   * @param guard - Optional guard function that must return true for the transition to proceed
   */
  addTransition(from: S, to: S, guard?: TransitionGuard<S>): void {
    let list = this.transitions.get(from);
    if (!list) {
      list = [];
      this.transitions.set(from, list);
    }
    list.push({ to, guard });
  }

  /**
   * Attempt to transition to a new state.
   * Returns false if the transition is not defined, or if a guard rejects it.
   * @param to - The target state
   * @returns Whether the transition was successful
   */
  transition(to: S): boolean {
    if (to === this._current) {
      return false;
    }

    // Check if transition is defined
    const list = this.transitions.get(this._current);
    if (!list) {
      return false;
    }

    const def = list.find((t) => t.to === to);
    if (!def) {
      return false;
    }

    // Check guard
    if (def.guard && !def.guard(this._current, to)) {
      return false;
    }

    const prev = this._current;

    // Exit current state
    const currentConfig = this.states.get(this._current);
    if (currentConfig?.onExit) {
      currentConfig.onExit(to);
    }

    // Update state
    this._current = to;
    this._history.push(to);
    if (this._history.length > this.maxHistory) {
      this._history.shift();
    }

    // Enter new state
    const newConfig = this.states.get(to);
    if (newConfig?.onEnter) {
      newConfig.onEnter(prev);
    }

    return true;
  }

  /**
   * Update the current state. Should be called every frame/tick.
   * @param dt - Delta time since last update
   */
  update(dt: number): void {
    const config = this.states.get(this._current);
    if (config?.onUpdate) {
      config.onUpdate(dt);
    }
  }

  /**
   * Reset the state machine to its initial state (first in history).
   * Does not trigger onExit/onEnter hooks.
   */
  reset(): void {
    const initial = this._history[0];
    this._current = initial;
    this._history = [initial];
  }
}
