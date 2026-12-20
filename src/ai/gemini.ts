import { GoogleGenAI, Content } from '@google/genai';
import { config } from '../config';

const MAX_HISTORY_MESSAGES = 20; // Tối đa 10 lượt hỏi - đáp mỗi người dùng
const SESSION_TTL_MS = 60 * 60 * 1000; // Tự xóa lịch sử sau 1 giờ không tương tác

interface UserSession {
  history: Content[];
  lastActiveAt: number;
}

const sessions = new Map<string, UserSession>();

let aiClient: GoogleGenAI | null = null;

function getClient(): GoogleGenAI {
  if (!config.gemini.apiKey) {
    throw new Error('Thiếu GEMINI_API_KEY trong file .env');
  }
  if (!aiClient) {
    aiClient = new GoogleGenAI({ apiKey: config.gemini.apiKey });
  }
  return aiClient;
}

export function clearUserSession(userId: string): void {
  sessions.delete(userId);
}

function getOrCreateSession(userId: string): UserSession {
  const now = Date.now();

  // Dọn các session đã hết hạn
  for (const [id, session] of sessions.entries()) {
    if (now - session.lastActiveAt > SESSION_TTL_MS) {
      sessions.delete(id);
    }
  }

  let session = sessions.get(userId);
  if (!session) {
    session = { history: [], lastActiveAt: now };
    sessions.set(userId, session);
  } else {
    session.lastActiveAt = now;
  }

  return session;
}

/**
 * Sinh câu trả lời bằng Google Gemini, có lưu ngữ cảnh hội thoại theo từng userId.
 */
export async function generateAiReply(userId: string, userMessage: string): Promise<string> {
  const trimmed = userMessage.trim();

  if (trimmed.toLowerCase() === '/reset' || trimmed.toLowerCase() === '/clear') {
    clearUserSession(userId);
    return 'Đã xóa lịch sử trò chuyện. Bạn cần mình hỗ trợ gì mới nào?';
  }

  const session = getOrCreateSession(userId);
  const contents: Content[] = [
    ...session.history,
    { role: 'user', parts: [{ text: trimmed }] },
  ];

  const response = await getClient().models.generateContent({
    model: config.gemini.model,
    contents,
    config: {
      systemInstruction: config.gemini.systemPrompt,
    },
  });

  const replyText =
    response.text?.trim() || 'Xin lỗi, mình chưa thể trả lời lúc này. Bạn thử lại giúp mình nhé!';

  session.history.push(
    { role: 'user', parts: [{ text: trimmed }] },
    { role: 'model', parts: [{ text: replyText }] }
  );

  if (session.history.length > MAX_HISTORY_MESSAGES) {
    session.history = session.history.slice(-MAX_HISTORY_MESSAGES);
  }

  return replyText;
}
