import { query } from '../../config/database.js';
import { NotFoundError } from '../errors/AppError.js';

export class BaseRepository {
  constructor(tableName) {
    this.tableName = tableName;
  }

  async findAll(filters = {}, orderBy = 'created_at DESC') {
    const { projectId, fromDate, toDate, ...rest } = filters;
    const conditions = [];
    const params = [];
    let paramIndex = 1;

    if (projectId) {
      conditions.push(`project_id = $${paramIndex++}`);
      params.push(projectId);
    }

    if (fromDate) {
      conditions.push(`transaction_date >= $${paramIndex++}`);
      params.push(fromDate);
    }

    if (toDate) {
      conditions.push(`transaction_date <= $${paramIndex++}`);
      params.push(toDate);
    }

    Object.entries(rest).forEach(([key, value]) => {
      if (value !== undefined && value !== null) {
        conditions.push(`${key} = $${paramIndex++}`);
        params.push(value);
      }
    });

    const where = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';
    const result = await query(
      `SELECT * FROM ${this.tableName} ${where} ORDER BY ${orderBy}`,
      params
    );
    return result.rows;
  }

  async findById(id) {
    const result = await query(`SELECT * FROM ${this.tableName} WHERE id = $1`, [id]);
    if (!result.rows[0]) throw new NotFoundError(this.tableName);
    return result.rows[0];
  }

  async create(data) {
    const keys = Object.keys(data);
    const values = Object.values(data);
    const placeholders = keys.map((_, i) => `$${i + 1}`).join(', ');
    const result = await query(
      `INSERT INTO ${this.tableName} (${keys.join(', ')}) VALUES (${placeholders}) RETURNING *`,
      values
    );
    return result.rows[0];
  }

  async update(id, data) {
    const keys = Object.keys(data);
    const values = Object.values(data);
    const setClause = keys.map((k, i) => `${k} = $${i + 2}`).join(', ');
    const result = await query(
      `UPDATE ${this.tableName} SET ${setClause} WHERE id = $1 RETURNING *`,
      [id, ...values]
    );
    if (!result.rows[0]) throw new NotFoundError(this.tableName);
    return result.rows[0];
  }

  async delete(id) {
    const result = await query(
      `DELETE FROM ${this.tableName} WHERE id = $1 RETURNING id`,
      [id]
    );
    if (!result.rows[0]) throw new NotFoundError(this.tableName);
    return { id };
  }
}
