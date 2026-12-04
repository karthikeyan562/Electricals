import Customer from '../models/Customer.js';
import Vehicle from '../models/Vehicle.js';
import Bill from '../models/Bill.js';
import { AppError } from '../middleware/errorMiddleware.js';
import {
  assertValidObjectId,
  escapeRegex,
  normalizeRegistration,
  requireNonEmptyString,
  validatePhone,
} from '../middleware/validate.js';

export async function listCustomersWithVehicles(workshopId, search = '') {
  const queryText = String(search || '').trim();
  let customerFilter = { workshopId };

  if (queryText) {
    const safePattern = new RegExp(escapeRegex(queryText), 'i');
    const normalizedPlate = escapeRegex(normalizeRegistration(queryText));
    const matchingVehicles = await Vehicle.find({
      workshopId,
      $or: [
        { registrationNumber: new RegExp(normalizedPlate || safePattern, 'i') },
        { brand: safePattern },
        { model: safePattern },
      ],
    })
      .select('customerId')
      .lean();

    const matchedCustomerIds = matchingVehicles.map((v) => v.customerId);

    customerFilter = {
      workshopId,
      $or: [
        { name: safePattern },
        { phone: safePattern },
        ...(matchedCustomerIds.length > 0 ? [{ _id: { $in: matchedCustomerIds } }] : []),
      ],
    };
  }

  const customers = await Customer.find(customerFilter)
    .sort({ updatedAt: -1 })
    .lean();

  if (customers.length === 0) {
    return [];
  }

  const customerIds = customers.map((c) => c._id);
  const vehicles = await Vehicle.find({
    workshopId,
    customerId: { $in: customerIds },
  })
    .sort({ createdAt: -1 })
    .lean();

  const vehiclesByCustomer = new Map();
  for (const v of vehicles) {
    const key = v.customerId.toString();
    if (!vehiclesByCustomer.has(key)) {
      vehiclesByCustomer.set(key, []);
    }
    vehiclesByCustomer.get(key).push(v);
  }

  return customers.map((c) => ({
    ...c,
    vehicles: vehiclesByCustomer.get(c._id.toString()) || [],
  }));
}

export async function createCustomerWithOptionalVehicle(workshopId, payload) {
  const name = requireNonEmptyString(payload.name, 'Customer name');
  const phone = validatePhone(payload.phone);
  const notes = String(payload.notes || '').trim();

  const regNumber = normalizeRegistration(payload.registrationNumber);
  const brand = String(payload.brand || '').trim();
  const model = String(payload.model || '').trim();
  const hasAnyVehicleField = Boolean(regNumber || brand || model);

  if (hasAnyVehicleField && (!regNumber || !brand || !model)) {
    throw new AppError(
      'Vehicle registration number, brand, and model are all required when adding a vehicle.',
      400
    );
  }

  if (regNumber) {
    const existingPlate = await Vehicle.findOne({
      workshopId,
      registrationNumber: regNumber,
    }).lean();
    if (existingPlate) {
      throw new AppError('A vehicle with this registration number already exists.', 409);
    }
  }

  const customer = await Customer.create({
    workshopId,
    name,
    phone,
    notes,
  });

  let vehicle = null;
  if (hasAnyVehicleField) {
    try {
      vehicle = await Vehicle.create({
        workshopId,
        customerId: customer._id,
        registrationNumber: regNumber,
        brand,
        model,
      });
    } catch (err) {
      await Customer.deleteOne({ _id: customer._id, workshopId });
      throw err;
    }
  }

  return {
    ...customer.toObject(),
    vehicles: vehicle ? [vehicle.toObject()] : [],
  };
}

export async function getCustomerDetails(workshopId, customerId) {
  assertValidObjectId(customerId, 'customer ID');
  const customer = await Customer.findOne({ _id: customerId, workshopId }).lean();
  if (!customer) {
    throw new AppError('Customer not found.', 404);
  }

  const [vehicles, bills] = await Promise.all([
    Vehicle.find({ workshopId, customerId: customer._id })
      .sort({ createdAt: -1 })
      .lean(),
    Bill.find({ workshopId, customerId: customer._id })
      .sort({ billDate: -1, createdAt: -1 })
      .lean(),
  ]);

  return {
    ...customer,
    vehicles,
    bills,
  };
}

export async function updateCustomer(workshopId, customerId, payload) {
  assertValidObjectId(customerId, 'customer ID');
  const name = requireNonEmptyString(payload.name, 'Customer name');
  const phone = validatePhone(payload.phone);
  const notes = String(payload.notes || '').trim();

  const updated = await Customer.findOneAndUpdate(
    { _id: customerId, workshopId },
    { name, phone, notes },
    { new: true, runValidators: true }
  ).lean();

  if (!updated) {
    throw new AppError('Customer not found.', 404);
  }

  const vehicles = await Vehicle.find({ workshopId, customerId: updated._id })
    .sort({ createdAt: -1 })
    .lean();

  return {
    ...updated,
    vehicles,
  };
}

export async function deleteCustomerAndVehicles(workshopId, customerId) {
  assertValidObjectId(customerId, 'customer ID');
  const customer = await Customer.findOne({ _id: customerId, workshopId }).lean();
  if (!customer) {
    throw new AppError('Customer not found.', 404);
  }

  const existingBills = await Bill.countDocuments({ workshopId, customerId });
  if (existingBills > 0) {
    throw new AppError(
      'Cannot delete a customer who has saved bills. Keep their record for invoice history.',
      400
    );
  }

  await Vehicle.deleteMany({ workshopId, customerId });
  await Customer.deleteOne({ _id: customerId, workshopId });
  return { deletedId: customerId };
}

export async function addVehicleToCustomer(workshopId, customerId, payload) {
  assertValidObjectId(customerId, 'customer ID');
  const customer = await Customer.findOne({ _id: customerId, workshopId }).lean();
  if (!customer) {
    throw new AppError('Customer not found.', 404);
  }

  const registrationNumber = normalizeRegistration(
    requireNonEmptyString(payload.registrationNumber, 'Vehicle registration number')
  );
  const brand = requireNonEmptyString(payload.brand, 'Vehicle brand');
  const model = requireNonEmptyString(payload.model, 'Vehicle model');
  const notes = String(payload.notes || '').trim();

  const vehicle = await Vehicle.create({
    workshopId,
    customerId: customer._id,
    registrationNumber,
    brand,
    model,
    notes,
  });

  return vehicle.toObject();
}

export async function updateVehicle(workshopId, vehicleId, payload) {
  assertValidObjectId(vehicleId, 'vehicle ID');
  const registrationNumber = normalizeRegistration(
    requireNonEmptyString(payload.registrationNumber, 'Vehicle registration number')
  );
  const brand = requireNonEmptyString(payload.brand, 'Vehicle brand');
  const model = requireNonEmptyString(payload.model, 'Vehicle model');
  const notes = String(payload.notes || '').trim();

  const updated = await Vehicle.findOneAndUpdate(
    { _id: vehicleId, workshopId },
    { registrationNumber, brand, model, notes },
    { new: true, runValidators: true }
  ).lean();

  if (!updated) {
    throw new AppError('Vehicle not found.', 404);
  }

  return updated;
}

export async function deleteVehicle(workshopId, vehicleId) {
  assertValidObjectId(vehicleId, 'vehicle ID');
  const deleted = await Vehicle.findOneAndDelete({ _id: vehicleId, workshopId }).lean();
  if (!deleted) {
    throw new AppError('Vehicle not found.', 404);
  }
  return { deletedId: vehicleId };
}

