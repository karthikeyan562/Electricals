import { askWorkshopAssistant } from '../services/aiService.js';

export async function queryAssistant(req, res) {
  const result = await askWorkshopAssistant(req.user.workshopId, req.body || {});
  res.json({ success: true, ...result });
}

