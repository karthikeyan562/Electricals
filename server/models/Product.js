import mongoose from 'mongoose';

export const PRODUCT_CATEGORIES = [
  'bulbs',
  'fuses_relays',
  'wiring_connectors',
  'horns_switches',
  'battery_holders',
  'consumables',
  'other',
];

const productSchema = new mongoose.Schema(
  {
    workshopId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    name: {
      type: String,
      required: [true, 'Product name is required'],
      trim: true,
      maxlength: [100, 'Product name cannot exceed 100 characters'],
    },
    tamilName: {
      type: String,
      default: '',
      trim: true,
      maxlength: [120, 'Tamil product name cannot exceed 120 characters'],
    },
    category: {
      type: String,
      enum: PRODUCT_CATEGORIES,
      default: 'other',
      required: true,
    },
    purchasePrice: {
      type: Number,
      required: [true, 'Purchase price is required'],
      min: [0, 'Purchase price cannot be negative'],
      default: 0,
    },
    sellingPrice: {
      type: Number,
      required: [true, 'Selling price is required'],
      min: [0, 'Selling price cannot be negative'],
      default: 0,
    },
    quantity: {
      type: Number,
      required: true,
      min: [0, 'Available quantity cannot be negative'],
      default: 0,
    },
    minStockLevel: {
      type: Number,
      required: true,
      min: [0, 'Minimum stock level cannot be negative'],
      default: 5,
    },
    supplierName: {
      type: String,
      default: '',
      trim: true,
      maxlength: [100, 'Supplier name cannot exceed 100 characters'],
    },
  },
  { timestamps: true }
);

productSchema.index({ workshopId: 1, name: 1 }, { unique: true });
productSchema.index({ workshopId: 1, category: 1 });

const Product = mongoose.model('Product', productSchema);
export default Product;

