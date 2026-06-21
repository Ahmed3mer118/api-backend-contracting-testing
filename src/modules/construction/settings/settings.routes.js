import { Router } from 'express';
import { body } from 'express-validator';
import { settingsService } from './settings.service.js';
import { validate } from '../../../shared/middleware/validate.js';
import { authenticate, requirePermission, CONSTRUCTION_PERMISSIONS } from '../../../core/middleware/auth.js';

const router = Router();
router.use(authenticate, requirePermission(CONSTRUCTION_PERMISSIONS.SETTINGS_MANAGE));

router.get('/', async (req, res, next) => {
  try {
    const settings = await settingsService.list(req.query.category);
    res.json({ success: true, data: settings });
  } catch (err) { next(err); }
});

router.put('/', [
  body('key').trim().notEmpty(),
  body('value').exists(),
], validate, async (req, res, next) => {
  try {
    const setting = await settingsService.upsert(req.body);
    res.json({ success: true, data: setting });
  } catch (err) { next(err); }
});

router.get('/users', async (req, res, next) => {
  try {
    const { userService } = await import('../users/user.service.js');
    const users = await userService.listUsers();
    res.json({ success: true, data: users, maxUsers: 4 });
  } catch (err) { next(err); }
});

router.post('/users', [
  body('email').isEmail(),
  body('password').isLength({ min: 6 }),
  body('name_ar').trim().notEmpty(),
  body('name_en').trim().notEmpty(),
], validate, async (req, res, next) => {
  try {
    const { userService } = await import('../users/user.service.js');
    const user = await userService.createUser(req.body);
    res.status(201).json({
      success: true,
      data: user,
      message: 'User created. Verification email will be sent in a future update.',
    });
  } catch (err) { next(err); }
});

router.put('/users/:id', async (req, res, next) => {
  try {
    const { userService } = await import('../users/user.service.js');
    const user = await userService.updateUser(req.params.id, req.body);
    res.json({ success: true, data: user });
  } catch (err) { next(err); }
});

router.delete('/users/:id', async (req, res, next) => {
  try {
    const { userService } = await import('../users/user.service.js');
    await userService.deleteUser(req.params.id);
    res.json({ success: true, message: 'User deleted' });
  } catch (err) { next(err); }
});

export default router;
