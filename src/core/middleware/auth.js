import jwt from 'jsonwebtoken';
import config from '../../config/index.js';
import { UnauthorizedError, ForbiddenError } from '../../shared/errors/AppError.js';
import { mainSystemClient, CONSTRUCTION_MODULE } from '../integration/mainSystemClient.js';

export const CONSTRUCTION_PERMISSIONS = {
  DASHBOARD_VIEW: 'construction.dashboard.view',
  PROJECTS_MANAGE: 'construction.projects.manage',
  ASSETS_MANAGE: 'construction.assets.manage',
  BANKS_MANAGE: 'construction.banks.manage',
  SALES_MANAGE: 'construction.sales.manage',
  PURCHASES_MANAGE: 'construction.purchases.manage',
  CONTRACTORS_MANAGE: 'construction.contractors.manage',
  SUPPLIERS_MANAGE: 'construction.suppliers.manage',
  CUSTOMERS_MANAGE: 'construction.customers.manage',
  EXPENSES_MANAGE: 'construction.expenses.manage',
  INVENTORY_MANAGE: 'construction.inventory.manage',
  INVENTORY_CATEGORIES_MANAGE: 'construction.inventory.categories',
  REPORTS_VIEW: 'construction.reports.view',
  SETTINGS_MANAGE: 'construction.settings.manage',
};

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

function buildMainUser(decoded, status) {
  const name = [status.firstName, status.lastName].filter(Boolean).join(' ').trim();
  return {
    id: decoded.sub || decoded.userId,
    email: decoded.email || status.email,
    role: (decoded.role || status.role || 'USER').toLowerCase(),
    permissions: mapMainRolePermissions(decoded.role || status.role),
    branchId: decoded.branchId,
    isModuleAdmin: (decoded.role || status.role) === 'ADMIN',
    name_ar: name || decoded.email,
    name_en: name || decoded.email,
    is_verified: true,
    companyId: decoded.companyId,
    companyName: status.companyName,
    modules: status.modules || [],
    source: 'main',
  };
}

/**
 * Validates JWT issued by construction module or the main accounting system.
 */
export async function authenticate(req, _res, next) {
  try {
    if (config.nodeEnv === 'development' && !req.headers.authorization) {
      req.user = {
        id: 'dev-user',
        email: 'dev@local.test',
        role: 'admin',
        name_ar: 'مستخدم تجريبي',
        name_en: 'Dev User',
        permissions: ALL_PERMISSIONS,
        isModuleAdmin: true,
        is_verified: true,
        source: 'dev',
      };
      next();
      return;
    }

    const authHeader = req.headers.authorization;
    if (!authHeader?.startsWith('Bearer ')) {
      throw new UnauthorizedError('Missing or invalid authorization header');
    }

    const token = authHeader.slice(7);
    const decoded = jwt.verify(token, config.jwt.secret);

    if (decoded.source === 'construction') {
      if (!decoded.is_verified) {
        throw new ForbiddenError('Email verification required');
      }

      req.user = {
        id: decoded.sub || decoded.userId,
        email: decoded.email,
        role: decoded.role,
        permissions: decoded.permissions || [],
        isModuleAdmin: decoded.isModuleAdmin ?? decoded.role === 'admin',
        name_ar: decoded.name_ar,
        name_en: decoded.name_en,
        is_verified: decoded.is_verified ?? false,
        source: 'construction',
      };
      next();
      return;
    }

    if (decoded.type === 'platform' && decoded.isSuperAdmin) {
      req.user = {
        id: decoded.sub || decoded.userId,
        email: decoded.email,
        role: 'admin',
        permissions: ALL_PERMISSIONS,
        isModuleAdmin: true,
        name_ar: 'Super Admin',
        name_en: 'Super Admin',
        is_verified: true,
        source: 'main',
      };
      next();
      return;
    }

    if (decoded.type === 'company' && decoded.companyId) {
      const userStatus = await mainSystemClient.verifyUser(
        decoded.sub || decoded.userId,
        decoded.companyId
      );

      if (!userStatus.active) {
        throw new ForbiddenError('User account is inactive');
      }
      if (!userStatus.subscriptionActive) {
        throw new ForbiddenError('Subscription expired');
      }
      if (!userStatus.constructionEnabled) {
        throw new ForbiddenError('Construction module is not included in your subscription');
      }

      req.user = buildMainUser(decoded, userStatus);
      next();
      return;
    }

    const userStatus = await mainSystemClient.verifyUser(
      decoded.sub || decoded.userId,
      decoded.companyId
    );

    if (!userStatus.active) {
      throw new ForbiddenError('User account is inactive');
    }
    if (!userStatus.subscriptionActive) {
      throw new ForbiddenError('Subscription expired');
    }
    if (decoded.companyId && !userStatus.constructionEnabled) {
      throw new ForbiddenError('Construction module is not included in your subscription');
    }

    req.user = {
      id: decoded.sub || decoded.userId,
      email: decoded.email,
      role: decoded.role,
      permissions: decoded.permissions?.length ? decoded.permissions : mapMainRolePermissions(decoded.role),
      branchId: decoded.branchId,
      isModuleAdmin: decoded.isModuleAdmin ?? decoded.role === 'ADMIN',
      name_ar: decoded.name_ar,
      name_en: decoded.name_en,
      is_verified: true,
      companyId: decoded.companyId,
      source: 'main',
    };

    next();
  } catch (err) {
    if (err.name === 'JsonWebTokenError' || err.name === 'TokenExpiredError') {
      next(new UnauthorizedError('Invalid or expired token'));
      return;
    }
    next(err);
  }
}

export function requirePermission(...permissions) {
  return (req, _res, next) => {
    if (!req.user) {
      next(new UnauthorizedError());
      return;
    }

    if (req.user.isModuleAdmin || req.user.role === 'admin') {
      next();
      return;
    }

    const userPerms = req.user.permissions || [];
    const hasPermission = permissions.some((p) => userPerms.includes(p));

    if (!hasPermission) {
      next(new ForbiddenError('Insufficient permissions'));
      return;
    }

    next();
  };
}

export { CONSTRUCTION_MODULE };
