import { query, getClient } from '../../../config/database.js';
import { NotFoundError } from '../../../shared/errors/AppError.js';
import { calculatePurchaseRunningTotal } from '../shared/calculations.js';

export class PurchaseRepository {
  async findByProject(projectId, filters = {}) {
    const { fromDate, toDate, paymentType, search } = filters;
    const conditions = ['p.project_id = $1'];
    const params = [projectId];
    let i = 2;
    if (fromDate) { conditions.push(`p.invoice_date >= $${i++}`); params.push(fromDate); }
    if (toDate) { conditions.push(`p.invoice_date <= $${i++}`); params.push(toDate); }
    if (paymentType) { conditions.push(`p.payment_type = $${i++}`); params.push(paymentType); }
    if (search) {
      conditions.push(`(p.supplier_name ILIKE $${i} OR p.invoice_number ILIKE $${i})`);
      params.push(`%${search}%`);
      i++;
    }

    const result = await query(
      `SELECT p.* FROM purchases p WHERE ${conditions.join(' AND ')} ORDER BY p.invoice_date DESC`,
      params
    );
    return result.rows;
  }

  async findById(id) {
    const purchaseResult = await query('SELECT * FROM purchases WHERE id = $1', [id]);
    if (!purchaseResult.rows[0]) throw new NotFoundError('Purchase');

    const itemsResult = await query(
      'SELECT * FROM purchase_items WHERE purchase_id = $1 ORDER BY sort_order, id',
      [id]
    );

    const items = calculatePurchaseRunningTotal(itemsResult.rows);
    return { ...purchaseResult.rows[0], items };
  }

  async create(data, items = []) {
    const client = await getClient();
    try {
      await client.query('BEGIN');
      const keys = Object.keys(data);
      const values = Object.values(data);
      const purchaseResult = await client.query(
        `INSERT INTO purchases (${keys.join(', ')}) VALUES (${keys.map((_, idx) => `$${idx + 1}`).join(', ')}) RETURNING *`,
        values
      );
      const purchase = purchaseResult.rows[0];

      for (let idx = 0; idx < items.length; idx++) {
        const item = items[idx];
        await client.query(
          `INSERT INTO purchase_items (purchase_id, item_name_ar, item_name_en, amount, sort_order)
           VALUES ($1, $2, $3, $4, $5)`,
          [purchase.id, item.item_name_ar, item.item_name_en, item.amount, idx]
        );
      }

      await client.query('COMMIT');
      return this.findById(purchase.id);
    } catch (err) {
      await client.query('ROLLBACK');
      throw err;
    } finally {
      client.release();
    }
  }

  async update(id, data, items) {
    const client = await getClient();
    try {
      await client.query('BEGIN');
      const keys = Object.keys(data);
      const values = Object.values(data);
      if (keys.length) {
        await client.query(
          `UPDATE purchases SET ${keys.map((k, idx) => `${k} = $${idx + 2}`).join(', ')} WHERE id = $1`,
          [id, ...values]
        );
      }
      if (items) {
        await client.query('DELETE FROM purchase_items WHERE purchase_id = $1', [id]);
        for (let idx = 0; idx < items.length; idx++) {
          const item = items[idx];
          await client.query(
            `INSERT INTO purchase_items (purchase_id, item_name_ar, item_name_en, amount, sort_order)
             VALUES ($1, $2, $3, $4, $5)`,
            [id, item.item_name_ar, item.item_name_en, item.amount, idx]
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
    await query('DELETE FROM purchases WHERE id = $1', [id]);
    return { id };
  }

  async getTotals(projectId, filters = {}) {
    const purchases = await this.findByProject(projectId, filters);
    const totalCash = purchases.filter((p) => p.payment_type === 'cash').reduce((s, p) => s + Number(p.total_amount), 0);
    const totalCredit = purchases.filter((p) => p.payment_type === 'credit').reduce((s, p) => s + Number(p.total_amount), 0);
    const totalDue = purchases.reduce((s, p) => s + Number(p.due_amount || 0), 0);
    const totalAcquisitionCost = purchases.reduce((s, p) => s + Number(p.acquisition_cost || 0), 0);
    return {
      totalCash,
      totalCredit,
      totalPurchases: totalCash + totalCredit,
      totalDue,
      totalAcquisitionCost,
      count: purchases.length,
    };
  }
}

export const purchaseRepository = new PurchaseRepository();
