const express = require('express');
const router = express.Router();
const mongoose = require('mongoose');
const { Types } = mongoose;

// Utility to get all collection names (excluding system collections)
// Includes both actual DB collections and Mongoose model collection names
async function getCollectionNames() {
  const collections = await mongoose.connection.db.listCollections().toArray();
  const namesSet = new Set(
    collections
      .map((c) => c.name)
      .filter((name) => name && !name.startsWith('system.'))
  );

  // Add Mongoose model collection names so empty datasets are visible
  try {
    const modelCollections = Object.values(mongoose.connection.models)
      .map((m) => m.collection && m.collection.collectionName)
      .filter((name) => typeof name === 'string' && name && !name.startsWith('system.'));
    for (const name of modelCollections) namesSet.add(name);
  } catch (e) {
    console.warn('Unable to read Mongoose model collections:', e?.message || e);
  }

  return Array.from(namesSet).sort();
}

/*
  GET /api/backup
  Returns JSON object containing arrays for each collection.
  Sets Content-Disposition so browser downloads a .json file.
*/
router.get('/', async (req, res) => {
  try {
    const names = await getCollectionNames();
    const backup = {};

    for (const name of names) {
      const docs = await mongoose.connection.db.collection(name).find({}).toArray();
      backup[name] = docs;
    }

    const json = JSON.stringify(backup);
    const filename = `pharmacy-backup-${new Date().toISOString().split('T')[0]}.json`;

    res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
    res.setHeader('Content-Type', 'application/json');
    res.send(json);
  } catch (err) {
    console.error('Backup export failed:', err);
    res.status(500).json({ message: 'Failed to create backup' });
  }
});

// List available (non-system) collections for selective deletion
router.get('/collections', async (req, res) => {
  try {
    const names = await getCollectionNames();
    res.json({ collections: names });
  } catch (err) {
    console.error('List collections failed:', err);
    res.status(500).json({ message: 'Failed to list collections' });
  }
});

/*
  POST /api/backup/restore
  Accepts JSON (same structure as export) and replaces data in collections.
*/
// DELETE /api/backup - Danger! Deletes all non-system collections
router.delete('/', async (req, res) => {
  try {
    const names = await getCollectionNames();
    for (const name of names) {
      await mongoose.connection.db.collection(name).deleteMany({});
    }
    res.json({ message: 'All data deleted' });
  } catch (err) {
    console.error('Delete all data failed:', err);
    res.status(500).json({ message: 'Failed to delete data', error: err.message });
  }
});

// DELETE /api/backup/collection/:name - Danger! Deletes a specific collection
router.delete('/collection/:name', async (req, res) => {
  try {
    const { name } = req.params;
    if (!name) return res.status(400).json({ message: 'Collection name is required' });

    const names = await getCollectionNames();
    if (!names.includes(name)) {
      return res.status(404).json({ message: 'Collection not found' });
    }

    await mongoose.connection.db.collection(name).deleteMany({});
    res.json({ message: `Collection '${name}' cleared` });
  } catch (err) {
    console.error('Delete collection failed:', err);
    res.status(500).json({ message: 'Failed to delete collection', error: err.message });
  }
});

router.post('/restore', async (req, res) => {
  try {
    const data = req.body;
    if (!data || typeof data !== 'object') {
      return res.status(400).json({ message: 'Invalid backup data' });
    }

    // Iterate collections without transactions (stand-alone MongoDB deployments don’t support them)
    for (const [name, docs] of Object.entries(data)) {
      const col = mongoose.connection.db.collection(name);
      await col.deleteMany({});
      if (Array.isArray(docs) && docs.length > 0) {
        // Convert _id strings back to ObjectId where necessary
        const transformed = docs.map((d) => {
          if (d._id) {
            // Case 1: plain hex string
            if (typeof d._id === 'string') {
              if (Types.ObjectId.isValid(d._id)) {
                d._id = new Types.ObjectId(d._id);
              }
            }
            // Case 2: $oid wrapper produced by EJSON
            else if (typeof d._id === 'object' && d._id.$oid && typeof d._id.$oid === 'string') {
              if (Types.ObjectId.isValid(d._id.$oid)) {
                d._id = new Types.ObjectId(d._id.$oid);
              }
            }
            // Case 3: Raw BSON object from JSON.stringify on driver ObjectId
            else if (typeof d._id === 'object' && d._id._bsontype === 'ObjectId' && Array.isArray(d._id.id)) {
              // Convert byte array to Buffer -> ObjectId
              const buf = Buffer.from(d._id.id);
              d._id = new Types.ObjectId(buf);
            }
          }
          return d;
        });
        try {
          await col.insertMany(transformed, { ordered: false }); // continue on dup errors
        } catch (bulkErr) {
          if (bulkErr && bulkErr.code === 11000) {
            console.warn(`Duplicate key errors ignored for collection ${name}`);
          } else {
            throw bulkErr; // rethrow other errors
          }
        }
      }
    }
    res.json({ message: 'Database restored successfully' });
  } catch (err) {
    console.error('Backup restore failed:', err);
    res.status(500).json({ message: 'Failed to restore backup', error: err.message });
  }
});

module.exports = router; 