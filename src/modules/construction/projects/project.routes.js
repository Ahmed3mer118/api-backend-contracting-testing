import { Router } from 'express';
import { body, param, query as q } from 'express-validator';
import { projectService } from './project.service.js';
import { validate } from '../../../shared/middleware/validate.js';
import { authenticate, requirePermission, CONSTRUCTION_PERMISSIONS } from '../../../core/middleware/auth.js';

const router = Router();

router.use(authenticate);

router.get(
  '/',
  requirePermission(CONSTRUCTION_PERMISSIONS.PROJECTS_MANAGE, CONSTRUCTION_PERMISSIONS.DASHBOARD_VIEW),
  async (req, res, next) => {
    try {
      const projects = await projectService.getAll(req.query);
      res.json({ success: true, data: projects });
    } catch (err) {
      next(err);
    }
  }
);

router.get(
  '/:id',
  requirePermission(CONSTRUCTION_PERMISSIONS.PROJECTS_MANAGE),
  param('id').isUUID(),
  validate,
  async (req, res, next) => {
    try {
      const project = await projectService.getById(req.params.id);
      res.json({ success: true, data: project });
    } catch (err) {
      next(err);
    }
  }
);

router.post(
  '/',
  requirePermission(CONSTRUCTION_PERMISSIONS.PROJECTS_MANAGE),
  [
    body('code').trim().notEmpty(),
    body('name_ar').trim().notEmpty(),
    body('name_en').trim().notEmpty(),
    body('status').optional().isIn(['active', 'completed', 'on_hold', 'cancelled']),
  ],
  validate,
  async (req, res, next) => {
    try {
      const project = await projectService.create(req.body);
      res.status(201).json({ success: true, data: project });
    } catch (err) {
      next(err);
    }
  }
);

router.put(
  '/:id',
  requirePermission(CONSTRUCTION_PERMISSIONS.PROJECTS_MANAGE),
  param('id').isUUID(),
  validate,
  async (req, res, next) => {
    try {
      const project = await projectService.update(req.params.id, req.body);
      res.json({ success: true, data: project });
    } catch (err) {
      next(err);
    }
  }
);

router.delete(
  '/:id',
  requirePermission(CONSTRUCTION_PERMISSIONS.PROJECTS_MANAGE),
  param('id').isUUID(),
  validate,
  async (req, res, next) => {
    try {
      await projectService.delete(req.params.id);
      res.json({ success: true, message: 'Project deleted' });
    } catch (err) {
      next(err);
    }
  }
);

export default router;
