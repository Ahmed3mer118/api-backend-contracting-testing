import config from '../../config/index.js';

const CONSTRUCTION_MODULE = 'CONSTRUCTION';

/**
 * Client for communicating with the main accounting system.
 * Handles user verification, subscription checks, and company login.
 */
class MainSystemClient {
  constructor() {
    this.baseUrl = config.mainSystem.url.replace(/\/$/, '');
    this.apiKey = config.mainSystem.apiKey;
  }

  async _fetch(path, options = {}) {
    const url = `${this.baseUrl}${path}`;
    const headers = {
      'Content-Type': 'application/json',
      ...(this.apiKey && { 'X-API-Key': this.apiKey }),
      ...options.headers,
    };

    try {
      const response = await fetch(url, { ...options, headers });
      if (!response.ok) {
        const body = await response.text().catch(() => '');
        console.warn(`Main system API error: ${response.status} ${path}`, body);
        return null;
      }
      return response.json();
    } catch (err) {
      console.warn('Main system unavailable:', err.message);
      return null;
    }
  }

  async verifyUser(userId, companyId) {
    if (!companyId) {
      return config.nodeEnv === 'development'
        ? { active: true, subscriptionActive: true, constructionEnabled: true, modules: [CONSTRUCTION_MODULE] }
        : { active: false, subscriptionActive: false, constructionEnabled: false, modules: [] };
    }

    const data = await this._fetch(
      `/integration/users/${encodeURIComponent(userId)}/verify?companyId=${encodeURIComponent(companyId)}`
    );

    if (data) return data;

    if (config.nodeEnv === 'development') {
      return { active: true, subscriptionActive: true, constructionEnabled: true, modules: [CONSTRUCTION_MODULE] };
    }

    return { active: false, subscriptionActive: false, constructionEnabled: false, modules: [] };
  }

  async companyLogin({ email, password, companySlug }) {
    return this._fetch('/auth/company/login', {
      method: 'POST',
      body: JSON.stringify({ email, password, companySlug }),
    });
  }

  async getCompanyInfo(companyId) {
    if (companyId) {
      const data = await this._fetch(`/integration/companies/${encodeURIComponent(companyId)}`);
      if (data) return data;
    }

    const data = await this._fetch('/company');
    return data || { name: 'Company', currency: 'EGP' };
  }

  async getBranches() {
    const data = await this._fetch('/branches');
    return data || [];
  }
}

export const mainSystemClient = new MainSystemClient();
export { CONSTRUCTION_MODULE };
