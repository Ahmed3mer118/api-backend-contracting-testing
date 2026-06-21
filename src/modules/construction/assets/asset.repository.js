import { query } from '../../../config/database.js';
import { NotFoundError } from '../../../shared/errors/AppError.js';
import { calculateDepreciation, calculateNetAsset } from '../shared/calculations.js';

export class AssetRepository {
  async findByProject(projectId, { fromDate, toDate } = {}) {
    const conditions = ['a.project_id = $1'];
    const params = [projectId];
    let i = 2;

    if (fromDate) {
      conditions.push(`a.transaction_date >= $${i++}`);
      params.push(fromDate);
    }
    if (toDate) {
      conditions.push(`a.transaction_date <= $${i++}`);
      params.push(toDate);
    }

    const result = await query(
      `SELECT a.*,
        COALESCE((SELECT SUM(value) FROM asset_depreciation_items WHERE asset_id = a.id), 0) AS manual_depreciation
       FROM assets a
       WHERE ${conditions.join(' AND ')}
       ORDER BY a.transaction_date DESC`,
      params
    );
    return result.rows;
  }

  async findById(id) {
    const assetResult = await query('SELECT * FROM assets WHERE id = $1', [id]);
    if (!assetResult.rows[0]) throw new NotFoundError('Asset');

    const itemsResult = await query(
      'SELECT * FROM asset_depreciation_items WHERE asset_id = $1 ORDER BY created_at',
      [id]
    );

    const asset = assetResult.rows[0];
    const depreciationItems = itemsResult.rows;
    const calculatedDepreciation = calculateDepreciation(asset.value, asset.depreciation_rate);
    const itemsTotal = depreciationItems.reduce((s, i) => s + Number(i.value), 0);
    const totalDepreciation = itemsTotal > 0 ? itemsTotal : calculatedDepreciation;

    return {
      ...asset,
      depreciationItems,
      calculatedDepreciation,
      totalDepreciation,
      netAsset: calculateNetAsset(asset.value, totalDepreciation),
    };
  }

  async create(data, depreciationItems = []) {
    const client = await (await import('../../../config/database.js')).getClient();
    try {
      await client.query('BEGIN');
      const keys = Object.keys(data);
      const values = Object.values(data);
      const assetResult = await client.query(
        `INSERT INTO assets (${keys.join(', ')}) VALUES (${keys.map((_, idx) => `$${idx + 1}`).join(', ')}) RETURNING *`,
        values
      );
      const asset = assetResult.rows[0];

      for (const item of depreciationItems) {
        await client.query(
          `INSERT INTO asset_depreciation_items (asset_id, name_ar, name_en, value)
           VALUES ($1, $2, $3, $4)`,
          [asset.id, item.name_ar, item.name_en, item.value]
        );
      }

      await client.query('COMMIT');
      return this.findById(asset.id);
    } catch (err) {
      await client.query('ROLLBACK');
      throw err;
    } finally {
      client.release();
    }
  }

  async update(id, data, depreciationItems) {
    const client = await (await import('../../../config/database.js')).getClient();
    try {
      await client.query('BEGIN');
      const keys = Object.keys(data);
      const values = Object.values(data);
      if (keys.length) {
        await client.query(
          `UPDATE assets SET ${keys.map((k, idx) => `${k} = $${idx + 2}`).join(', ')} WHERE id = $1`,
          [id, ...values]
        );
      }

      if (depreciationItems) {
        await client.query('DELETE FROM asset_depreciation_items WHERE asset_id = $1', [id]);
        for (const item of depreciationItems) {
          await client.query(
            `INSERT INTO asset_depreciation_items (asset_id, name_ar, name_en, value)
             VALUES ($1, $2, $3, $4)`,
            [id, item.name_ar, item.name_en, item.value]
          );
        }
      }

      await client.query('COMMIT');
      return this.findById(id);
    } catch (err) {
      await client.query('ROLLBACK');
      throw err;
    } finally {
      client.release();
    }
  }

  async delete(id) {
    await query('DELETE FROM assets WHERE id = $1', [id]);
    return { id };
  }

  async getTotals(projectId, dateFilter = {}) {
    const assets = await this.findByProject(projectId, dateFilter);
    let totalValue = 0;
    let totalDepreciation = 0;
    let totalNet = 0;

    for (const a of assets) {
      const detail = await this.findById(a.id);
      totalValue += Number(detail.value);
      totalDepreciation += Number(detail.totalDepreciation);
      totalNet += Number(detail.netAsset);
    }

    return { totalValue, totalDepreciation, totalNet, count: assets.length };
  }
}

export const assetRepository = new AssetRepository();
