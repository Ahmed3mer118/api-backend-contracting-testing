import { bankRepository } from './bank.repository.js';

export class BankService {
  async list(projectId, filters = {}) {
    const banks = await bankRepository.findByProject(projectId);
    return Promise.all(
      banks.map(async (bank) => ({
        ...bank,
        transactions: await bankRepository.getTransactions(bank.id, filters),
      }))
    );
  }

  async getSummary(projectId, filters) {
    return bankRepository.getProjectSummary(projectId, filters);
  }

  async createBank(data) {
    return bankRepository.create(data);
  }

  async updateBank(id, data) {
    return bankRepository.update(id, data);
  }

  async deleteBank(id) {
    return bankRepository.delete(id);
  }

  async addTransaction(bankId, data) {
    await bankRepository.findById(bankId);
    return bankRepository.createTransaction({ ...data, bank_id: bankId });
  }

  async getTransactions(bankId, filters) {
    return bankRepository.getTransactions(bankId, filters);
  }

  async updateTransaction(txId, data) {
    return bankRepository.updateTransaction(txId, data);
  }

  async deleteTransaction(txId) {
    return bankRepository.deleteTransaction(txId);
  }
}

export const bankService = new BankService();
