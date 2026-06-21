import { Router } from 'express';
import { body, param } from 'express-validator';
import { bankService } from './bank.service.js';
import { validate } from '../../../shared/middleware/validate.js';
import { authenticate, requirePermission, CONSTRUCTION_PERMISSIONS } from '../../../core/middleware/auth.js';

const router = Router({ mergeParams: true });

router.use(authenticate);
router.use(requirePermission(CONSTRUCTION_PERMISSIONS.BANKS_MANAGE));

router.get('/', async (req, res, next) => {
  try {
    const banks = await bankService.list(req.params.projectId, req.query);
    const summary = await bankService.getSummary(req.params.projectId, req.query);
    res.json({ success: true, data: banks, totals: summary });
  } catch (err) {
    next(err);
  }
});

router.get('/summary', async (req, res, next) => {
  try {
    const summary = await bankService.getSummary(req.params.projectId, req.query);
    res.json({ success: true, data: summary });
  } catch (err) {
    next(err);
  }
});

router.post(
  '/',
  [
    body('name_ar').trim().notEmpty(),
    body('name_en').trim().notEmpty(),
    body('interest_rate').optional().isFloat({ min: 0, max: 1 }),
  ],
  validate,
  async (req, res, next) => {
    try {
      const bank = await bankService.createBank({
        ...req.body,
        project_id: req.params.projectId,
        interest_rate: Number(req.body.interest_rate) || 0,
      });
      res.status(201).json({ success: true, data: bank });
    } catch (err) {
      next(err);
    }
  }
);

router.put('/:id', param('id').isUUID(), [
  body('name_ar').optional().trim().notEmpty(),
  body('name_en').optional().trim().notEmpty(),
  body('interest_rate').optional().isFloat({ min: 0, max: 1 }),
], validate, async (req, res, next) => {
  try {
    const bank = await bankService.updateBank(req.params.id, req.body);
    res.json({ success: true, data: bank });
  } catch (err) {
    next(err);
  }
});

router.delete('/:id', param('id').isUUID(), validate, async (req, res, next) => {
  try {
    await bankService.deleteBank(req.params.id);
    res.json({ success: true, message: 'Bank deleted' });
  } catch (err) {
    next(err);
  }
});

router.post(
  '/:bankId/transactions',
  param('bankId').isUUID(),
  [
    body('type').isIn(['deposit', 'withdrawal', 'expense', 'interest']),
    body('amount').isFloat({ min: 0 }),
  ],
  validate,
  async (req, res, next) => {
    try {
      const tx = await bankService.addTransaction(req.params.bankId, {
        ...req.body,
        project_id: req.params.projectId,
      });
      res.status(201).json({ success: true, data: tx });
    } catch (err) {
      next(err);
    }
  }
);

router.put(
  '/:bankId/transactions/:txId',
  param('bankId').isUUID(),
  param('txId').isUUID(),
  [
    body('type').optional().isIn(['deposit', 'withdrawal', 'expense', 'interest']),
    body('amount').optional().isFloat({ min: 0 }),
  ],
  validate,
  async (req, res, next) => {
    try {
      const tx = await bankService.updateTransaction(req.params.txId, req.body);
      res.json({ success: true, data: tx });
    } catch (err) {
      next(err);
    }
  }
);

router.delete(
  '/:bankId/transactions/:txId',
  param('bankId').isUUID(),
  param('txId').isUUID(),
  validate,
  async (req, res, next) => {
    try {
      await bankService.deleteTransaction(req.params.txId);
      res.json({ success: true, message: 'Transaction deleted' });
    } catch (err) {
      next(err);
    }
  }
);

router.get('/:bankId/transactions', param('bankId').isUUID(), validate, async (req, res, next) => {
  try {
    const transactions = await bankService.getTransactions(req.params.bankId, req.query);
    res.json({ success: true, data: transactions });
  } catch (err) {
    next(err);
  }
});

export default router;
