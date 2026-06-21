import { Router } from 'express';
import { reportService } from './report.service.js';
import { authenticate, requirePermission, CONSTRUCTION_PERMISSIONS } from '../../../core/middleware/auth.js';

const router = Router({ mergeParams: true });
router.use(authenticate, requirePermission(CONSTRUCTION_PERMISSIONS.REPORTS_VIEW));

router.get('/profit', async (req, res, next) => {
  try {
    const report = await reportService.getProfitReport(req.params.projectId, req.query);
    res.json({ success: true, data: report });
  } catch (err) { next(err); }
});

router.get('/full', async (req, res, next) => {
  try {
    const report = await reportService.getFullReports(req.params.projectId, req.query);
    res.json({ success: true, data: report });
  } catch (err) { next(err); }
});

router.get('/daily-journal', async (req, res, next) => {
  try {
    const summary = await reportService.getDailyJournalSummary(req.params.projectId, req.query);
    res.json({ success: true, data: summary });
  } catch (err) { next(err); }
});

export default router;
