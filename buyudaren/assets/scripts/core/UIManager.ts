import { Node, UITransform } from 'cc';

/**
 * Lifecycle interface for managed panels.
 * Panels can optionally implement these hooks to respond to stack changes.
 */
export interface PanelLifecycle {
  onShow?(): void;
  onHide?(): void;
  onDestroy?(): void;
}

/** Internal stack entry tracking a panel and its lifecycle hooks */
interface PanelEntry {
  name: string;
  node: Node;
  lifecycle?: PanelLifecycle;
}

/**
 * UIManager - A static singleton for managing UI panel stacks.
 *
 * Provides push/pop/replace panel operations with lifecycle hooks,
 * allowing clean panel transitions and layered UI management.
 *
 * Usage:
 *   UIManager.init(uiRoot);
 *   UIManager.registerPanel('settings', () => createSettingsPanel());
 *   UIManager.push('settings');
 *   UIManager.pop();
 */
export class UIManager {
  /** Parent container node for all managed panels */
  private static container: Node | null = null;

  /** Registry mapping panel names to their factory functions */
  private static registry: Map<string, () => Node> = new Map();

  /** Registry mapping panel names to their lifecycle hooks */
  private static lifecycles: Map<string, PanelLifecycle> = new Map();

  /** Active panel stack (bottom to top) */
  private static stack: PanelEntry[] = [];

  /**
   * Initialize the UIManager with a container node.
   * All panels will be parented to this node.
   * @param container - The root node that will hold all UI panels
   */
  static init(container: Node): void {
    this.container = container;
  }

  /**
   * Register a panel factory by name.
   * The factory is called each time the panel is pushed onto the stack.
   * @param name - Unique panel identifier
   * @param factory - A function that creates and returns the panel Node
   * @param lifecycle - Optional lifecycle hooks for this panel type
   */
  static registerPanel(name: string, factory: () => Node, lifecycle?: PanelLifecycle): void {
    this.registry.set(name, factory);
    if (lifecycle) {
      this.lifecycles.set(name, lifecycle);
    } else {
      this.lifecycles.delete(name);
    }
  }

  /**
   * Push a panel onto the stack, making it the active (top) panel.
   * Hides the previously top panel if one exists.
   * @param name - The registered panel name to push
   * @returns The created panel Node, or null if the panel name is not registered
   */
  static push(name: string): Node | null {
    const factory = this.registry.get(name);
    if (!factory) {
      console.warn(`[UIManager] Panel "${name}" is not registered.`);
      return null;
    }

    // Hide the current top panel
    const top = this.getTopEntry();
    if (top) {
      top.lifecycle?.onHide?.();
      top.node.active = false;
    }

    // Create and add the new panel
    const node = factory();
    if (this.container) {
      node.setParent(this.container);
    }

    const lifecycle = this.lifecycles.get(name);
    const entry: PanelEntry = { name, node, lifecycle };
    this.stack.push(entry);

    node.active = true;
    entry.lifecycle?.onShow?.();

    return node;
  }

  /**
   * Pop the top panel from the stack.
   * Destroys the popped panel and shows the new top panel (if any).
   */
  static pop(): void {
    const entry = this.stack.pop();
    if (!entry) {
      return;
    }

    entry.lifecycle?.onHide?.();
    entry.lifecycle?.onDestroy?.();
    entry.node.destroy();

    // Show the new top panel
    const newTop = this.getTopEntry();
    if (newTop) {
      newTop.node.active = true;
      newTop.lifecycle?.onShow?.();
    }
  }

  /**
   * Replace the current top panel with a new one.
   * Equivalent to pop() followed by push(name).
   * @param name - The registered panel name to replace with
   * @returns The created panel Node, or null if the panel name is not registered
   */
  static replace(name: string): Node | null {
    const entry = this.stack.pop();
    if (entry) {
      entry.lifecycle?.onHide?.();
      entry.lifecycle?.onDestroy?.();
      entry.node.destroy();
    }

    return this.push(name);
  }

  /**
   * Get the top panel node, or null if the stack is empty.
   * @returns The topmost panel Node, or null
   */
  static getTopPanel(): Node | null {
    const top = this.getTopEntry();
    return top ? top.node : null;
  }

  /**
   * Close and destroy all panels in the stack.
   */
  static closeAll(): void {
    while (this.stack.length > 0) {
      const entry = this.stack.pop()!;
      entry.lifecycle?.onHide?.();
      entry.lifecycle?.onDestroy?.();
      entry.node.destroy();
    }
  }

  /**
   * Check if a panel with the given name is currently in the stack.
   * @param name - The panel name to check
   * @returns True if the panel is currently open in the stack
   */
  static isOpen(name: string): boolean {
    return this.stack.some((entry) => entry.name === name);
  }

  /** Get the top stack entry, or undefined if empty */
  private static getTopEntry(): PanelEntry | undefined {
    return this.stack.length > 0 ? this.stack[this.stack.length - 1] : undefined;
  }
}
