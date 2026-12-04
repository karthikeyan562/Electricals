import mongoose from 'mongoose';

const vehicleSchema = new mongoose.Schema(
  {
    workshopId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    customerId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Customer',
      required: true,
      index: true,
    },
    registrationNumber: {
      type: String,
      required: [true, 'Vehicle registration number is required'],
      uppercase: true,
      trim: true,
      maxlength: [24, 'Registration number cannot exceed 24 characters'],
    },
    brand: {
      type: String,
      required: [true, 'Vehicle brand is required'],
      trim: true,
      maxlength: [60, 'Vehicle brand cannot exceed 60 characters'],
    },
    model: {
      type: String,
      required: [true, 'Vehicle model is required'],
      trim: true,
      maxlength: [60, 'Vehicle model cannot exceed 60 characters'],
    },
    notes: {
      type: String,
      default: '',
      trim: true,
      maxlength: [300, 'Vehicle notes cannot exceed 300 characters'],
    },
  },
  { timestamps: true }
);

vehicleSchema.index({ workshopId: 1, registrationNumber: 1 }, { unique: true });

const Vehicle = mongoose.model('Vehicle', vehicleSchema);
export default Vehicle;

