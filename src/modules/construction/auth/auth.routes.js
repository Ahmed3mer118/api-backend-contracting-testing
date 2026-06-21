import { Router } from 'express';
import { body } from 'express-validator';
import config from '../../../config/index.js';
import { userService } from '../users/user.service.js';
import { validate } from '../../../shared/middleware/validate.js';
import { authenticate, CONSTRUCTION_PERMISSIONS } from '../../../core/middleware/auth.js';
import { mainSystemClient, CONSTRUCTION_MODULE } from '../../../core/integration/mainSystemClient.js';
import { AppError } from '../../../shared/errors/AppError.js';

const router = Router();

const ALL_PERMISSIONS = Object.values(CONSTRUCTION_PERMISSIONS);

function mapMainRolePermissions(role) {
  if (role === 'ADMIN' || role === 'MANAGER') return ALL_PERMISSIONS;
  if (role === 'ACCOUNTANT') {
    return ALL_PERMISSIONS.filter((p) => p !== CONSTRUCTION_PERMISSIONS.SETTINGS_MANAGE);
  }
  return [
    CONSTRUCTION_PERMISSIONS.DASHBOARD_VIEW,
    CONSTRUCTION_PERMISSIONS.REPORTS_VIEW,
  ];
}

function mapMainUserResponse(systemResult) {
  const user = systemResult.user;
  const name = `${user.firstName || ''} ${user.lastName || ''}`.trim();
  return {
    token: systemResult.accessToken,
    refreshToken: systemResult.refreshToken,
    user: {
      id: user.id,
      email: user.email,
      role: (user.role || 'USER').toLowerCase(),
      name_ar: name || user.email,
      name_en: name || user.email,
      permissions: mapMainRolePermissions(user.role),
      isModuleAdmin: user.role === 'ADMIN',
      is_verified: true,
      source: 'main',
      company: user.company,
      modules: user.modules || [],
    },
  };
}

router.post('/login', [
  body('email').isEmail(),
  body('password').notEmpty(),
], validate, async (req, res, next) => {
  try {
    const result = await userService.login(req.body.email, req.body.password);
    res.json({ success: true, data: result });
  } catch (err) { next(err); }
});

router.post('/system/login', [
  body('email').isEmail(),
  body('password').notEmpty(),
  body('companySlug').trim().notEmpty(),
], validate, async (req, res, next) => {
  try {
    const systemResult = await mainSystemClient.companyLogin(req.body);
    if (!systemResult?.accessToken) {
      throw new AppError('Invalid credentials or main system unavailable', 401, 'INVALID_CREDENTIALS');
    }

    const modules = systemResult.user?.modules || [];
    if (!modules.includes(CONSTRUCTION_MODULE)) {
      throw new AppError(
        'Construction module is not included in your company subscription',
        403,
        'MODULE_NOT_SUBSCRIBED'
      );
    }

    res.json({ success: true, data: mapMainUserResponse(systemResult) });
  } catch (err) { next(err); }
});

router.post('/verify', [
  body('email').isEmail(),
  body('code').trim().notEmpty(),
], validate, async (req, res, next) => {
  try {
    const user = await userService.verifyEmail(req.body.email, req.body.code);
    res.json({ success: true, data: user, message: 'Email verified successfully' });
  } catch (err) { next(err); }
});

router.post('/resend-code', [
  body('email').isEmail(),
], validate, async (req, res, next) => {
  try {
    const result = await userService.resendVerificationCode(req.body.email);
    const payload = { email: result.email };
    if (config.nodeEnv === 'development') {
      payload.verification_code = result.verification_code;
    }
    res.json({
      success: true,
      data: payload,
      message: 'Verification code regenerated. Email delivery will be added in a future update.',
    });
  } catch (err) { next(err); }
});

router.get('/me', authenticate, async (req, res) => {
  res.json({
    success: true,
    data: {
      id: req.user.id,
      email: req.user.email,
      role: req.user.role,
      permissions: req.user.permissions,
      isModuleAdmin: req.user.isModuleAdmin,
      name_ar: req.user.name_ar,
      name_en: req.user.name_en,
      is_verified: req.user.is_verified ?? true,
      source: req.user.source || 'main',
      companyId: req.user.companyId,
      companyName: req.user.companyName,
      modules: req.user.modules,
    },
  });
});

export default router;
