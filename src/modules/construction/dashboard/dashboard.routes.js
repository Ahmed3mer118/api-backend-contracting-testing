import { Router } from 'express';
import { dashboardService } from './dashboard.service.js';
import { authenticate, requirePermission, CONSTRUCTION_PERMISSIONS } from '../../../core/middleware/auth.js';

const router = Router();
router.use(authenticate, requirePermission(CONSTRUCTION_PERMISSIONS.DASHBOARD_VIEW));

router.get('/', async (req, res, next) => {
  try {
    const overview = await dashboardService.getOverview(req.query);
    res.json({ success: true, data: overview });
  } catch (err) { next(err); }
});

export default router;
