import { query } from '../../../config/database.js';
import { NotFoundError } from '../../../shared/errors/AppError.js';

export class CategoryRepository {
  async findByProject(projectId) {
    const result = await query(
      'SELECT * FROM inventory_categories WHERE project_id = $1 ORDER BY name_ar',
      [projectId]
    );
    return result.rows;
  }

  async create(projectId, data) {
    const result = await query(
      `INSERT INTO inventory_categories (project_id, name_ar, name_en) VALUES ($1, $2, $3) RETURNING *`,
      [projectId, data.name_ar, data.name_en || data.name_ar]
    );
    return result.rows[0];
  }

  async update(id, data) {
    const result = await query(
      `UPDATE inventory_categories SET name_ar = COALESCE($2, name_ar), name_en = COALESCE($3, name_en)
       WHERE id = $1 RETURNING *`,
      [id, data.name_ar, data.name_en]
    );
    if (!result.rows[0]) throw new NotFoundError('Category');
    return result.rows[0];
  }

  async delete(id) {
    await query('DELETE FROM inventory_categories WHERE id = $1', [id]);
    return { id };
  }
}

export const categoryRepository = new CategoryRepository();
