import crypto from 'crypto';
import { config } from '../config';

/**
 * Xác thực chữ ký MAC từ Zalo Webhook.
 * Công thức chính thức của Zalo:
 *   mac = "mac=" + sha256(appId + rawBody + timestamp + oaSecretKey)
 * Header gửi lên: X-ZEvent-Signature
 */
export function verifyZaloWebhookSignature(
  rawBody: string,
  signatureHeader: string | undefined,
  appId: string | undefined,
  timestamp: string | undefined
): boolean {
  const oaSecretKey = config.zalo.oaSecretKey;

  // Nếu chưa cấu hình ZALO_OA_SECRET_KEY thì bỏ qua bước check (tiện cho test local)
  if (!oaSecretKey) {
    return true;
  }

  if (!signatureHeader || !appId || !timestamp) {
    return false;
  }

  const expectedHash = crypto
    .createHash('sha256')
    .update(`${appId}${rawBody}${timestamp}${oaSecretKey}`)
    .digest('hex');

  const expectedSignature = `mac=${expectedHash}`;

  const actualBuf = Buffer.from(signatureHeader, 'utf8');
  const expectedBuf = Buffer.from(expectedSignature, 'utf8');

  if (actualBuf.length !== expectedBuf.length) {
    return false;
  }

  return crypto.timingSafeEqual(actualBuf, expectedBuf);
}
