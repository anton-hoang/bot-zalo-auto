import express, { Request, Response } from 'express';
import { config, validateStartupConfig } from './config';
import { verifyZaloWebhookSignature } from './zalo/signature';
import { sendZaloTextMessage } from './zalo/api';
import { generateAiReply } from './ai/gemini';

interface ZaloWebhookPayload {
  app_id?: string;
  event_name?: string;
  timestamp?: string;
  sender?: {
    id?: string;
  };
  recipient?: {
    id?: string;
  };
  message?: {
    msg_id?: string;
    text?: string;
  };
}

interface RawBodyRequest extends Request {
  rawBody?: string;
}

const app = express();

// Lưu lại rawBody để kiểm tra chữ ký HMAC/SHA256 từ Zalo Webhook
app.use(
  express.json({
    verify: (req, _res, buf) => {
      (req as RawBodyRequest).rawBody = buf.toString('utf8');
    },
  })
);

// Chống xử lý trùng tin nhắn nếu Zalo retry webhook
const processedMessageIds = new Set<string>();
const MAX_PROCESSED_CACHE = 1000;

function markMessageProcessed(msgId: string): boolean {
  if (processedMessageIds.has(msgId)) {
    return false;
  }
  processedMessageIds.add(msgId);
  if (processedMessageIds.size > MAX_PROCESSED_CACHE) {
    const firstKey = processedMessageIds.values().next().value;
    if (firstKey) processedMessageIds.delete(firstKey);
  }
  return true;
}

app.get('/health', (_req: Request, res: Response) => {
  res.status(200).json({ status: 'ok', service: 'zalo-oa-bot' });
});

// Zalo có thể gọi GET để kiểm tra endpoint khi cấu hình Webhook
app.get('/webhook', (_req: Request, res: Response) => {
  res.status(200).send('Zalo OA Webhook is active');
});

app.post('/webhook', (req: RawBodyRequest, res: Response) => {
  const payload = (req.body || {}) as ZaloWebhookPayload;
  const rawBody = req.rawBody || JSON.stringify(payload);
  const signature = req.header('X-ZEvent-Signature');

  const isValid = verifyZaloWebhookSignature(
    rawBody,
    signature,
    payload.app_id,
    payload.timestamp
  );

  if (!isValid) {
    console.warn('[Webhook] Từ chối request vì chữ ký X-ZEvent-Signature không hợp lệ.');
    res.status(401).json({ error: 'Invalid signature' });
    return;
  }

  // Phản hồi 200 OK ngay lập tức (Zalo yêu cầu webhook phản hồi trong < 2 giây)
  res.status(200).json({ received: true });

  // Xử lý bất đồng bộ sự kiện người dùng gửi tin nhắn văn bản
  if (payload.event_name === 'user_send_text') {
    const userId = payload.sender?.id;
    const text = payload.message?.text;
    const msgId = payload.message?.msg_id;

    if (!userId || !text) return;
    if (msgId && !markMessageProcessed(msgId)) {
      console.log(`[Webhook] Bỏ qua tin nhắn trùng lặp msg_id=${msgId}`);
      return;
    }

    void handleIncomingText(userId, text);
  } else if (payload.event_name === 'follow') {
    const userId = payload.sender?.id;
    if (userId) {
      void sendZaloTextMessage(
        userId,
        'Chào bạn! Cảm ơn bạn đã quan tâm OA. Bạn cứ nhắn câu hỏi bất kỳ để mình hỗ trợ nhé (gõ /reset để bắt đầu cuộc trò chuyện mới).'
      ).catch((err) => console.error('[Webhook] Lỗi gửi lời chào follow:', err));
    }
  }
});

async function handleIncomingText(userId: string, text: string): Promise<void> {
  try {
    console.log(`[Zalo -> Bot] user=${userId}: ${text}`);
    const reply = await generateAiReply(userId, text);
    await sendZaloTextMessage(userId, reply);
    console.log(`[Bot -> Zalo] user=${userId}: ${reply.slice(0, 120)}${reply.length > 120 ? '...' : ''}`);
  } catch (error) {
    console.error(`[Error] Xử lý tin nhắn thất bại cho user=${userId}:`, error);
    try {
      await sendZaloTextMessage(
        userId,
        'Xin lỗi, hệ thống đang gặp sự cố nhỏ. Bạn vui lòng thử lại sau ít phút nhé!'
      );
    } catch (sendError) {
      console.error('[Error] Không thể gửi tin nhắn báo lỗi:', sendError);
    }
  }
}

validateStartupConfig();

app.listen(config.port, () => {
  console.log(`🚀 Zalo OA Bot đang chạy tại http://localhost:${config.port}`);
  console.log(`📡 Webhook endpoint: http://localhost:${config.port}/webhook`);
});
