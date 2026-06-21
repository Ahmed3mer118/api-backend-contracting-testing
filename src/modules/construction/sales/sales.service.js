import { salesRepository } from './sales.repository.js';

export class SalesService {
  list(projectId, filters) {
    return salesRepository.findByProject(projectId, filters);
  }
  getById(id) {
    return salesRepository.findById(id);
  }
  create(data) {
    return salesRepository.create(data);
  }
  update(id, data) {
    return salesRepository.update(id, data);
  }
  delete(id) {
    return salesRepository.delete(id);
  }
  getTotals(projectId, filters) {
    return salesRepository.getTotals(projectId, filters);
  }
}

export const salesService = new SalesService();
