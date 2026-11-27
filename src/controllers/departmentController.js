import Department from '../models/Department.js';
import Employee from '../models/Employee.js';
import ApiError from '../utils/ApiError.js';
import catchAsync from '../utils/catchAsync.js';
import { audit } from '../utils/audit.js';

export const listDepartments = catchAsync(async (req, res) => {
  const { all } = req.query;
  const filter = all === 'true' ? {} : { isActive: true };
  const items = await Department.find(filter).sort({ name: 1 });
  const withCounts = await Promise.all(items.map(async (d) => ({
    ...d.toObject(),
    employeeCount: await Employee.countDocuments({ department: d._id, isActive: true }),
  })));
  res.json({ success: true, items: withCounts });
});

export const createDepartment = catchAsync(async (req, res) => {
  const dept = await Department.create(req.body);
  await audit(req, 'department.create', 'Department', dept._id);
  res.status(201).json({ success: true, department: dept });
});

export const updateDepartment = catchAsync(async (req, res) => {
  const dept = await Department.findByIdAndUpdate(req.params.id, req.body, { new: true });
  if (!dept) throw new ApiError(404, 'Department not found');
  await audit(req, 'department.update', 'Department', dept._id);
  res.json({ success: true, department: dept });
});

export const deleteDepartment = catchAsync(async (req, res) => {
  const count = await Employee.countDocuments({ department: req.params.id, isActive: true });
  if (count > 0) throw new ApiError(400, `Department has ${count} active employees`);
  const dept = await Department.findByIdAndUpdate(req.params.id, { isActive: false }, { new: true });
  if (!dept) throw new ApiError(404, 'Department not found');
  await audit(req, 'department.deactivate', 'Department', dept._id);
  res.json({ success: true, message: 'Department deactivated' });
});
