import { BaseRepository } from '../../../shared/repositories/BaseRepository.js';
import { query } from '../../../config/database.js';

export class ExpenseRepository extends BaseRepository {
  constructor() {
    super('general_expenses');
  }

  async findByProject(projectId, { fromDate, toDate, search } = {}) {
    const conditions = ['project_id = $1'];
    const params = [projectId];
    let i = 2;
    if (fromDate) { conditions.push(`transaction_date >= $${i++}`); params.push(fromDate); }
    if (toDate) { conditions.push(`transaction_date <= $${i++}`); params.push(toDate); }
    if (search) {
      conditions.push(`(description_ar ILIKE $${i} OR description_en ILIKE $${i})`);
      params.push(`%${search}%`);
      i++;
    }

    const result = await query(
      `SELECT * FROM general_expenses WHERE ${conditions.join(' AND ')} ORDER BY transaction_date DESC`,
      params
    );
    return result.rows;
  }

  async getTotals(projectId, filters = {}) {
    const rows = await this.findByProject(projectId, filters);
    return {
      totalPayments: rows.reduce((s, r) => s + Number(r.payment_amount), 0),
      totalDue: rows.reduce((s, r) => s + Number(r.due_amount), 0),
      count: rows.length,
    };
  }
}

export const expenseRepository = new ExpenseRepository();
