import { query } from '../../../config/database.js';
import { NotFoundError } from '../../../shared/errors/AppError.js';

export class BankRepository {
  async findByProject(projectId) {
    const result = await query(
      'SELECT * FROM banks WHERE project_id = $1 ORDER BY name_en',
      [projectId]
    );
    return result.rows;
  }

  async findById(id) {
    const result = await query('SELECT * FROM banks WHERE id = $1', [id]);
    if (!result.rows[0]) throw new NotFoundError('Bank');
    return result.rows[0];
  }

  async create(data) {
    const keys = Object.keys(data);
    const values = Object.values(data);
    const result = await query(
      `INSERT INTO banks (${keys.join(', ')}) VALUES (${keys.map((_, i) => `$${i + 1}`).join(', ')}) RETURNING *`,
      values
    );
    return result.rows[0];
  }

  async update(id, data) {
    const keys = Object.keys(data);
    const values = Object.values(data);
    const result = await query(
      `UPDATE banks SET ${keys.map((k, i) => `${k} = $${i + 2}`).join(', ')} WHERE id = $1 RETURNING *`,
      [id, ...values]
    );
    if (!result.rows[0]) throw new NotFoundError('Bank');
    return result.rows[0];
  }

  async delete(id) {
    await query('DELETE FROM banks WHERE id = $1', [id]);
    return { id };
  }

  async getTransactions(bankId, { fromDate, toDate } = {}) {
    const conditions = ['bank_id = $1'];
    const params = [bankId];
    let i = 2;
    if (fromDate) { conditions.push(`transaction_date >= $${i++}`); params.push(fromDate); }
    if (toDate) { conditions.push(`transaction_date <= $${i++}`); params.push(toDate); }

    const result = await query(
      `SELECT * FROM bank_transactions WHERE ${conditions.join(' AND ')} ORDER BY transaction_date ASC, created_at ASC`,
      params
    );
    return result.rows;
  }

  async createTransaction(data) {
    const txDate = data.transaction_date && String(data.transaction_date).trim()
      ? data.transaction_date
      : new Date().toISOString().slice(0, 10);
    const base = {
      bank_id: data.bank_id,
      project_id: data.project_id,
      type: data.type,
      amount: Number(data.amount) || 0,
      client_name: data.client_name || null,
      transfer_image_url: data.transfer_image_url || null,
      transaction_date: txDate,
      description: data.description || null,
    };
    const extended = {
      ...base,
      expense_amount: Number(data.expense_amount) || 0,
      interest_amount: Number(data.interest_amount) || 0,
    };
    try {
      return await this._insertTransaction(extended);
    } catch (err) {
      if (err.code === '42703') return this._insertTransaction(base);
      throw err;
    }
  }

  async _insertTransaction(payload) {
    const keys = Object.keys(payload);
    const values = Object.values(payload);
    const result = await query(
      `INSERT INTO bank_transactions (${keys.join(', ')}) VALUES (${keys.map((_, idx) => `$${idx + 1}`).join(', ')}) RETURNING *`,
      values
    );
    return result.rows[0];
  }

  async findTransactionById(id) {
    const result = await query('SELECT * FROM bank_transactions WHERE id = $1', [id]);
    if (!result.rows[0]) throw new NotFoundError('Bank transaction');
    return result.rows[0];
  }

  async updateTransaction(id, data) {
    const txDate = data.transaction_date && String(data.transaction_date).trim()
      ? data.transaction_date
      : undefined;
    const payload = { ...data };
    if (txDate) payload.transaction_date = txDate;
    if (payload.amount !== undefined) payload.amount = Number(payload.amount) || 0;
    if (payload.expense_amount !== undefined) payload.expense_amount = Number(payload.expense_amount) || 0;
    if (payload.interest_amount !== undefined) payload.interest_amount = Number(payload.interest_amount) || 0;
    delete payload.id;
    delete payload.bank_id;
    delete payload.project_id;
    const keys = Object.keys(payload);
    if (!keys.length) return this.findTransactionById(id);
    const values = Object.values(payload);
    try {
      const result = await query(
        `UPDATE bank_transactions SET ${keys.map((k, i) => `${k} = $${i + 2}`).join(', ')} WHERE id = $1 RETURNING *`,
        [id, ...values]
      );
      if (!result.rows[0]) throw new NotFoundError('Bank transaction');
      return result.rows[0];
    } catch (err) {
      if (err.code !== '42703') throw err;
      const safeKeys = keys.filter((k) => !['expense_amount', 'interest_amount'].includes(k));
      if (!safeKeys.length) return this.findTransactionById(id);
      const safeValues = safeKeys.map((k) => payload[k]);
      const result = await query(
        `UPDATE bank_transactions SET ${safeKeys.map((k, i) => `${k} = $${i + 2}`).join(', ')} WHERE id = $1 RETURNING *`,
        [id, ...safeValues]
      );
      if (!result.rows[0]) throw new NotFoundError('Bank transaction');
      return result.rows[0];
    }
  }

  async deleteTransaction(id) {
    await query('DELETE FROM bank_transactions WHERE id = $1', [id]);
    return { id };
  }

  async getProjectSummary(projectId, { fromDate, toDate } = {}) {
    const conditions = ['project_id = $1'];
    const params = [projectId];
    let i = 2;
    if (fromDate) { conditions.push(`transaction_date >= $${i++}`); params.push(fromDate); }
    if (toDate) { conditions.push(`transaction_date <= $${i++}`); params.push(toDate); }

    const result = await query(
      `SELECT
        COALESCE(SUM(CASE WHEN type = 'deposit' THEN amount ELSE 0 END), 0) AS total_deposits,
        COALESCE(SUM(CASE WHEN type = 'withdrawal' THEN amount ELSE 0 END), 0) AS total_withdrawals,
        COALESCE(SUM(CASE WHEN type = 'expense' THEN amount ELSE 0 END), 0) AS total_expenses,
        COALESCE(SUM(CASE WHEN type = 'interest' THEN amount ELSE 0 END), 0) AS total_interest
       FROM bank_transactions WHERE ${conditions.join(' AND ')}`,
      params
    );
    return result.rows[0];
  }
}

export const bankRepository = new BankRepository();
