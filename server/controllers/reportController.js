import { exportWorkshopBackup, getWorkshopReports } from '../services/reportService.js';

export async function getReports(req, res) {
  const report = await getWorkshopReports(req.user.workshopId, {
    period: req.query.period || 'daily',
  });
  res.json({ success: true, report });
}

export async function getBackup(req, res) {
  const backup = await exportWorkshopBackup(req.user.workshopId);
  res.json({ success: true, backup });
}

