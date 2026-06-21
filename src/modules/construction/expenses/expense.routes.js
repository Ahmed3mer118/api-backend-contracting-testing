import { Router } from 'express';
import { body, param } from 'express-validator';
import { expenseService } from './expense.service.js';
import { validate } from '../../../shared/middleware/validate.js';
import { authenticate, requirePermission, CONSTRUCTION_PERMISSIONS } from '../../../core/middleware/auth.js';

const router = Router({ mergeParams: true });
router.use(authenticate, requirePermission(CONSTRUCTION_PERMISSIONS.EXPENSES_MANAGE));

router.get('/', async (req, res, next) => {
  try {
    const data = await expenseService.list(req.params.projectId, req.query);
    const totals = await expenseService.getTotals(req.params.projectId, req.query);
    res.json({ success: true, data, totals });
  } catch (err) { next(err); }
});

router.post('/', [
  body('description_ar').trim().notEmpty(),
  body('description_en').trim().notEmpty(),
  body('payment_amount').isFloat({ min: 0 }),
  body('due_amount').optional().isFloat({ min: 0 }),
], validate, async (req, res, next) => {
  try {
    const expense = await expenseService.create({ ...req.body, project_id: req.params.projectId });
    res.status(201).json({ success: true, data: expense });
  } catch (err) { next(err); }
});

router.put('/:id', param('id').isUUID(), [
  body('description_ar').optional().trim().notEmpty(),
  body('description_en').optional().trim().notEmpty(),
  body('payment_amount').optional().isFloat({ min: 0 }),
  body('due_amount').optional().isFloat({ min: 0 }),
  body('transaction_date').optional().isISO8601(),
], validate, async (req, res, next) => {
  try {
    const expense = await expenseService.update(req.params.id, req.body);
    res.json({ success: true, data: expense });
  } catch (err) { next(err); }
});

router.delete('/:id', param('id').isUUID(), validate, async (req, res, next) => {
  try {
    await expenseService.delete(req.params.id);
    res.json({ success: true, message: 'Expense deleted' });
  } catch (err) { next(err); }
});

export default router;
