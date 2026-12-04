import {
  addVehicleToCustomer,
  createCustomerWithOptionalVehicle,
  deleteCustomerAndVehicles,
  deleteVehicle,
  getCustomerDetails,
  listCustomersWithVehicles,
  updateCustomer,
  updateVehicle,
} from '../services/customerService.js';

export async function getCustomers(req, res) {
  const customers = await listCustomersWithVehicles(
    req.user.workshopId,
    req.query.search || ''
  );
  res.json({ success: true, customers });
}

export async function createCustomer(req, res) {
  const customer = await createCustomerWithOptionalVehicle(
    req.user.workshopId,
    req.body || {}
  );
  res.status(201).json({ success: true, customer });
}

export async function getCustomerById(req, res) {
  const customer = await getCustomerDetails(req.user.workshopId, req.params.id);
  res.json({ success: true, customer });
}

export async function editCustomer(req, res) {
  const customer = await updateCustomer(
    req.user.workshopId,
    req.params.id,
    req.body || {}
  );
  res.json({ success: true, customer });
}

export async function removeCustomer(req, res) {
  const result = await deleteCustomerAndVehicles(req.user.workshopId, req.params.id);
  res.json({ success: true, ...result });
}

export async function addVehicle(req, res) {
  const vehicle = await addVehicleToCustomer(
    req.user.workshopId,
    req.params.id,
    req.body || {}
  );
  res.status(201).json({ success: true, vehicle });
}

export async function editVehicle(req, res) {
  const vehicle = await updateVehicle(
    req.user.workshopId,
    req.params.vehicleId,
    req.body || {}
  );
  res.json({ success: true, vehicle });
}

export async function removeVehicle(req, res) {
  const result = await deleteVehicle(req.user.workshopId, req.params.vehicleId);
  res.json({ success: true, ...result });
}

