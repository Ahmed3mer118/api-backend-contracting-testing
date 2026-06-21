import { query } from '../../../config/database.js';
import { NotFoundError } from '../../../shared/errors/AppError.js';

const PAYMENT_TABLES = {
  contractors: 'contractor_payments',
  suppliers: 'supplier_payments',
  customers: 'customer_payments',
};

function createPaymentRepository(tablePrefix) {
  const entityTable = tablePrefix;
  const paymentTable = PAYMENT_TABLES[tablePrefix];

  const fk = entityTable === 'contractors' ? 'contractor_id'
    : entityTable === 'suppliers' ? 'supplier_id' : 'customer_id';

  return {
    async findPayments(projectId, { fromDate, toDate, entityId, search } = {}) {
      const conditions = [`p.project_id = $1`];
      const params = [projectId];
      let i = 2;
      if (fromDate) { conditions.push(`p.transaction_date >= $${i++}`); params.push(fromDate); }
      if (toDate) { conditions.push(`p.transaction_date <= $${i++}`); params.push(toDate); }
      if (entityId) { conditions.push(`p.${fk} = $${i++}`); params.push(entityId); }
      if (search?.trim()) {
        conditions.push(`(e.name_ar ILIKE $${i} OR e.name_en ILIKE $${i})`);
        params.push(`%${search.trim()}%`);
        i++;
      }

      const result = await query(
        `SELECT p.*, e.name_ar, e.name_en
         FROM ${paymentTable} p
         JOIN ${entityTable} e ON e.id = p.${fk}
         WHERE ${conditions.join(' AND ')}
         ORDER BY p.transaction_date DESC`,
        params
      );
      return result.rows;
    },

    async createEntity(projectId, data) {
      const existing = await query(
        `SELECT * FROM ${entityTable} WHERE project_id = $1 AND name_ar = $2 LIMIT 1`,
        [projectId, data.name_ar]
      );
      if (existing.rows[0]) return existing.rows[0];

      const result = await query(
        `INSERT INTO ${entityTable} (project_id, name_ar, name_en) VALUES ($1, $2, $3) RETURNING *`,
        [projectId, data.name_ar, data.name_en]
      );
      return result.rows[0];
    },

    async listEntities(projectId) {
      const result = await query(
        `SELECT * FROM ${entityTable} WHERE project_id = $1 ORDER BY name_ar`,
        [projectId]
      );
      return result.rows;
    },

    async createPayment(projectId, entityId, data) {
      const txDate = data.transaction_date && String(data.transaction_date).trim()
        ? data.transaction_date
        : new Date().toISOString().slice(0, 10);
      const result = await query(
        `INSERT INTO ${paymentTable} (${fk}, project_id, payment_amount, due_amount, transaction_date, notes)
         VALUES ($1, $2, $3, $4, $5, $6) RETURNING *`,
        [
          entityId,
          projectId,
          Number(data.payment_amount) || 0,
          Number(data.due_amount) || 0,
          txDate,
          data.notes ?? null,
        ]
      );
      return result.rows[0];
    },

    async updatePayment(paymentId, data) {
      const txDate = data.transaction_date && String(data.transaction_date).trim()
        ? data.transaction_date
        : new Date().toISOString().slice(0, 10);
      const result = await query(
        `UPDATE ${paymentTable}
         SET payment_amount = $2, due_amount = $3, transaction_date = $4, notes = $5
         WHERE id = $1 RETURNING *`,
        [
          paymentId,
          Number(data.payment_amount) || 0,
          Number(data.due_amount) || 0,
          txDate,
          data.notes ?? null,
        ]
      );
      if (!result.rows[0]) throw new NotFoundError('Payment');
      return result.rows[0];
    },

    async deletePayment(paymentId) {
      await query(`DELETE FROM ${paymentTable} WHERE id = $1`, [paymentId]);
      return { id: paymentId };
    },

    async getTotals(projectId, filters = {}) {
      const payments = await this.findPayments(projectId, filters);
      const totalPayments = payments.reduce((s, p) => s + Number(p.payment_amount), 0);
      const totalDue = payments.reduce((s, p) => s + Number(p.due_amount), 0);
      return { totalPayments, totalDue, total: totalPayments + totalDue, count: payments.length };
    },
  };
}

export const contractorRepository = createPaymentRepository('contractors');
export const supplierRepository = createPaymentRepository('suppliers');
export const customerRepository = createPaymentRepository('customers');
