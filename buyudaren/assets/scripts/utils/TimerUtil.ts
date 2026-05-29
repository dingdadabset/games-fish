/**
 * TimerUtil - Timer classes for game loop based timing.
 *
 * Provides tick-based timers suitable for game development where
 * setTimeout/setInterval are not appropriate.
 *
 * Usage:
 *   const countdown = new CountdownTimer(5.0); // 5 seconds
 *   // In update loop:
 *   countdown.tick(dt);
 *   if (countdown.isDone) { ... }
 *
 *   const repeater = new RepeatingTimer(1.0, () => spawnEnemy());
 *   // In update loop:
 *   repeater.tick(dt);
 */

/**
 * A countdown timer that tracks elapsed time toward a duration.
 * Must be ticked manually each frame.
 */
export class CountdownTimer {
  private _duration: number;
  private _elapsed: number = 0;
  private _paused: boolean = false;

  /**
   * Create a new CountdownTimer.
   * @param duration - Total duration in seconds
   */
  constructor(duration: number) {
    this._duration = duration;
  }

  /**
   * Advance the timer by dt seconds.
   * Does nothing if paused or already done.
   * @param dt - Delta time in seconds
   */
  tick(dt: number): void {
    if (this._paused || this._elapsed >= this._duration) {
      return;
    }
    this._elapsed = Math.min(this._elapsed + dt, this._duration);
  }

  /**
   * Get the remaining time in seconds.
   */
  get remaining(): number {
    return Math.max(0, this._duration - this._elapsed);
  }

  /**
   * Get the elapsed time in seconds.
   */
  get elapsed(): number {
    return this._elapsed;
  }

  /**
   * Get the progress as a ratio from 0 (just started) to 1 (done).
   */
  get progress(): number {
    if (this._duration <= 0) {
      return 1;
    }
    return Math.min(this._elapsed / this._duration, 1);
  }

  /**
   * Whether the timer has completed.
   */
  get isDone(): boolean {
    return this._elapsed >= this._duration;
  }

  /**
   * Get the total duration.
   */
  get duration(): number {
    return this._duration;
  }

  /**
   * Reset the timer to the beginning.
   * Also unpauses the timer.
   */
  reset(): void {
    this._elapsed = 0;
    this._paused = false;
  }

  /**
   * Pause the timer. Tick calls will have no effect while paused.
   */
  pause(): void {
    this._paused = true;
  }

  /**
   * Resume the timer after pausing.
   */
  resume(): void {
    this._paused = false;
  }

  /**
   * Whether the timer is currently paused.
   */
  get paused(): boolean {
    return this._paused;
  }
}

/**
 * A repeating timer that fires a callback at a fixed interval.
 * Must be ticked manually each frame.
 */
export class RepeatingTimer {
  private _interval: number;
  private _callback: () => void;
  private _accumulated: number = 0;
  private _paused: boolean = false;

  /**
   * Create a new RepeatingTimer.
   * @param interval - Time between callback invocations in seconds
   * @param callback - Function to call each time the interval elapses
   */
  constructor(interval: number, callback: () => void) {
    this._interval = interval;
    this._callback = callback;
  }

  /**
   * Advance the timer by dt seconds. May fire the callback multiple times
   * if enough time has accumulated.
   * @param dt - Delta time in seconds
   */
  tick(dt: number): void {
    if (this._paused) {
      return;
    }
    this._accumulated += dt;
    while (this._accumulated >= this._interval) {
      this._accumulated -= this._interval;
      this._callback();
    }
  }

  /**
   * Reset the accumulated time to zero.
   * Also unpauses the timer.
   */
  reset(): void {
    this._accumulated = 0;
    this._paused = false;
  }

  /**
   * Pause the timer. Tick calls will have no effect while paused.
   */
  pause(): void {
    this._paused = true;
  }

  /**
   * Resume the timer after pausing.
   */
  resume(): void {
    this._paused = false;
  }

  /**
   * Whether the timer is currently paused.
   */
  get paused(): boolean {
    return this._paused;
  }

  /**
   * Get the configured interval.
   */
  get interval(): number {
    return this._interval;
  }
}

/**
 * A one-shot delayed action that fires once after a specified delay.
 * Must be ticked manually each frame.
 */
export class DelayedAction {
  private _delay: number;
  private _action: (() => void) | null;
  private _elapsed: number = 0;
  private _done: boolean = false;

  /**
   * Create a new DelayedAction.
   * @param delay - Time to wait before executing the action, in seconds
   * @param action - Function to call after the delay
   */
  constructor(delay: number, action: () => void) {
    this._delay = delay;
    this._action = action;
  }

  /**
   * Advance the timer by dt seconds. Fires the action once if the delay has elapsed.
   * @param dt - Delta time in seconds
   */
  tick(dt: number): void {
    if (this._done) {
      return;
    }
    this._elapsed += dt;
    if (this._elapsed >= this._delay) {
      this._done = true;
      if (this._action) {
        this._action();
        this._action = null;
      }
    }
  }

  /**
   * Whether the action has been executed or cancelled.
   */
  get isDone(): boolean {
    return this._done;
  }

  /**
   * Cancel the delayed action. The callback will never fire.
   */
  cancel(): void {
    this._done = true;
    this._action = null;
  }
}
