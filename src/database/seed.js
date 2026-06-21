import bcrypt from 'bcryptjs';
import pool from '../config/database.js';
import { CONSTRUCTION_PERMISSIONS } from '../core/middleware/auth.js';

const ALL_PERMISSIONS = Object.values(CONSTRUCTION_PERMISSIONS);

const DEFAULT_ADMIN = {
  email: 'admin@local.test',
  password: 'admin123',
  name_ar: 'مدير النظام',
  name_en: 'System Admin',
  role: 'admin',
};

async function seed() {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    const projectResult = await client.query(`
      INSERT INTO projects (code, name_ar, name_en, description, status)
      VALUES ('PRJ-001', 'مشروع تجريبي', 'Demo Project', 'Sample construction project', 'active')
      ON CONFLICT (code) DO NOTHING
      RETURNING id
    `);

    const projectId = projectResult.rows[0]?.id;
    if (projectId) {
      await client.query(`
        INSERT INTO construction_settings (key, value, label_ar, label_en, category)
        VALUES
          ('default_depreciation_rate', '{"rate": 0.10}', 'نسبة الإهلاك الافتراضية', 'Default Depreciation Rate', 'assets'),
          ('default_unit', '{"unit": "m²"}', 'الوحدة الافتراضية', 'Default Unit', 'inventory'),
          ('currency', '{"code": "EGP", "symbol": "EGP"}', 'العملة', 'Currency', 'general')
        ON CONFLICT (key) DO NOTHING
      `);
      console.log('Seed data inserted. Project ID:', projectId);
    } else {
      console.log('Seed skipped - project already exists.');
    }

    const passwordHash = await bcrypt.hash(DEFAULT_ADMIN.password, 10);
    const userResult = await client.query(
      `INSERT INTO construction_users (email, password_hash, name_ar, name_en, role, permissions, is_verified, is_active, verification_code)
       VALUES ($1, $2, $3, $4, $5, $6, true, true, NULL)
       ON CONFLICT (email) DO UPDATE SET
         password_hash = EXCLUDED.password_hash,
         name_ar = EXCLUDED.name_ar,
         name_en = EXCLUDED.name_en,
         role = EXCLUDED.role,
         is_verified = true,
         is_active = true,
         verification_code = NULL,
         updated_at = NOW()
       RETURNING email`,
      [
        DEFAULT_ADMIN.email,
        passwordHash,
        DEFAULT_ADMIN.name_ar,
        DEFAULT_ADMIN.name_en,
        DEFAULT_ADMIN.role,
        JSON.stringify(ALL_PERMISSIONS),
      ]
    );

    if (userResult.rows[0]) {
      console.log('Default admin ready:', DEFAULT_ADMIN.email, '/', DEFAULT_ADMIN.password);
    }

    await client.query('COMMIT');
  } catch (err) {
    await client.query('ROLLBACK');
    console.error('Seed failed:', err.message);
    process.exit(1);
  } finally {
    client.release();
    await pool.end();
  }
}

seed();
