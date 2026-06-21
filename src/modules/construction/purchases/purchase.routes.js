import { Router } from 'express';
import { body, param } from 'express-validator';
import { purchaseService } from './purchase.service.js';
import { validate } from '../../../shared/middleware/validate.js';
import { authenticate, requirePermission, CONSTRUCTION_PERMISSIONS } from '../../../core/middleware/auth.js';

const router = Router({ mergeParams: true });
router.use(authenticate, requirePermission(CONSTRUCTION_PERMISSIONS.PURCHASES_MANAGE));

router.get('/', async (req, res, next) => {
  try {
    const data = await purchaseService.list(req.params.projectId, req.query);
    const totals = await purchaseService.getTotals(req.params.projectId, req.query);
    res.json({ success: true, data, totals });
  } catch (err) { next(err); }
});

router.get('/:id', param('id').isUUID(), validate, async (req, res, next) => {
  try {
    const purchase = await purchaseService.getById(req.params.id);
    res.json({ success: true, data: purchase });
  } catch (err) { next(err); }
});

router.post('/', [
  body('supplier_name').trim().notEmpty(),
  body('payment_type').isIn(['cash', 'credit']),
  body('items').optional().isArray(),
], validate, async (req, res, next) => {
  try {
    const purchase = await purchaseService.create({ ...req.body, project_id: req.params.projectId });
    res.status(201).json({ success: true, data: purchase });
  } catch (err) { next(err); }
});

router.put('/:id', param('id').isUUID(), validate, async (req, res, next) => {
  try {
    const purchase = await purchaseService.update(req.params.id, req.body);
    res.json({ success: true, data: purchase });
  } catch (err) { next(err); }
});

router.delete('/:id', param('id').isUUID(), validate, async (req, res, next) => {
  try {
    await purchaseService.delete(req.params.id);
    res.json({ success: true, message: 'Purchase deleted' });
  } catch (err) { next(err); }
});

export default router;
