import { AudioClip, AudioSource, Node, resources } from 'cc';

export class AudioManager {
  private static root: Node | null = null;
  private static bgmSource: AudioSource | null = null;
  private static sfxSource: AudioSource | null = null;
  private static clips = new Map<string, AudioClip>();
  private static pending = new Map<string, Promise<AudioClip | null>>();
  private static failed = new Set<string>();
  private static currentBgmPath: string | null = null;
  private static lastSfxAt = new Map<string, number>();
  private static lastPriorityAt = new Map<string, number>();
  private static bgmVolume = 0.68;
  private static sfxVolume = 0.86;
  private static muted = false;

  static init(root: Node): void {
    if (this.root?.isValid && this.bgmSource?.isValid && this.sfxSource?.isValid) {
      return;
    }

    const audioRoot = root.getChildByName('AudioRoot') ?? new Node('AudioRoot');
    audioRoot.setParent(root);
    this.root = audioRoot;

    const bgmNode = audioRoot.getChildByName('BgmSource') ?? new Node('BgmSource');
    bgmNode.setParent(audioRoot);
    this.bgmSource = bgmNode.getComponent(AudioSource) ?? bgmNode.addComponent(AudioSource);
    this.bgmSource.loop = true;
    this.bgmSource.volume = this.muted ? 0 : this.bgmVolume;

    const sfxNode = audioRoot.getChildByName('SfxSource') ?? new Node('SfxSource');
    sfxNode.setParent(audioRoot);
    this.sfxSource = sfxNode.getComponent(AudioSource) ?? sfxNode.addComponent(AudioSource);
    this.sfxSource.loop = false;
    this.sfxSource.volume = this.muted ? 0 : this.sfxVolume;
  }

  static async preload(paths: string[]): Promise<void> {
    const uniquePaths = [...new Set(paths.filter((path): path is string => Boolean(path)))];
    await Promise.all(uniquePaths.map((path) => this.loadClip(path)));
  }

  static playSfx(path: string | undefined, volume = 1, priority: 'ambient' | 'normal' | 'important' | 'critical' = 'normal', cooldownSeconds?: number): void {
    if (!path || this.muted || !this.canPlaySfx(path, priority, cooldownSeconds)) {
      return;
    }

    void this.loadClip(path).then((clip) => {
      if (!clip || !this.sfxSource?.isValid || this.muted) {
        return;
      }
      this.sfxSource.playOneShot(clip, this.sfxVolume * volume);
    });
  }

  static playBgm(path: string | undefined, volume = this.bgmVolume): void {
    if (!path) {
      return;
    }
    if (this.currentBgmPath === path && this.bgmSource?.playing) {
      this.bgmVolume = this.clampVolume(volume);
      this.bgmSource.volume = this.muted ? 0 : this.bgmVolume;
      return;
    }

    void this.loadClip(path).then((clip) => {
      if (!clip || !this.bgmSource?.isValid) {
        return;
      }
      if (this.currentBgmPath === path && this.bgmSource.playing) {
        return;
      }
      this.currentBgmPath = path;
      this.bgmVolume = this.clampVolume(volume);
      this.bgmSource.stop();
      this.bgmSource.clip = clip;
      this.bgmSource.loop = true;
      this.bgmSource.volume = this.muted ? 0 : this.bgmVolume;
      this.bgmSource.play();
    });
  }

  static stopBgm(): void {
    this.currentBgmPath = null;
    this.bgmSource?.stop();
  }

  static getCurrentBgmPath(): string | null {
    return this.currentBgmPath;
  }

  static getBgmVolume(): number {
    return this.bgmVolume;
  }

  static getSfxVolume(): number {
    return this.sfxVolume;
  }

  static isMuted(): boolean {
    return this.muted;
  }

  static setSfxVolume(volume: number): void {
    this.sfxVolume = this.clampVolume(volume);
    if (this.sfxSource?.isValid) {
      this.sfxSource.volume = this.muted ? 0 : this.sfxVolume;
    }
  }

  static setBgmVolume(volume: number): void {
    this.bgmVolume = this.clampVolume(volume);
    if (this.bgmSource?.isValid) {
      this.bgmSource.volume = this.muted ? 0 : this.bgmVolume;
    }
  }

  static setMuted(muted: boolean): void {
    this.muted = muted;
    if (this.bgmSource?.isValid) {
      this.bgmSource.volume = muted ? 0 : this.bgmVolume;
    }
    if (this.sfxSource?.isValid) {
      this.sfxSource.volume = muted ? 0 : this.sfxVolume;
    }
  }

  private static canPlaySfx(path: string, priority: 'ambient' | 'normal' | 'important' | 'critical', cooldownSeconds?: number): boolean {
    const now = Date.now();
    const priorityGapMs: Record<'ambient' | 'normal' | 'important' | 'critical', number> = {
      ambient: 3800,
      normal: 90,
      important: 180,
      critical: 260,
    };
    const pathCooldown = cooldownSeconds !== undefined ? cooldownSeconds * 1000 : priorityGapMs[priority];
    if (now - (this.lastSfxAt.get(path) ?? 0) < pathCooldown) {
      return false;
    }
    if (priority !== 'critical' && now - (this.lastPriorityAt.get('critical') ?? 0) < 220) {
      return false;
    }
    if (priority === 'normal' && now - (this.lastPriorityAt.get('important') ?? 0) < 120) {
      return false;
    }
    this.lastSfxAt.set(path, now);
    this.lastPriorityAt.set(priority, now);
    return true;
  }

  private static loadClip(path: string): Promise<AudioClip | null> {
    const cached = this.clips.get(path);
    if (cached) {
      return Promise.resolve(cached);
    }

    const existing = this.pending.get(path);
    if (existing) {
      return existing;
    }

    const promise = new Promise<AudioClip | null>((resolve) => {
      resources.load(path, AudioClip, (error, clip) => {
        this.pending.delete(path);
        if (error || !clip) {
          if (!this.failed.has(path)) {
            this.failed.add(path);
            console.warn(`Missing audio clip: ${path}`);
          }
          resolve(null);
          return;
        }
        this.clips.set(path, clip);
        resolve(clip);
      });
    });

    this.pending.set(path, promise);
    return promise;
  }

  private static clampVolume(volume: number): number {
    return Math.max(0, Math.min(1, volume));
  }
}
