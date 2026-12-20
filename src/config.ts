import dotenv from 'dotenv';

dotenv.config();

export const config = {
  port: Number(process.env.PORT) || 3000,
  zalo: {
    appId: process.env.ZALO_APP_ID?.trim() || '',
    appSecret: process.env.ZALO_APP_SECRET?.trim() || '',
    oaSecretKey: process.env.ZALO_OA_SECRET_KEY?.trim() || '',
    accessToken: process.env.ZALO_OA_ACCESS_TOKEN?.trim() || '',
    refreshToken: process.env.ZALO_OA_REFRESH_TOKEN?.trim() || '',
  },
  gemini: {
    apiKey: process.env.GEMINI_API_KEY?.trim() || '',
    model: process.env.GEMINI_MODEL?.trim() || 'gemini-2.5-flash',
    systemPrompt:
      process.env.SYSTEM_PROMPT?.trim() ||
      'Bạn là trợ lý ảo thân thiện trên Zalo Official Account. Hãy trả lời ngắn gọn, rõ ràng, lịch sự bằng tiếng Việt.',
  },
};

export function validateStartupConfig(): void {
  const missing: string[] = [];
  if (!config.zalo.accessToken && !config.zalo.refreshToken) {
    missing.push('ZALO_OA_ACCESS_TOKEN (hoặc ZALO_OA_REFRESH_TOKEN)');
  }
  if (!config.gemini.apiKey) {
    missing.push('GEMINI_API_KEY');
  }

  if (missing.length > 0) {
    console.warn(
      `[WARN] Thiếu biến môi trường: ${missing.join(', ')}. Hãy sao chép .env.example thành .env và điền đầy đủ thông tin.`
    );
  }
}
