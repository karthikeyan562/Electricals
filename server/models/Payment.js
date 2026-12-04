import mongoose from 'mongoose';

const paymentSchema = new mongoose.Schema(
  {
    workshopId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    billId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Bill',
      required: true,
      index: true,
    },
    customerId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Customer',
      required: true,
      index: true,
    },
    amount: {
      type: Number,
      required: true,
      min: [0.01, 'Payment amount must be greater than zero'],
    },
    method: {
      type: String,
      enum: ['cash', 'upi', 'card', 'bank'],
      default: 'cash',
    },
    notes: {
      type: String,
      default: '',
      trim: true,
    },
    paidAt: {
      type: Date,
      default: Date.now,
      index: true,
    },
  },
  { timestamps: true }
);

paymentSchema.index({ workshopId: 1, paidAt: -1 });

const Payment = mongoose.model('Payment', paymentSchema);
export default Payment;

