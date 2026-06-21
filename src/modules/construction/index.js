import { Router } from 'express';
import projectRoutes from './projects/project.routes.js';
import assetRoutes from './assets/asset.routes.js';
import bankRoutes from './banks/bank.routes.js';
import salesRoutes from './sales/sales.routes.js';
import purchaseRoutes from './purchases/purchase.routes.js';
import contractorRoutes from './contractors/contractor.routes.js';
import supplierRoutes from './suppliers/supplier.routes.js';
import customerRoutes from './customers/customer.routes.js';
import expenseRoutes from './expenses/expense.routes.js';
import inventoryRoutes from './inventory/inventory.routes.js';
import reportRoutes from './reports/report.routes.js';
import settingsRoutes from './settings/settings.routes.js';
import dashboardRoutes from './dashboard/dashboard.routes.js';
import authRoutes from './auth/auth.routes.js';

const router = Router();

router.use('/auth', authRoutes);
router.use('/dashboard', dashboardRoutes);
router.use('/projects', projectRoutes);
router.use('/settings', settingsRoutes);

// All daily journal routes are scoped under a project
const projectScoped = Router({ mergeParams: true });
projectScoped.use('/:projectId/assets', assetRoutes);
projectScoped.use('/:projectId/banks', bankRoutes);
projectScoped.use('/:projectId/sales', salesRoutes);
projectScoped.use('/:projectId/purchases', purchaseRoutes);
projectScoped.use('/:projectId/contractors', contractorRoutes);
projectScoped.use('/:projectId/suppliers', supplierRoutes);
projectScoped.use('/:projectId/customers', customerRoutes);
projectScoped.use('/:projectId/expenses', expenseRoutes);
projectScoped.use('/:projectId/inventory', inventoryRoutes);
projectScoped.use('/:projectId/reports', reportRoutes);

router.use('/projects', projectScoped);

export default router;
