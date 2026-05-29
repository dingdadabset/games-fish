import { resources, Asset, SpriteFrame } from 'cc';

/** Internal cache entry tracking an asset and its reference count */
interface CacheEntry {
  asset: Asset;
  refCount: number;
}

/**
 * ResourceManager - A static singleton for unified resource loading with caching.
 *
 * Wraps Cocos Creator's `resources.load` API with:
 * - Type-safe generic loading
 * - Reference-counted caching
 * - Batch loading with progress tracking
 * - Preloading support
 *
 * Usage:
 *   const sprite = await ResourceManager.load<SpriteFrame>('textures/fish', SpriteFrame);
 *   const cached = ResourceManager.get<SpriteFrame>('textures/fish');
 *   ResourceManager.release('textures/fish');
 */
export class ResourceManager {
  /** Asset cache with reference counting */
  private static cache: Map<string, CacheEntry> = new Map();

  /** Tracks in-flight load promises to prevent duplicate requests */
  private static pending: Map<string, Promise<Asset | null>> = new Map();

  /** Progress tracking for batch loads */
  private static batchLoaded: number = 0;
  private static batchTotal: number = 0;

  /**
   * Load a resource by path and type.
   * Results are cached and reference-counted.
   * @param path - The resource path (relative to resources/)
   * @param type - The asset class constructor (e.g., SpriteFrame, AudioClip)
   * @returns A promise resolving to the loaded asset, or null on failure
   */
  static load<T extends Asset>(path: string, type: typeof Asset): Promise<T | null> {
    // Return from cache if available
    const cached = this.cache.get(path);
    if (cached) {
      cached.refCount++;
      return Promise.resolve(cached.asset as T);
    }

    // Deduplicate in-flight loads
    const existing = this.pending.get(path);
    if (existing) {
      return existing.then((asset) => asset as T | null);
    }

    const promise = new Promise<Asset | null>((resolve) => {
      resources.load(path, type as any, (error: Error | null, asset: Asset) => {
        this.pending.delete(path);
        if (error || !asset) {
          console.warn(`[ResourceManager] Failed to load: ${path}`, error);
          resolve(null);
          return;
        }
        asset.addRef();
        this.cache.set(path, { asset, refCount: 1 });
        resolve(asset);
      });
    });

    this.pending.set(path, promise);
    return promise as Promise<T | null>;
  }

  /**
   * Load multiple resources in parallel with optional progress callback.
   * @param paths - Array of resource paths to load
   * @param onProgress - Optional callback invoked as each resource finishes loading
   */
  static async loadBatch(paths: string[], onProgress?: (loaded: number, total: number) => void): Promise<void> {
    const total = paths.length;
    let loaded = 0;

    this.batchTotal = total;
    this.batchLoaded = 0;

    const tasks = paths.map((path) =>
      this.load(path, Asset).then(() => {
        loaded++;
        this.batchLoaded = loaded;
        onProgress?.(loaded, total);
      }).catch(() => {
        loaded++;
        this.batchLoaded = loaded;
        onProgress?.(loaded, total);
      })
    );

    await Promise.all(tasks);
  }

  /**
   * Get a cached asset by path without loading.
   * Does not increment the reference count.
   * @param path - The resource path
   * @returns The cached asset, or null if not loaded
   */
  static get<T extends Asset>(path: string): T | null {
    const entry = this.cache.get(path);
    return entry ? (entry.asset as T) : null;
  }

  /**
   * Release a cached resource by decrementing its reference count.
   * When the count reaches zero, the asset is freed from cache.
   * @param path - The resource path to release
   */
  static release(path: string): void {
    const entry = this.cache.get(path);
    if (!entry) {
      return;
    }

    entry.refCount--;
    if (entry.refCount <= 0) {
      entry.asset.decRef();
      this.cache.delete(path);
    }
  }

  /**
   * Preload resources into cache for later use.
   * Similar to loadBatch but without progress tracking.
   * @param paths - Array of resource paths to preload
   */
  static async preload(paths: string[]): Promise<void> {
    await Promise.all(paths.map((path) => this.load(path, Asset)));
  }

  /**
   * Check if a resource is currently cached.
   * @param path - The resource path
   * @returns True if the asset is loaded and in cache
   */
  static isLoaded(path: string): boolean {
    return this.cache.has(path);
  }

  /**
   * Get the current loading progress from the most recent batch load.
   * @returns An object with loaded count, total count, and ratio (0-1)
   */
  static getLoadingProgress(): { loaded: number; total: number; ratio: number } {
    const ratio = this.batchTotal > 0 ? this.batchLoaded / this.batchTotal : 1;
    return {
      loaded: this.batchLoaded,
      total: this.batchTotal,
      ratio,
    };
  }
}
