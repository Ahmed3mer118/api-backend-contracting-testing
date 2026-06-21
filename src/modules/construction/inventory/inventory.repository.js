import { query, getClient } from '../../../config/database.js';
import { NotFoundError } from '../../../shared/errors/AppError.js';
import { calculateWarehouseRemaining } from '../shared/calculations.js';

export class InventoryRepository {
  async findWarehouses(projectId) {
    const result = await query(
      'SELECT * FROM warehouses WHERE project_id = $1 ORDER BY name_en',
      [projectId]
    );
    return result.rows;
  }

  async createWarehouse(data) {
    const keys = Object.keys(data);
    const values = Object.values(data);
    const result = await query(
      `INSERT INTO warehouses (${keys.join(', ')}) VALUES (${keys.map((_, i) => `$${i + 1}`).join(', ')}) RETURNING *`,
      values
    );
    return result.rows[0];
  }

  async updateWarehouse(id, data) {
    const keys = Object.keys(data);
    const values = Object.values(data);
    const result = await query(
      `UPDATE warehouses SET ${keys.map((k, i) => `${k} = $${i + 2}`).join(', ')} WHERE id = $1 RETURNING *`,
      [id, ...values]
    );
    if (!result.rows[0]) throw new NotFoundError('Warehouse');
    return result.rows[0];
  }

  async deleteWarehouse(id) {
    await query('DELETE FROM warehouses WHERE id = $1', [id]);
    return { id };
  }

  async findEntries(projectId, { fromDate, toDate, category, warehouseId } = {}) {
    const conditions = ['we.project_id = $1'];
    const params = [projectId];
    let i = 2;
    if (fromDate) { conditions.push(`we.entry_date >= $${i++}`); params.push(fromDate); }
    if (toDate) { conditions.push(`we.entry_date <= $${i++}`); params.push(toDate); }
    if (warehouseId) { conditions.push(`we.warehouse_id = $${i++}`); params.push(warehouseId); }

    let categoryJoin = '';
    if (category) {
      categoryJoin = `JOIN warehouse_items wi ON wi.entry_id = we.id AND wi.category = $${i++}`;
      params.push(category);
    }

    const result = await query(
      `SELECT DISTINCT we.*, w.name_ar AS warehouse_name_ar, w.name_en AS warehouse_name_en
       FROM warehouse_entries we
       JOIN warehouses w ON w.id = we.warehouse_id
       ${categoryJoin}
       WHERE ${conditions.join(' AND ')}
       ORDER BY we.entry_date DESC`,
      params
    );
    return result.rows;
  }

  async findEntryById(id) {
    const entryResult = await query(
      `SELECT we.*, w.name_ar AS warehouse_name_ar, w.name_en AS warehouse_name_en
       FROM warehouse_entries we
       JOIN warehouses w ON w.id = we.warehouse_id
       WHERE we.id = $1`,
      [id]
    );
    if (!entryResult.rows[0]) throw new NotFoundError('Warehouse entry');

    const itemsResult = await query(
      'SELECT * FROM warehouse_items WHERE entry_id = $1 ORDER BY sort_order, id',
      [id]
    );

    const items = itemsResult.rows.map((item) => ({
      ...item,
      remaining: calculateWarehouseRemaining(item.quantity_in, item.quantity_out),
    }));

    return {
      ...entryResult.rows[0],
      items,
      totalInvoiceAmount: items.reduce((s, i) => s + Number(i.line_total), 0),
    };
  }

  async updateEntry(id, data, items = []) {
    const client = await getClient();
    const entryDate = data.entry_date && String(data.entry_date).trim()
      ? data.entry_date
      : new Date().toISOString().slice(0, 10);
    const normalizedItems = items.map((item, idx) => ({
      item_name_ar: item.item_name_ar,
      item_name_en: item.item_name_en || item.item_name_ar,
      category: item.category ?? '',
      unit: item.unit || 'm²',
      quantity_in: Number(item.quantity_in) || 0,
      quantity_out: Number(item.quantity_out) || 0,
      line_total: Number(item.line_total) || 0,
      sort_order: idx,
    }));
    try {
      await client.query('BEGIN');
      const totalInvoice = normalizedItems.reduce((s, i) => s + i.line_total, 0);
      await client.query(
        `UPDATE warehouse_entries SET warehouse_id = $2, entry_date = $3, description = $4, total_invoice_amount = $5 WHERE id = $1`,
        [id, data.warehouse_id, entryDate, data.description ?? null, totalInvoice]
      );
      await client.query('DELETE FROM warehouse_items WHERE entry_id = $1', [id]);
      for (const item of normalizedItems) {
        await client.query(
          `INSERT INTO warehouse_items
           (entry_id, item_name_ar, item_name_en, category, unit, quantity_in, quantity_out, line_total, sort_order)
           VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)`,
          [id, item.item_name_ar, item.item_name_en, item.category,
           item.unit, item.quantity_in, item.quantity_out, item.line_total, item.sort_order]
        );
      }
      await client.query('COMMIT');
      return this.findEntryById(id);
    } catch (err) {
      await client.query('ROLLBACK');
      throw err;
    } finally {
      client.release();
    }
  }

  async createEntry(data, items = []) {
    const client = await getClient();
    try {
      await client.query('BEGIN');
      const totalInvoice = items.reduce((s, i) => s + Number(i.line_total), 0);
      const entryResult = await client.query(
        `INSERT INTO warehouse_entries (warehouse_id, project_id, description, entry_date, total_invoice_amount)
         VALUES ($1, $2, $3, $4, $5) RETURNING *`,
        [data.warehouse_id, data.project_id, data.description, data.entry_date, totalInvoice]
      );
      const entry = entryResult.rows[0];

      for (let idx = 0; idx < items.length; idx++) {
        const item = items[idx];
        await client.query(
          `INSERT INTO warehouse_items
           (entry_id, item_name_ar, item_name_en, category, unit, quantity_in, quantity_out, line_total, sort_order)
           VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)`,
          [entry.id, item.item_name_ar, item.item_name_en, item.category,
           item.unit || 'm²', item.quantity_in, item.quantity_out, item.line_total, idx]
        );
      }

      await client.query('COMMIT');
      return this.findEntryById(entry.id);
    } catch (err) {
      await client.query('ROLLBACK');
      throw err;
    } finally {
      client.release();
    }
  }

  async getGrandTotal(projectId, filters = {}) {
    const entries = await this.findEntries(projectId, filters);
    let grandTotal = 0;
    for (const e of entries) {
      const detail = await this.findEntryById(e.id);
      grandTotal += detail.totalInvoiceAmount;
    }
    return { grandTotal, entryCount: entries.length, warehouseCount: (await this.findWarehouses(projectId)).length };
  }
}

export const inventoryRepository = new InventoryRepository();
