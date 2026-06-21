import { Router } from 'express';
import { body, param } from 'express-validator';
import { inventoryService } from './inventory.service.js';
import { categoryRepository } from './category.repository.js';
import { validate } from '../../../shared/middleware/validate.js';
import { authenticate, requirePermission, CONSTRUCTION_PERMISSIONS } from '../../../core/middleware/auth.js';
import { ForbiddenError } from '../../../shared/errors/AppError.js';

const router = Router({ mergeParams: true });
router.use(authenticate, requirePermission(CONSTRUCTION_PERMISSIONS.INVENTORY_MANAGE));

function requireCategoryManager(req, _res, next) {
  const role = req.user?.role;
  if (req.user?.isModuleAdmin || role === 'admin' || role === 'warehouse') {
    next();
    return;
  }
  next(new ForbiddenError('Only warehouse managers can manage categories'));
}

router.get('/warehouses', async (req, res, next) => {
  try {
    const warehouses = await inventoryService.listWarehouses(req.params.projectId);
    res.json({ success: true, data: warehouses });
  } catch (err) { next(err); }
});

router.post('/warehouses', [
  body('name_ar').trim().notEmpty(),
  body('name_en').trim().notEmpty(),
], validate, async (req, res, next) => {
  try {
    const warehouse = await inventoryService.createWarehouse({ ...req.body, project_id: req.params.projectId });
    res.status(201).json({ success: true, data: warehouse });
  } catch (err) { next(err); }
});

router.put('/warehouses/:id', param('id').isUUID(), validate, async (req, res, next) => {
  try {
    const warehouse = await inventoryService.updateWarehouse(req.params.id, req.body);
    res.json({ success: true, data: warehouse });
  } catch (err) { next(err); }
});

router.delete('/warehouses/:id', param('id').isUUID(), validate, async (req, res, next) => {
  try {
    await inventoryService.deleteWarehouse(req.params.id);
    res.json({ success: true, message: 'Warehouse deleted' });
  } catch (err) { next(err); }
});

router.get('/categories', async (req, res, next) => {
  try {
    const data = await categoryRepository.findByProject(req.params.projectId);
    res.json({ success: true, data });
  } catch (err) { next(err); }
});

router.post('/categories', requireCategoryManager, [
  body('name_ar').trim().notEmpty(),
  body('name_en').optional().trim(),
], validate, async (req, res, next) => {
  try {
    const category = await categoryRepository.create(req.params.projectId, req.body);
    res.status(201).json({ success: true, data: category });
  } catch (err) { next(err); }
});

router.put('/categories/:id', requireCategoryManager, param('id').isUUID(), [
  body('name_ar').optional().trim().notEmpty(),
  body('name_en').optional().trim(),
], validate, async (req, res, next) => {
  try {
    const category = await categoryRepository.update(req.params.id, req.body);
    res.json({ success: true, data: category });
  } catch (err) { next(err); }
});

router.delete('/categories/:id', requireCategoryManager, param('id').isUUID(), validate, async (req, res, next) => {
  try {
    await categoryRepository.delete(req.params.id);
    res.json({ success: true, message: 'Category deleted' });
  } catch (err) { next(err); }
});

router.get('/entries', async (req, res, next) => {
  try {
    const entries = await inventoryService.listEntries(req.params.projectId, req.query);
    const totals = await inventoryService.getGrandTotal(req.params.projectId, req.query);
    res.json({ success: true, data: entries, totals });
  } catch (err) { next(err); }
});

router.post('/entries', [
  body('warehouse_id').isUUID(),
  body('items').isArray({ min: 1 }),
], validate, async (req, res, next) => {
  try {
    const { items, ...data } = req.body;
    const entry = await inventoryService.createEntry(
      { ...data, project_id: req.params.projectId },
      items
    );
    res.status(201).json({ success: true, data: entry });
  } catch (err) { next(err); }
});

router.put('/entries/:id', param('id').isUUID(), [
  body('warehouse_id').isUUID(),
  body('items').isArray({ min: 1 }),
], validate, async (req, res, next) => {
  try {
    const { items, ...data } = req.body;
    const entry = await inventoryService.updateEntry(req.params.id, data, items);
    res.json({ success: true, data: entry });
  } catch (err) { next(err); }
});

export default router;
