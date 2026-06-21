import { BaseRepository } from '../../../shared/repositories/BaseRepository.js';
import { query } from '../../../config/database.js';

export class ProjectRepository extends BaseRepository {
  constructor() {
    super('projects');
  }

  async findAll(filters = {}) {
    const { status, branchId, search } = filters;
    const conditions = [];
    const params = [];
    let i = 1;

    if (status) {
      conditions.push(`status = $${i++}`);
      params.push(status);
    }
    if (branchId) {
      conditions.push(`branch_id = $${i++}`);
      params.push(branchId);
    }
    if (search) {
      conditions.push(`(code ILIKE $${i} OR name_ar ILIKE $${i} OR name_en ILIKE $${i})`);
      params.push(`%${search}%`);
      i++;
    }

    const where = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';
    const result = await query(
      `SELECT * FROM projects ${where} ORDER BY created_at DESC`,
      params
    );
    return result.rows;
  }

  async findByCode(code) {
    const result = await query('SELECT * FROM projects WHERE code = $1', [code]);
    return result.rows[0] || null;
  }
}

export const projectRepository = new ProjectRepository();
