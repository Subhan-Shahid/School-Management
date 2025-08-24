require('dotenv').config();
const mongoose = require('mongoose');
const User = require('./models/User');

(async () => {
  try {
    const mongoURI = process.env.MONGO_URI || 'mongodb://localhost:27017/pharmacy';
    await mongoose.connect(mongoURI, {
      useNewUrlParser: true,
      useUnifiedTopology: true,
    });

    const username = 'admin1';
    const password = 'admin1122';
    const role = 'admin';

    const existing = await User.findOne({ username });
    if (existing) {
      console.log('Admin user already exists:', username);
    } else {
      const user = new User({ username, password, role });
      await user.save();
      console.log('Admin user created successfully:', username);
    }
    process.exit(0);
  } catch (err) {
    console.error('Error creating admin user:', err);
    process.exit(1);
  }
})();
