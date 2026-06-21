import { projectRepository } from './project.repository.js';
import { NotFoundError } from '../../../shared/errors/AppError.js';

export class ProjectService {
  async getAll(filters) {
    return projectRepository.findAll(filters);
  }

  async getById(id) {
    return projectRepository.findById(id);
  }

  async create(data) {
    const existing = await projectRepository.findByCode(data.code);
    if (existing) {
      throw new Error('Project code already exists');
    }
    return projectRepository.create(data);
  }

  async update(id, data) {
    await projectRepository.findById(id);
    if (data.code) {
      const existing = await projectRepository.findByCode(data.code);
      if (existing && existing.id !== id) {
        throw new Error('Project code already exists');
      }
    }
    return projectRepository.update(id, data);
  }

  async delete(id) {
    return projectRepository.delete(id);
  }
}

export const projectService = new ProjectService();
