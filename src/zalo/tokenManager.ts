import fs from 'fs';
import path from 'path';
import { config } from '../config';

interface StoredTokens {
  accessToken: string;
  refreshToken: string;
  updatedAt: string;
}

const TOKEN_STORE_PATH = path.resolve(process.cwd(), '.zalo-tokens.json');

class ZaloTokenManager {
  private accessToken: string = config.zalo.accessToken;
  private refreshToken: string = config.zalo.refreshToken;
  private refreshingPromise: Promise<string> | null = null;

  constructor() {
    this.loadFromDisk();
  }

  private loadFromDisk(): void {
    try {
      if (!fs.existsSync(TOKEN_STORE_PATH)) return;
      const raw = fs.readFileSync(TOKEN_STORE_PATH, 'utf8');
      const data = JSON.parse(raw) as Partial<StoredTokens>;
      if (data.accessToken) this.accessToken = data.accessToken;
      if (data.refreshToken) this.refreshToken = data.refreshToken;
    } catch (error) {
      console.warn('[ZaloTokenManager] Không thể đọc .zalo-tokens.json:', error);
    }
  }

  private saveToDisk(): void {
    try {
      const payload: StoredTokens = {
        accessToken: this.accessToken,
        refreshToken: this.refreshToken,
        updatedAt: new Date().toISOString(),
      };
      fs.writeFileSync(TOKEN_STORE_PATH, JSON.stringify(payload, null, 2), 'utf8');
    } catch (error) {
      console.warn('[ZaloTokenManager] Không thể lưu .zalo-tokens.json:', error);
    }
  }

  public getAccessToken(): string {
    return this.accessToken;
  }

  public canRefresh(): boolean {
    return Boolean(this.refreshToken && config.zalo.appId && config.zalo.appSecret);
  }

  /**
   * Tự động gia hạn Zalo OA Access Token bằng OAuth v4 Refresh Token.
   * Lưu ý: Mỗi lần refresh, Zalo cấp một cặp access_token và refresh_token mới.
   */
  public async refreshAccessToken(): Promise<string> {
    if (this.refreshingPromise) {
      return this.refreshingPromise;
    }

    if (!this.canRefresh()) {
      throw new Error(
        'Không thể gia hạn token: thiếu ZALO_OA_REFRESH_TOKEN, ZALO_APP_ID hoặc ZALO_APP_SECRET.'
      );
    }

    this.refreshingPromise = (async () => {
      const body = new URLSearchParams({
        refresh_token: this.refreshToken,
        app_id: config.zalo.appId,
        grant_type: 'refresh_token',
      });

      const response = await fetch('https://oauth.zaloapp.com/v4/oa/access_token', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/x-www-form-urlencoded',
          secret_key: config.zalo.appSecret,
        },
        body: body.toString(),
      });

      const data = (await response.json()) as {
        access_token?: string;
        refresh_token?: string;
        error?: number;
        error_name?: string;
        error_description?: string;
      };

      if (!response.ok || !data.access_token) {
        throw new Error(
          `Gia hạn Zalo OA token thất bại: ${data.error_name || response.status} - ${
            data.error_description || JSON.stringify(data)
          }`
        );
      }

      this.accessToken = data.access_token;
      if (data.refresh_token) {
        this.refreshToken = data.refresh_token;
      }
      this.saveToDisk();
      console.log('[ZaloTokenManager] Đã gia hạn Zalo OA Access Token thành công.');
      return this.accessToken;
    })();

    try {
      return await this.refreshingPromise;
    } finally {
      this.refreshingPromise = null;
    }
  }
}

export const zaloTokenManager = new ZaloTokenManager();
