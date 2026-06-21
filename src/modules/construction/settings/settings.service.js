import { settingsRepository } from './settings.repository.js';

export class SettingsService {
  list(category) { return settingsRepository.findAll(category); }
  getByKey(key) { return settingsRepository.findByKey(key); }
  upsert(data) { return settingsRepository.upsert(data); }
}

export const settingsService = new SettingsService();
