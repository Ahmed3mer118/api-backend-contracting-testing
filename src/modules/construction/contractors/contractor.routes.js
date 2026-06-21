import { Router } from 'express';
import { body, param } from 'express-validator';
import { contractorService } from '../parties/party.service.js';
import { validate } from '../../../shared/middleware/validate.js';
import { authenticate, requirePermission, CONSTRUCTION_PERMISSIONS } from '../../../core/middleware/auth.js';

const router = Router({ mergeParams: true });
router.use(authenticate, requirePermission(CONSTRUCTION_PERMISSIONS.CONTRACTORS_MANAGE));

router.get('/', async (req, res, next) => {
  try {
    const data = await contractorService.listPayments(req.params.projectId, req.query);
    const totals = await contractorService.getTotals(req.params.projectId, req.query);
    res.json({ success: true, data, totals });
  } catch (err) { next(err); }
});

router.get('/entities', async (req, res, next) => {
  try {
    const data = await contractorService.listEntities(req.params.projectId);
    res.json({ success: true, data });
  } catch (err) { next(err); }
});

router.post('/entities', [
  body('name_ar').trim().notEmpty(),
  body('name_en').trim().notEmpty(),
], validate, async (req, res, next) => {
  try {
    const entity = await contractorService.createEntity(req.params.projectId, req.body);
    res.status(201).json({ success: true, data: entity });
  } catch (err) { next(err); }
});

router.post('/:entityId/payments', param('entityId').isUUID(), [
  body('payment_amount').optional({ values: 'null' }).default(0).isFloat({ min: 0 }),
  body('due_amount').optional({ values: 'null' }).default(0).isFloat({ min: 0 }),
  body('transaction_date').optional(),
  body('notes').optional({ nullable: true }),
], validate, async (req, res, next) => {
  try {
    const payment = await contractorService.addPayment(req.params.projectId, req.params.entityId, req.body);
    res.status(201).json({ success: true, data: payment });
  } catch (err) { next(err); }
});

const paymentBodyRules = [
  body('payment_amount').optional({ values: 'null' }).default(0).isFloat({ min: 0 }),
  body('due_amount').optional({ values: 'null' }).default(0).isFloat({ min: 0 }),
  body('transaction_date').optional(),
  body('notes').optional({ nullable: true }),
];

router.put('/payments/:paymentId', param('paymentId').isUUID(), paymentBodyRules, validate, async (req, res, next) => {
  try {
    const payment = await contractorService.updatePayment(req.params.projectId, req.params.paymentId, req.body);
    res.json({ success: true, data: payment });
  } catch (err) { next(err); }
});

router.delete('/payments/:paymentId', param('paymentId').isUUID(), validate, async (req, res, next) => {
  try {
    await contractorService.deletePayment(req.params.projectId, req.params.paymentId);
    res.json({ success: true, message: 'Payment deleted' });
  } catch (err) { next(err); }
});

export default router;
