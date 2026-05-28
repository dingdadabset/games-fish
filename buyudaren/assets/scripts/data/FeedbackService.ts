import { AccountSaveService } from './AccountSaveService';

export type FeedbackCategory = 'bug' | 'balance' | 'ui' | 'account' | 'other';
export type FeedbackSource = 'battle_hud' | 'result_panel';

export type FeedbackContext = {
  gameMode: 'single' | 'multi';
  themeId: string;
  roomId: string;
  cannonLevel: number;
  coins: number;
  score: number;
  configVersion: string;
};

export type FeedbackSubmission = {
  message: string;
  category: FeedbackCategory;
  source: FeedbackSource;
  guestId?: string;
  context: FeedbackContext;
};

export type FeedbackResponse = {
  ok: true;
  feedbackId: string;
  receivedAt: number;
};

export class FeedbackService {
  private static baseUrl = 'http://localhost:8080';

  static setBaseUrl(baseUrl: string): void {
    this.baseUrl = baseUrl.replace(/\/+$/, '') || 'http://localhost:8080';
  }

  static async submit(payload: FeedbackSubmission): Promise<FeedbackResponse> {
    const token = AccountSaveService.getStoredToken();
    const response = await fetch(`${this.baseUrl}/api/feedback`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: JSON.stringify({
        ...payload,
        clientTime: Date.now(),
      }),
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok || data.ok !== true) {
      throw new Error(typeof data.message === 'string' && data.message ? data.message : '反馈提交失败，请稍后再试。');
    }
    return data as FeedbackResponse;
  }
}
