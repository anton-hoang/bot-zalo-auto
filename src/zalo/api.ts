import { zaloTokenManager } from './tokenManager';

const ZALO_CS_MESSAGE_ENDPOINT = 'https://openapi.zalo.me/v3.0/oa/message/cs';
const ZALO_MAX_TEXT_LENGTH = 2000;

interface ZaloApiResponse {
  error: number;
  message: string;
  data?: {
    message_id?: string;
    user_id?: string;
  };
}

/**
 * Cắt tin nhắn dài hơn 2000 ký tự (giới hạn của Zalo OA CS API) thành nhiều đoạn gọn gàng.
 */
function splitMessage(text: string, maxLength = ZALO_MAX_TEXT_LENGTH): string[] {
  const trimmed = text.trim();
  if (trimmed.length <= maxLength) {
    return [trimmed];
  }

  const chunks: string[] = [];
  let remaining = trimmed;

  while (remaining.length > maxLength) {
    let splitAt = remaining.lastIndexOf('\n', maxLength);
    if (splitAt < maxLength * 0.5) {
      splitAt = remaining.lastIndexOf(' ', maxLength);
    }
    if (splitAt <= 0) {
      splitAt = maxLength;
    }

    chunks.push(remaining.slice(0, splitAt).trim());
    remaining = remaining.slice(splitAt).trim();
  }

  if (remaining.length > 0) {
    chunks.push(remaining);
  }

  return chunks;
}

async function sendSingleTextChunk(userId: string, text: string, allowRetry = true): Promise<void> {
  let accessToken = zaloTokenManager.getAccessToken();
  if (!accessToken && zaloTokenManager.canRefresh()) {
    accessToken = await zaloTokenManager.refreshAccessToken();
  }

  if (!accessToken) {
    throw new Error('Chưa có ZALO_OA_ACCESS_TOKEN để gửi tin nhắn.');
  }

  const response = await fetch(ZALO_CS_MESSAGE_ENDPOINT, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      access_token: accessToken,
    },
    body: JSON.stringify({
      recipient: { user_id: userId },
      message: { text },
    }),
  });

  const data = (await response.json()) as ZaloApiResponse;

  // Mã lỗi -216 là Access Token hết hạn hoặc không hợp lệ trên Zalo OA API
  if ((data.error === -216 || response.status === 401) && allowRetry && zaloTokenManager.canRefresh()) {
    console.warn('[ZaloAPI] Access Token hết hạn, đang tự động refresh và gửi lại...');
    await zaloTokenManager.refreshAccessToken();
    return sendSingleTextChunk(userId, text, false);
  }

  if (!response.ok || data.error !== 0) {
    throw new Error(`Zalo API lỗi (error=${data.error}): ${data.message}`);
  }
}

/**
 * Gửi tin nhắn văn bản tới người dùng qua Zalo OA Customer Service API v3.0.
 */
export async function sendZaloTextMessage(userId: string, text: string): Promise<void> {
  const chunks = splitMessage(text);
  for (const chunk of chunks) {
    await sendSingleTextChunk(userId, chunk);
  }
}
