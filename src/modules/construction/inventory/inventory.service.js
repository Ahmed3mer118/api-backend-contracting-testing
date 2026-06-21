import { inventoryRepository } from './inventory.repository.js';

export class InventoryService {
  listWarehouses(projectId) { return inventoryRepository.findWarehouses(projectId); }
  createWarehouse(data) { return inventoryRepository.createWarehouse(data); }
  updateWarehouse(id, data) { return inventoryRepository.updateWarehouse(id, data); }
  deleteWarehouse(id) { return inventoryRepository.deleteWarehouse(id); }

  async listEntries(projectId, filters) {
    const entries = await inventoryRepository.findEntries(projectId, filters);
    return Promise.all(entries.map((e) => inventoryRepository.findEntryById(e.id)));
  }

  createEntry(data, items) { return inventoryRepository.createEntry(data, items); }
  updateEntry(id, data, items) { return inventoryRepository.updateEntry(id, data, items); }
  getEntry(id) { return inventoryRepository.findEntryById(id); }
  getGrandTotal(projectId, filters) { return inventoryRepository.getGrandTotal(projectId, filters); }
}

export const inventoryService = new InventoryService();
