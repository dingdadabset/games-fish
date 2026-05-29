/**
 * Logger - A leveled logging system with per-module control.
 *
 * Provides structured logging with levels, module names, and timestamps.
 * Supports global and per-module level filtering, muting, and formatted output.
 *
 * Usage:
 *   Logger.setGlobalLevel(LogLevel.INFO);
 *   const log = Logger.getModule('GameController');
 *   log.info('Game started');
 *   log.debug('Tick'); // won't show if global level is INFO
 *   Logger.setModuleLevel('GameController', LogLevel.DEBUG); // override for this module
 */

/** Log severity levels in ascending order */
export enum LogLevel {
  DEBUG = 0,
  INFO = 1,
  WARN = 2,
  ERROR = 3,
}

/**
 * Per-module logger instance with level-specific methods.
 */
export class ModuleLogger {
  private _module: string;

  constructor(moduleName: string) {
    this._module = moduleName;
  }

  /** Get the module name for this logger */
  get module(): string {
    return this._module;
  }

  /**
   * Log a debug message.
   * @param message - The message to log
   * @param args - Additional arguments
   */
  debug(message: string, ...args: any[]): void {
    Logger.log(LogLevel.DEBUG, this._module, message, ...args);
  }

  /**
   * Log an info message.
   * @param message - The message to log
   * @param args - Additional arguments
   */
  info(message: string, ...args: any[]): void {
    Logger.log(LogLevel.INFO, this._module, message, ...args);
  }

  /**
   * Log a warning message.
   * @param message - The message to log
   * @param args - Additional arguments
   */
  warn(message: string, ...args: any[]): void {
    Logger.log(LogLevel.WARN, this._module, message, ...args);
  }

  /**
   * Log an error message.
   * @param message - The message to log
   * @param args - Additional arguments
   */
  error(message: string, ...args: any[]): void {
    Logger.log(LogLevel.ERROR, this._module, message, ...args);
  }
}

/**
 * Logger - Static class providing leveled, per-module logging.
 */
export class Logger {
  private constructor() {
    // Static class - prevent instantiation
  }

  /** Global log level threshold */
  private static globalLevel: LogLevel = LogLevel.DEBUG;

  /** Per-module level overrides */
  private static moduleLevels: Map<string, LogLevel> = new Map();

  /** Set of muted module names */
  private static mutedModules: Set<string> = new Set();

  /** Cache of ModuleLogger instances */
  private static modules: Map<string, ModuleLogger> = new Map();

  /** Level name strings for formatted output */
  private static readonly LEVEL_NAMES: Record<LogLevel, string> = {
    [LogLevel.DEBUG]: 'DEBUG',
    [LogLevel.INFO]: 'INFO',
    [LogLevel.WARN]: 'WARN',
    [LogLevel.ERROR]: 'ERROR',
  };

  /**
   * Set the global minimum log level.
   * Messages below this level will not be output (unless overridden per-module).
   * @param level - The minimum log level
   */
  static setGlobalLevel(level: LogLevel): void {
    Logger.globalLevel = level;
  }

  /**
   * Get the current global log level.
   */
  static getGlobalLevel(): LogLevel {
    return Logger.globalLevel;
  }

  /**
   * Set a log level override for a specific module.
   * @param moduleName - The module name
   * @param level - The minimum log level for this module
   */
  static setModuleLevel(moduleName: string, level: LogLevel): void {
    Logger.moduleLevels.set(moduleName, level);
  }

  /**
   * Clear a per-module level override (reverts to global level).
   * @param moduleName - The module name
   */
  static clearModuleLevel(moduleName: string): void {
    Logger.moduleLevels.delete(moduleName);
  }

  /**
   * Mute a module. No messages from this module will be output.
   * @param moduleName - The module name to mute
   */
  static mute(moduleName: string): void {
    Logger.mutedModules.add(moduleName);
  }

  /**
   * Unmute a previously muted module.
   * @param moduleName - The module name to unmute
   */
  static unmute(moduleName: string): void {
    Logger.mutedModules.delete(moduleName);
  }

  /**
   * Get (or create) a ModuleLogger for the given module name.
   * @param moduleName - The module name
   * @returns A ModuleLogger instance
   */
  static getModule(moduleName: string): ModuleLogger {
    let logger = Logger.modules.get(moduleName);
    if (!logger) {
      logger = new ModuleLogger(moduleName);
      Logger.modules.set(moduleName, logger);
    }
    return logger;
  }

  /**
   * Internal log method. Checks level and mute state before outputting.
   * @param level - The log level
   * @param moduleName - The module name
   * @param message - The message
   * @param args - Additional arguments
   */
  static log(level: LogLevel, moduleName: string, message: string, ...args: any[]): void {
    // Check if module is muted
    if (Logger.mutedModules.has(moduleName)) {
      return;
    }

    // Determine effective level for this module
    const effectiveLevel = Logger.moduleLevels.has(moduleName)
      ? Logger.moduleLevels.get(moduleName)!
      : Logger.globalLevel;

    if (level < effectiveLevel) {
      return;
    }

    // Format the log entry
    const timestamp = new Date().toISOString();
    const levelName = Logger.LEVEL_NAMES[level];
    const prefix = `[${levelName}] [${moduleName}] [${timestamp}]`;

    // Route to appropriate console method
    switch (level) {
      case LogLevel.DEBUG:
        console.debug(prefix, message, ...args);
        break;
      case LogLevel.INFO:
        console.info(prefix, message, ...args);
        break;
      case LogLevel.WARN:
        console.warn(prefix, message, ...args);
        break;
      case LogLevel.ERROR:
        console.error(prefix, message, ...args);
        break;
    }
  }
}
