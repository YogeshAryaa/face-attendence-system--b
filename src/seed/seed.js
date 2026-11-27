import '../config/env.js';
import mongoose from 'mongoose';
import connectDB from '../config/db.js';
import User from '../models/User.js';
import Employee from '../models/Employee.js';
import Department from '../models/Department.js';
import Shift from '../models/Shift.js';
import Holiday from '../models/Holiday.js';
import Setting from '../models/Setting.js';

const run = async () => {
  await connectDB();
  console.log('[seed] clearing demo collections (users/employees/depts/shifts/holidays)...');
  await Promise.all([
    User.deleteMany({}), Employee.deleteMany({}), Department.deleteMany({}),
    Shift.deleteMany({}), Holiday.deleteMany({}),
  ]);

  await Setting.findOneAndUpdate({ key: 'global' }, {}, { upsert: true, new: true, setDefaultsOnInsert: true });

  const [engineering, hr, sales] = await Department.create([
    { name: 'Engineering', description: 'Software development & QA' },
    { name: 'Human Resources', description: 'People ops & recruiting' },
    { name: 'Sales', description: 'Sales & partnerships' },
  ]);

  const general = await Shift.create({ name: 'General', startTime: '09:00', endTime: '18:00' });
  const morning = await Shift.create({ name: 'Morning', startTime: '08:00', endTime: '17:00' });

  const year = new Date().getFullYear();
  await Holiday.create([
    { name: 'New Year Day', date: `${year}-01-01`, recurring: true },
    { name: 'Independence Day', date: `${year}-08-15`, recurring: true },
    { name: 'Diwali', date: `${year}-10-20`, recurring: false },
  ]);

  await User.create({
    name: 'System Admin', email: 'admin@demo.com', password: 'Admin@123', role: 'admin',
  });

  const demoUsers = [];
  const demoEmployees = [
    { code: 'EMP001', name: 'Aarav Sharma', email: 'aarav@demo.com', dept: engineering, shift: general, desig: 'Software Engineer', phone: '9000000001' },
    { code: 'EMP002', name: 'Priya Patel', email: 'priya@demo.com', dept: engineering, shift: general, desig: 'Senior Engineer', phone: '9000000002' },
    { code: 'EMP003', name: 'Rahul Verma', email: 'rahul@demo.com', dept: hr, shift: morning, desig: 'HR Executive', phone: '9000000003' },
    { code: 'EMP004', name: 'Sneha Iyer', email: 'sneha@demo.com', dept: sales, shift: general, desig: 'Sales Manager', phone: '9000000004' },
    { code: 'EMP005', name: 'Vikram Singh', email: 'vikram@demo.com', dept: engineering, shift: morning, desig: 'QA Engineer', phone: '9000000005' },
    { code: 'EMP006', name: 'Ananya Rao', email: 'ananya@demo.com', dept: hr, shift: general, desig: 'Recruiter', phone: '9000000006' },
    { code: 'EMP007', name: 'Kabir Mehta', email: 'kabir@demo.com', dept: sales, shift: morning, desig: 'Sales Executive', phone: '9000000007' },
    { code: 'EMP008', name: 'Ishita Nair', email: 'ishita@demo.com', dept: engineering, shift: general, desig: 'Frontend Developer', phone: '9000000008' },
    { code: 'EMP009', name: 'Arjun Reddy', email: 'arjun@demo.com', dept: sales, shift: general, desig: 'Account Manager', phone: '9000000009' },
    { code: 'EMP010', name: 'Meera Joshi', email: 'meera@demo.com', dept: engineering, shift: morning, desig: 'QA Analyst', phone: '9000000010' },
  ];

  for (const d of demoEmployees) {
    const password = `${d.code}@123`;
    const u = await User.create({ name: d.name, email: d.email, password, role: 'employee' });
    const e = await Employee.create({
      user: u._id, employeeCode: d.code, name: d.name, email: d.email,
      department: d.dept._id, shift: d.shift._id, designation: d.desig, phone: d.phone,
    });
    u.employee = e._id;
    await u.save();
    demoUsers.push({ email: d.email, password });
  }

  console.log('\n[seed] complete!');
  console.log('  Admin    → admin@demo.com / Admin@123');
  demoUsers.forEach((u) => console.log(`  Employee → ${u.email} / ${u.password}`));
  console.log('\n  NOTE: demo employees have NO face registered — register a face via webcam');
  console.log('  (Admin → Employees → Register Face) before testing check-in/out.\n');
  await mongoose.disconnect();
};

run().catch((err) => { console.error(err); process.exit(1); });
