import {
  contractorRepository,
  supplierRepository,
  customerRepository,
} from './party.repository.js';

function createPartyService(repo) {
  return {
    listPayments(projectId, filters) { return repo.findPayments(projectId, filters); },
    listEntities(projectId) { return repo.listEntities(projectId); },
    createEntity(projectId, data) { return repo.createEntity(projectId, data); },
    addPayment(projectId, entityId, data) { return repo.createPayment(projectId, entityId, data); },
    updatePayment(_projectId, paymentId, data) { return repo.updatePayment(paymentId, data); },
    deletePayment(_projectId, paymentId) { return repo.deletePayment(paymentId); },
    getTotals(projectId, filters) { return repo.getTotals(projectId, filters); },
  };
}

export const contractorService = createPartyService(contractorRepository);
export const supplierService = createPartyService(supplierRepository);
export const customerService = createPartyService(customerRepository);
