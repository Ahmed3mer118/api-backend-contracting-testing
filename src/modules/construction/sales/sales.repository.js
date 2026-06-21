import { query } from '../../../config/database.js';
import { NotFoundError } from '../../../shared/errors/AppError.js';

export class SalesRepository {
  async findByProject(projectId, { fromDate, toDate, paymentType, search } = {}) {
    const conditions = ['project_id = $1'];
    const params = [projectId];
    let i = 2;
    if (fromDate) { conditions.push(`invoice_date >= $${i++}`); params.push(fromDate); }
    if (toDate) { conditions.push(`invoice_date <= $${i++}`); params.push(toDate); }
    if (paymentType) { conditions.push(`payment_type = $${i++}`); params.push(paymentType); }
    if (search) {
      conditions.push(`(client_name ILIKE $${i} OR invoice_number ILIKE $${i})`);
      params.push(`%${search}%`);
      i++;
    }

    const result = await query(
      `SELECT * FROM sales WHERE ${conditions.join(' AND ')} ORDER BY invoice_date DESC`,
      params
    );
    return result.rows;
  }

  async findById(id) {
    const result = await query('SELECT * FROM sales WHERE id = $1', [id]);
    if (!result.rows[0]) throw new NotFoundError('Sale');
    return result.rows[0];
  }

  async create(data) {
    const keys = Object.keys(data);
    const values = Object.values(data);
    const result = await query(
      `INSERT INTO sales (${keys.join(', ')}) VALUES (${keys.map((_, idx) => `$${idx + 1}`).join(', ')}) RETURNING *`,
      values
    );
    return result.rows[0];
  }

  async update(id, data) {
    const keys = Object.keys(data);
    const values = Object.values(data);
    const result = await query(
      `UPDATE sales SET ${keys.map((k, idx) => `${k} = $${idx + 2}`).join(', ')} WHERE id = $1 RETURNING *`,
      [id, ...values]
    );
    if (!result.rows[0]) throw new NotFoundError('Sale');
    return result.rows[0];
  }

  async delete(id) {
    await query('DELETE FROM sales WHERE id = $1', [id]);
    return { id };
  }

  async getTotals(projectId, filters = {}) {
    const sales = await this.findByProject(projectId, filters);
    const totalCash = sales.filter((s) => s.payment_type === 'cash').reduce((sum, s) => sum + Number(s.amount), 0);
    const totalCredit = sales.filter((s) => s.payment_type === 'credit').reduce((sum, s) => sum + Number(s.amount), 0);
    const totalExpenses = sales.reduce((sum, s) => sum + Number(s.expense_amount || 0), 0);
    return {
      totalCash,
      totalCredit,
      totalSales: totalCash + totalCredit,
      totalExpenses,
      count: sales.length,
    };
  }
}

export const salesRepository = new SalesRepository();
