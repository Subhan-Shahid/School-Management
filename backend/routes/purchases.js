const express = require('express');
const router = express.Router();
const Purchase = require('../models/Purchase');
const Supplier = require('../models/Supplier');
const Medicine = require('../models/Medicine');

// Create a new purchase record
router.post('/', async (req, res) => {
  try {
    const {
      medicine,
      supplier,
      quantity,
      packQuantity,
      buyPricePerPack,
      salePricePerPack,
      invoiceNumber,
      expiryDate,
      minStock
    } = req.body;

    // Calculate derived values
    const totalItems = quantity * packQuantity;
    const buyPricePerUnit = buyPricePerPack / packQuantity;
    const totalPurchaseAmount = buyPricePerPack * quantity;
    const salePricePerUnit = salePricePerPack ? salePricePerPack / packQuantity : null;

    // Get medicine and supplier details
    const medicineDoc = await Medicine.findById(medicine);
    const supplierDoc = await Supplier.findById(supplier);

    if (!medicineDoc || !supplierDoc) {
      return res.status(404).json({ error: 'Medicine or Supplier not found' });
    }

    // Create purchase record
    const purchase = new Purchase({
      medicine,
      medicineName: medicineDoc.name,
      supplier,
      supplierName: supplierDoc.name,
      quantity,
      packQuantity,
      totalItems,
      buyPricePerPack,
      buyPricePerUnit,
      totalPurchaseAmount,
      salePricePerPack,
      salePricePerUnit,
      invoiceNumber,
      expiryDate,
      minStock
    });

    await purchase.save();

    // Update supplier's total purchases and add/merge item into supplies array
    await Supplier.findByIdAndUpdate(
      supplier,
      {
        $inc: { totalPurchases: totalPurchaseAmount },
        $addToSet: {
          supplies: {
            name: medicineDoc.name,
            cost: buyPricePerUnit,
            quantity: totalItems,
            inventoryId: medicineDoc._id,
          },
        },
      },
      { new: true }
    );

    res.status(201).json(purchase);
  } catch (error) {
    console.error('Error creating purchase:', error);
    res.status(500).json({ error: 'Failed to create purchase record' });
  }
});

// Get all purchases
router.get('/', async (req, res) => {
  try {
    const { supplier, medicine, startDate, endDate } = req.query;
    
    let filter = {};
    
    if (supplier) filter.supplier = supplier;
    if (medicine) filter.medicine = medicine;
    if (startDate || endDate) {
      filter.purchaseDate = {};
      if (startDate) filter.purchaseDate.$gte = new Date(startDate);
      if (endDate) filter.purchaseDate.$lte = new Date(endDate);
    }

    const purchases = await Purchase.find(filter)
      .populate('medicine', 'name genericName')
      .populate('supplier', 'name')
      .sort({ purchaseDate: -1 });

    res.json(purchases);
  } catch (error) {
    console.error('Error fetching purchases:', error);
    res.status(500).json({ error: 'Failed to fetch purchases' });
  }
});

// Get purchases by supplier
router.get('/supplier/:supplierId', async (req, res) => {
  try {
    const { supplierId } = req.params;
    
    const purchases = await Purchase.find({ supplier: supplierId })
      .populate('medicine', 'name genericName')
      .sort({ purchaseDate: -1 });

    // Calculate total purchases for this supplier
    const totalAmount = purchases.reduce((sum, purchase) => sum + purchase.totalPurchaseAmount, 0);

    res.json({
      purchases,
      totalAmount,
      count: purchases.length
    });
  } catch (error) {
    console.error('Error fetching supplier purchases:', error);
    res.status(500).json({ error: 'Failed to fetch supplier purchases' });
  }
});

// Get purchase by ID
router.get('/:id', async (req, res) => {
  try {
    const purchase = await Purchase.findById(req.params.id)
      .populate('medicine', 'name genericName')
      .populate('supplier', 'name');

    if (!purchase) {
      return res.status(404).json({ error: 'Purchase not found' });
    }

    res.json(purchase);
  } catch (error) {
    console.error('Error fetching purchase:', error);
    res.status(500).json({ error: 'Failed to fetch purchase' });
  }
});

// Update purchase status
router.patch('/:id/status', async (req, res) => {
  try {
    const { status } = req.body;
    
    if (!['pending', 'approved', 'rejected'].includes(status)) {
      return res.status(400).json({ error: 'Invalid status' });
    }

    const purchase = await Purchase.findByIdAndUpdate(
      req.params.id,
      { status },
      { new: true }
    );

    if (!purchase) {
      return res.status(404).json({ error: 'Purchase not found' });
    }

    res.json(purchase);
  } catch (error) {
    console.error('Error updating purchase status:', error);
    res.status(500).json({ error: 'Failed to update purchase status' });
  }
});

module.exports = router;
