import { query } from '../../../config/database.js';
import { NotFoundError } from '../../../shared/errors/AppError.js';

export class SettingsRepository {
  async findAll(category) {
    const conditions = category ? ['category = $1'] : [];
    const params = category ? [category] : [];
    const where = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';
    const result = await query(`SELECT * FROM construction_settings ${where} ORDER BY category, key`, params);
    return result.rows;
  }

  async findByKey(key) {
    const result = await query('SELECT * FROM construction_settings WHERE key = $1', [key]);
    if (!result.rows[0]) throw new NotFoundError('Setting');
    return result.rows[0];
  }

  async upsert(data) {
    const result = await query(
      `INSERT INTO construction_settings (key, value, label_ar, label_en, category)
       VALUES ($1, $2, $3, $4, $5)
       ON CONFLICT (key) DO UPDATE SET
         value = EXCLUDED.value,
         label_ar = EXCLUDED.label_ar,
         label_en = EXCLUDED.label_en,
         category = EXCLUDED.category,
         updated_at = NOW()
       RETURNING *`,
      [data.key, JSON.stringify(data.value), data.label_ar, data.label_en, data.category]
    );
    return result.rows[0];
  }
}

export const settingsRepository = new SettingsRepository();
