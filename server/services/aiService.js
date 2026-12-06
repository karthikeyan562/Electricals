import env from '../config/env.js';
import { AppError } from '../middleware/errorMiddleware.js';

async function queryOllama(prompt) {
  if (!env.ollamaUrl) return null;
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 3000);
  try {
    const res = await fetch(`${env.ollamaUrl}/api/generate`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      signal: controller.signal,
      body: JSON.stringify({
        model: env.ollamaModel,
        prompt,
        stream: false,
      }),
    });
    if (!res.ok) return null;
    const data = await res.json();
    const text = String(data?.response || '').trim();
    return text || null;
  } catch {
    return null;
  } finally {
    clearTimeout(timeout);
  }
}

export async function askWorkshopAssistant({ query, language = 'en', facts = null }) {
  const cleanQuery = String(query || '').trim();
  if (!cleanQuery) {
    throw new AppError('Question is required.', 400);
  }

  const lang = language === 'ta' ? 'ta' : 'en';
  const prompt = [
    `You are the My Electrical workshop assistant. Answer in natural ${
      lang === 'ta' ? 'Tamil' : 'English'
    }.`,
    'STRICT RULES: Use ONLY the verified numbers and names in the JSON facts below. Never invent stock quantities, prices, or customer names. Keep the answer concise and clear for a workshop electrician.',
    `Verified Workshop Data: ${JSON.stringify(facts || {})}`,
    `User Question: ${cleanQuery}`,
  ].join('\n\n');

  const ollamaResponse = await queryOllama(prompt);

  return {
    answer: ollamaResponse,
    aiUsed: Boolean(ollamaResponse),
  };
}
