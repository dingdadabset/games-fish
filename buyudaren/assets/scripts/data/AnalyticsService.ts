import { sys } from 'cc';

const ANALYTICS_SESSION_KEY = 'capture_fish_analytics_session_v1';

type AnalyticsSession = {
  installAt: number;
  lastSeenAt: number;
  sessionCount: number;
};

export class AnalyticsService {
  private static baseUrl = 'http://localhost:8080';
  private static session = this.loadSession();

  static setBaseUrl(baseUrl: string): void {
    this.baseUrl = baseUrl.replace(/\/+$/, '') || 'http://localhost:8080';
  }

  static startSession(): void {
    const now = Date.now();
    this.session = {
      installAt: this.session.installAt || now,
      lastSeenAt: now,
      sessionCount: this.session.sessionCount + 1,
    };
    this.saveSession();
    this.track('session_start', {
      sessionCount: this.session.sessionCount,
      daysSinceInstall: Math.floor((now - this.session.installAt) / 86400000),
    });
  }

  static logException(error: unknown, context: Record<string, unknown> = {}): void {
    const message = error instanceof Error ? error.message : String(error);
    const stack = error instanceof Error ? error.stack?.slice(0, 1200) : undefined;
    this.track('exception', { ...context, message, stack });
  }

  static track(event: string, properties: Record<string, unknown> = {}): void {
    const payload = {
      event,
      properties,
      clientTime: Date.now(),
      sessionCount: this.session.sessionCount,
      installAt: this.session.installAt,
    };
    void fetch(`${this.baseUrl}/api/analytics/events`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    }).catch(() => {
      console.debug('analytics offline', event, properties);
    });
  }

  private static loadSession(): AnalyticsSession {
    try {
      const raw = sys.localStorage.getItem(ANALYTICS_SESSION_KEY);
      if (!raw) {
        const now = Date.now();
        return { installAt: now, lastSeenAt: now, sessionCount: 0 };
      }
      const data = JSON.parse(raw) as Partial<AnalyticsSession>;
      const now = Date.now();
      return {
        installAt: typeof data.installAt === 'number' ? data.installAt : now,
        lastSeenAt: typeof data.lastSeenAt === 'number' ? data.lastSeenAt : now,
        sessionCount: typeof data.sessionCount === 'number' ? Math.max(0, Math.floor(data.sessionCount)) : 0,
      };
    } catch (error) {
      const now = Date.now();
      return { installAt: now, lastSeenAt: now, sessionCount: 0 };
    }
  }

  private static saveSession(): void {
    try {
      sys.localStorage.setItem(ANALYTICS_SESSION_KEY, JSON.stringify(this.session));
    } catch (error) {
      console.warn('Failed to save analytics session', error);
    }
  }
}
