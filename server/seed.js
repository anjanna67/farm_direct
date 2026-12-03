import 'dotenv/config';
import bcrypt from 'bcryptjs';
import mongoose from 'mongoose';
import User from './models/User.js';
import Product from './models/Product.js';

await mongoose.connect(process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/farmdirect');

const hash = (p) => bcrypt.hash(p, 10);
async function ensure(email, data) {
  let u = await User.findOne({ email });
  if (!u) u = await User.create({ email, ...data, password: await hash(data.password) });
  return u;
}

await ensure('admin@farmdirect.test', {
  name: 'Platform Admin',
  role: 'admin',
  password: 'admin123',
  verification: { status: 'verified' },
});

const farmer = await ensure('farmer@farmdirect.test', {
  name: 'Ramesh Reddy',
  role: 'farmer',
  password: 'farmer123',
  phone: '9000000001',
  address: 'Siddipet, Telangana',
  location: { lat: 18.1018, lng: 78.852 },
  verification: { status: 'verified', idType: 'Pattadar passbook', idNumber: 'TS-DEMO-0001', reviewedAt: new Date() },
});

await ensure('customer@farmdirect.test', {
  name: 'Anita Sharma',
  role: 'customer',
  password: 'customer123',
  phone: '9000000002',
  address: 'Madhapur, Hyderabad, Telangana',
  location: { lat: 17.4399, lng: 78.3489 },
  verification: { status: 'pending' },
});

if (!(await Product.countDocuments({ farmer: farmer._id }))) {
  await Product.insertMany([
    { farmer: farmer._id, name: 'Sona Masuri Rice (organic)', category: 'grain', isOrganic: true, pricePerKg: 68, quantityKg: 500, minOrderKg: 5, description: 'Naturally grown, stone-polished.' },
    { farmer: farmer._id, name: 'Tomatoes', category: 'vegetable', isOrganic: false, pricePerKg: 28, quantityKg: 120, minOrderKg: 2, description: 'Picked this morning.' },
    { farmer: farmer._id, name: 'Red Gram (toor dal)', category: 'pulse', isOrganic: true, pricePerKg: 135, quantityKg: 200, minOrderKg: 5 },
  ]);
}

console.log('Seeded. Logins: admin@farmdirect.test / admin123, farmer@farmdirect.test / farmer123, customer@farmdirect.test / customer123');
await mongoose.disconnect();
