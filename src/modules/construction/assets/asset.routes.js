import { Router } from 'express';
import { body, param, query } from 'express-validator';
import { assetService } from './asset.service.js';
import { validate } from '../../../shared/middleware/validate.js';
import { authenticate, requirePermission, CONSTRUCTION_PERMISSIONS } from '../../../core/middleware/auth.js';

const router = Router({ mergeParams: true });

router.use(authenticate);
router.use(requirePermission(CONSTRUCTION_PERMISSIONS.ASSETS_MANAGE));

router.get('/', async (req, res, next) => {
  try {
    const { projectId } = req.params;
    const assets = await assetService.list(projectId, req.query);
    const totals = await assetService.getTotals(projectId, req.query);
    res.json({ success: true, data: assets, totals });
  } catch (err) {
    next(err);
  }
});

router.get('/:id', param('id').isUUID(), validate, async (req, res, next) => {
  try {
    const asset = await assetService.getById(req.params.id);
    res.json({ success: true, data: asset });
  } catch (err) {
    next(err);
  }
});

router.post(
  '/',
  [
    body('name_ar').trim().notEmpty(),
    body('name_en').trim().notEmpty(),
    body('value').isFloat({ min: 0 }),
    body('depreciation_rate').optional().isFloat({ min: 0, max: 1 }),
    body('transaction_date').optional().isISO8601(),
  ],
  validate,
  async (req, res, next) => {
    try {
      const asset = await assetService.create({
        ...req.body,
        project_id: req.params.projectId,
      });
      res.status(201).json({ success: true, data: asset });
    } catch (err) {
      next(err);
    }
  }
);

router.put('/:id', param('id').isUUID(), validate, async (req, res, next) => {
  try {
    const asset = await assetService.update(req.params.id, req.body);
    res.json({ success: true, data: asset });
  } catch (err) {
    next(err);
  }
});

router.delete('/:id', param('id').isUUID(), validate, async (req, res, next) => {
  try {
    await assetService.delete(req.params.id);
    res.json({ success: true, message: 'Asset deleted' });
  } catch (err) {
    next(err);
  }
});

export default router;
