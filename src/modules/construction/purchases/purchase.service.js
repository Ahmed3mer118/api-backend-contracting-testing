import { purchaseRepository } from './purchase.repository.js';

export class PurchaseService {
  async list(projectId, filters) {
    const purchases = await purchaseRepository.findByProject(projectId, filters);
    return Promise.all(purchases.map((p) => purchaseRepository.findById(p.id)));
  }
  getById(id) { return purchaseRepository.findById(id); }
  create(body) {
    const { items, ...data } = body;
    const totalAmount = items?.reduce((s, i) => s + Number(i.amount), 0) || data.total_amount || 0;
    return purchaseRepository.create({ ...data, total_amount: totalAmount }, items);
  }
  update(id, body) {
    const { items, ...data } = body;
    if (items) data.total_amount = items.reduce((s, i) => s + Number(i.amount), 0);
    return purchaseRepository.update(id, data, items);
  }
  delete(id) { return purchaseRepository.delete(id); }
  getTotals(projectId, filters) { return purchaseRepository.getTotals(projectId, filters); }
}

export const purchaseService = new PurchaseService();
