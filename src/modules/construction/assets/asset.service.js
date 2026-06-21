import { assetRepository } from './asset.repository.js';

export class AssetService {
  async list(projectId, filters) {
    const assets = await assetRepository.findByProject(projectId, filters);
    return Promise.all(assets.map((a) => assetRepository.findById(a.id)));
  }

  async getById(id) {
    return assetRepository.findById(id);
  }

  async create(body) {
    const { depreciationItems, ...data } = body;
    return assetRepository.create(data, depreciationItems);
  }

  async update(id, body) {
    const { depreciationItems, ...data } = body;
    return assetRepository.update(id, data, depreciationItems);
  }

  async delete(id) {
    return assetRepository.delete(id);
  }

  async getTotals(projectId, filters) {
    return assetRepository.getTotals(projectId, filters);
  }
}

export const assetService = new AssetService();
