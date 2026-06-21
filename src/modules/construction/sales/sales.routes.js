import { Router } from 'express';
import { body, param } from 'express-validator';
import { salesService } from './sales.service.js';
import { validate } from '../../../shared/middleware/validate.js';
import { authenticate, requirePermission, CONSTRUCTION_PERMISSIONS } from '../../../core/middleware/auth.js';

const router = Router({ mergeParams: true });
router.use(authenticate, requirePermission(CONSTRUCTION_PERMISSIONS.SALES_MANAGE));

router.get('/', async (req, res, next) => {
  try {
    const data = await salesService.list(req.params.projectId, req.query);
    const totals = await salesService.getTotals(req.params.projectId, req.query);
    res.json({ success: true, data, totals });
  } catch (err) { next(err); }
});

router.post('/', [
  body('client_name').trim().notEmpty(),
  body('amount').isFloat({ min: 0 }),
  body('payment_type').isIn(['cash', 'credit']),
  body('invoice_date').optional().isISO8601(),
], validate, async (req, res, next) => {
  try {
    const sale = await salesService.create({ ...req.body, project_id: req.params.projectId });
    res.status(201).json({ success: true, data: sale });
  } catch (err) { next(err); }
});

router.put('/:id', param('id').isUUID(), validate, async (req, res, next) => {
  try {
    const sale = await salesService.update(req.params.id, req.body);
    res.json({ success: true, data: sale });
  } catch (err) { next(err); }
});

router.delete('/:id', param('id').isUUID(), validate, async (req, res, next) => {
  try {
    await salesService.delete(req.params.id);
    res.json({ success: true, message: 'Sale deleted' });
  } catch (err) { next(err); }
});

export default router;
