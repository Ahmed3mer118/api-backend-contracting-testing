import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import config from '../../../config/index.js';
import { query } from '../../../config/database.js';
import { NotFoundError, AppError } from '../../../shared/errors/AppError.js';
import { CONSTRUCTION_PERMISSIONS } from '../../../core/middleware/auth.js';

const MAX_USERS = 4;
const MAX_WAREHOUSE_USERS = 2;
const ALL_PERMISSIONS = Object.values(CONSTRUCTION_PERMISSIONS);

function permissionsForRole(role) {
  if (role === 'admin') return ALL_PERMISSIONS;
  if (role === 'warehouse') {
    return [
      CONSTRUCTION_PERMISSIONS.INVENTORY_MANAGE,
      CONSTRUCTION_PERMISSIONS.INVENTORY_CATEGORIES_MANAGE,
    ];
  }
  return ALL_PERMISSIONS.filter((p) => p !== CONSTRUCTION_PERMISSIONS.SETTINGS_MANAGE);
}

export class UserRepository {
  async findAll() {
    const result = await query(
      `SELECT id, email, name_ar, name_en, is_active, is_verified, role, permissions, created_at, updated_at
       FROM construction_users ORDER BY created_at`
    );
    return result.rows;
  }

  async findById(id) {
    const result = await query(
      `SELECT id, email, name_ar, name_en, is_active, is_verified, role, permissions, created_at, updated_at
       FROM construction_users WHERE id = $1`,
      [id]
    );
    if (!result.rows[0]) throw new NotFoundError('User');
    return result.rows[0];
  }

  async findByEmail(email) {
    const result = await query('SELECT * FROM construction_users WHERE email = $1', [email.toLowerCase()]);
    return result.rows[0] || null;
  }

  async count() {
    const result = await query('SELECT COUNT(*)::int AS count FROM construction_users');
    return result.rows[0].count;
  }

  async countByRole(role) {
    const result = await query(
      `SELECT COUNT(*)::int AS count FROM construction_users WHERE role = $1`,
      [role]
    );
    return result.rows[0].count;
  }

  async create({ email, password, name_ar, name_en, role = 'user' }) {
    const count = await this.count();
    if (count >= MAX_USERS) {
      throw new AppError(`Maximum ${MAX_USERS} system users allowed`, 400, 'USER_LIMIT');
    }
    if (role === 'warehouse') {
      const whCount = await this.countByRole('warehouse');
      if (whCount >= MAX_WAREHOUSE_USERS) {
        throw new AppError(`Maximum ${MAX_WAREHOUSE_USERS} warehouse users allowed`, 400, 'WAREHOUSE_USER_LIMIT');
      }
    }
    const existing = await this.findByEmail(email);
    if (existing) throw new AppError('Email already registered', 400, 'EMAIL_EXISTS');

    const password_hash = await bcrypt.hash(password, 10);
    const permissions = permissionsForRole(role);

    const result = await query(
      `INSERT INTO construction_users (email, password_hash, name_ar, name_en, role, permissions, verification_code, is_verified)
       VALUES ($1, $2, $3, $4, $5, $6, NULL, true) RETURNING id, email, name_ar, name_en, is_active, is_verified, role, permissions, created_at`,
      [email.toLowerCase(), password_hash, name_ar, name_en, role, JSON.stringify(permissions)]
    );
    return result.rows[0];
  }

  async update(id, { email, password, name_ar, name_en, is_active, role }) {
    await this.findById(id);
    if (role === 'warehouse') {
      const current = await this.findById(id);
      if (current.role !== 'warehouse') {
        const whCount = await this.countByRole('warehouse');
        if (whCount >= MAX_WAREHOUSE_USERS) {
          throw new AppError(`Maximum ${MAX_WAREHOUSE_USERS} warehouse users allowed`, 400, 'WAREHOUSE_USER_LIMIT');
        }
      }
    }
    const fields = [];
    const values = [];
    let i = 2;

    if (email !== undefined) {
      fields.push(`email = $${i++}`);
      values.push(email.toLowerCase());
    }
    if (name_ar !== undefined) { fields.push(`name_ar = $${i++}`); values.push(name_ar); }
    if (name_en !== undefined) { fields.push(`name_en = $${i++}`); values.push(name_en); }
    if (is_active !== undefined) { fields.push(`is_active = $${i++}`); values.push(is_active); }
    if (role !== undefined) {
      fields.push(`role = $${i++}`);
      values.push(role);
      fields.push(`permissions = $${i++}`);
      values.push(JSON.stringify(permissionsForRole(role)));
    }
    if (password) {
      fields.push(`password_hash = $${i++}`);
      values.push(await bcrypt.hash(password, 10));
    }

    if (!fields.length) return this.findById(id);

    const result = await query(
      `UPDATE construction_users SET ${fields.join(', ')}, updated_at = NOW() WHERE id = $1
       RETURNING id, email, name_ar, name_en, is_active, is_verified, role, permissions, created_at, updated_at`,
      [id, ...values]
    );
    return result.rows[0];
  }

  async delete(id) {
    await query('DELETE FROM construction_users WHERE id = $1', [id]);
    return { id };
  }

  async verifyWithCode(email, code) {
    const result = await query(
      `UPDATE construction_users SET is_verified = true, verification_code = NULL, updated_at = NOW()
       WHERE email = $1 AND verification_code = $2
       RETURNING id, email, name_ar, name_en, is_active, is_verified, role, permissions`,
      [email.toLowerCase(), code.trim()]
    );
    if (!result.rows[0]) throw new AppError('Invalid verification code', 400, 'INVALID_CODE');
    return result.rows[0];
  }

  async regenerateVerificationCode(email) {
    const user = await this.findByEmail(email);
    if (!user) throw new AppError('User not found', 404, 'USER_NOT_FOUND');
    if (user.is_verified) throw new AppError('Email already verified', 400, 'ALREADY_VERIFIED');

    const verification_code = String(Math.floor(100000 + Math.random() * 900000));
    await query(
      `UPDATE construction_users SET verification_code = $1, updated_at = NOW() WHERE id = $2`,
      [verification_code, user.id]
    );
    return { email: user.email, verification_code };
  }
}

export class UserService {
  constructor(repo) {
    this.repo = repo;
  }

  listUsers() { return this.repo.findAll(); }

  createUser(data) { return this.repo.create(data); }

  updateUser(id, data) { return this.repo.update(id, data); }

  deleteUser(id) { return this.repo.delete(id); }

  async login(email, password) {
    const user = await this.repo.findByEmail(email);
    if (!user || !user.is_active) throw new AppError('Invalid credentials', 401, 'INVALID_CREDENTIALS');
    const valid = await bcrypt.compare(password, user.password_hash);
    if (!valid) throw new AppError('Invalid credentials', 401, 'INVALID_CREDENTIALS');

    if (!user.is_verified) {
      throw new AppError('Email verification required', 403, 'NEEDS_VERIFICATION');
    }

    const permissions = Array.isArray(user.permissions) && user.permissions.length
      ? (typeof user.permissions === 'string' ? JSON.parse(user.permissions) : user.permissions)
      : permissionsForRole(user.role);

    const payload = {
      sub: user.id,
      userId: user.id,
      email: user.email,
      role: user.role,
      permissions,
      isModuleAdmin: user.role === 'admin',
      name_ar: user.name_ar,
      name_en: user.name_en,
      is_verified: user.is_verified,
      source: 'construction',
    };

    const token = jwt.sign(payload, config.jwt.secret, { expiresIn: config.jwt.expiresIn });
    return {
      token,
      user: {
        id: user.id,
        email: user.email,
        name_ar: user.name_ar,
        name_en: user.name_en,
        role: user.role,
        permissions,
        isModuleAdmin: user.role === 'admin',
        is_verified: user.is_verified,
        source: 'construction',
      },
    };
  }

  verifyEmail(email, code) { return this.repo.verifyWithCode(email, code); }

  resendVerificationCode(email) { return this.repo.regenerateVerificationCode(email); }
}

export const userRepository = new UserRepository();
export const userService = new UserService(userRepository);
