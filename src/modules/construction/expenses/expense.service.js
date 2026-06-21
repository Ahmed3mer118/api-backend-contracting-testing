import { expenseRepository } from './expense.repository.js';

export class ExpenseService {
  list(projectId, filters) { return expenseRepository.findByProject(projectId, filters); }
  create(data) { return expenseRepository.create(data); }
  update(id, data) { return expenseRepository.update(id, data); }
  delete(id) { return expenseRepository.delete(id); }
  getTotals(projectId, filters) { return expenseRepository.getTotals(projectId, filters); }
}

export const expenseService = new ExpenseService();
