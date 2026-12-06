import test from 'node:test';
import assert from 'node:assert/strict';
import { createApp } from '../app.js';
import { askWorkshopAssistant } from '../services/aiService.js';
import { AppError, errorHandler, notFoundHandler } from '../middleware/errorMiddleware.js';

test('createApp initializes Express app cleanly without any database dependency', () => {
  const app = createApp();
  assert.equal(typeof app, 'function');
});

test('askWorkshopAssistant validates empty query and falls back cleanly when Ollama is offline', async () => {
  await assert.rejects(() => askWorkshopAssistant({ query: '   ' }), /Question is required/);

  const res = await askWorkshopAssistant({
    query: 'How much did I bill today?',
    language: 'en',
    facts: { today: { billedTotal: 500 } },
  });
  assert.equal(typeof res.aiUsed, 'boolean');
  assert.ok('answer' in res);
});

test('errorHandler and notFoundHandler return clean JSON responses', () => {
  const mkRes = () => {
    const out = { statusCode: 200, body: null, headersSent: false };
    out.status = (c) => {
      out.statusCode = c;
      return out;
    };
    out.json = (b) => {
      out.body = b;
      return out;
    };
    return out;
  };

  const res404 = mkRes();
  notFoundHandler({ method: 'GET', originalUrl: '/api/unknown' }, res404);
  assert.equal(res404.statusCode, 404);

  const resCors = mkRes();
  errorHandler(new AppError('Cross-origin request blocked by CORS.', 403), {}, resCors, () => {});
  assert.equal(resCors.statusCode, 403);

  const resUnknown = mkRes();
  errorHandler(new Error('internal secret details'), {}, resUnknown, () => {});
  assert.equal(resUnknown.statusCode, 500);
  assert.equal(resUnknown.body.message, 'Something went wrong. Please try again.');
});
