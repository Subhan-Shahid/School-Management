const mongoose = require('mongoose');

const AddStockSchema = new mongoose.Schema({
  itemName: {
    type: String,
    required: true
  },
  // Number of packs being added to stock
  quantity: {
    type: Number,
    required: true
  },
  // How many units in ONE pack (e.g. 10 tablets per strip)
  packQuantity: {
    type: Number,
    required: true
  },
  // Purchase price of ONE pack
  buyPricePerPack: {
    type: Number,
    required: true
  },
  // Sale price of ONE pack (MRP)
  salePricePerPack: {
    type: Number,
    required: false
  },
  // Optional: product barcode for POS scanning
  barcode: {
    type: String,
    required: false,
    index: true
  },
  // Auto-calculated unit prices & profit for analytics
  unitBuyPrice: {
    type: Number,
    required: true
  },
  unitSalePrice: {
    type: Number,
    required: false
  },
  profitPerUnit: {
    type: Number,
    required: false
  },
  // Total individual items added (packs * items per pack)
  totalItems: {
    type: Number,
    required: true
  },
  unitPrice: {
    type: Number,
    required: true
  },
  // Computed: quantity (packs) * buyPricePerPack
  totalPrice: {
    type: Number,
    required: false
  },
  invoiceNumber: {
    type: String,
    required: false
  },
  category: {
    type: String,
    required: false
  },
  supplier: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Supplier',
    required: true
  },
  expiryDate: {
    type: Date,
    required: false
  },
  minStock: {
    type: Number,
    required: false
  },
  status: {
    type: String,
    enum: ['pending', 'approved'],
    default: 'pending'
  },
  date: {
    type: Date,
    default: Date.now
  }
  ,
  // Soft delete flag
  deleted: {
    type: Boolean,
    default: false
  }
  ,
  // Hidden from inventory views but still counted in summaries
  hidden: {
    type: Boolean,
    default: false
  }
});

module.exports = mongoose.model('AddStock', AddStockSchema);

