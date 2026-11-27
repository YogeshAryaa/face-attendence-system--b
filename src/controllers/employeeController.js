import Employee from '../models/Employee.js';
import User from '../models/User.js';
import SecurityAlert from '../models/SecurityAlert.js';
import ApiError from '../utils/ApiError.js';
import catchAsync from '../utils/catchAsync.js';
import { audit } from '../utils/audit.js';
import { uploadImage, deleteImage, isCloudinaryConfigured } from '../services/cloudinaryService.js';
import { createEmployeeUser } from './authController.js';
import { assertFaceIsUnique, assertSamplesAreLiveAndDiverse } from '../services/faceService.js';

export const listEmployees = catchAsync(async (req, res) => {
  const { q = '', department, page = 1, limit = 10, all = '' } = req.query;
  const filter = { isActive: true };
  if (department) filter.department = department;
  if (q) filter.$or = [
    { name: new RegExp(q, 'i') },
    { employeeCode: new RegExp(q, 'i') },
    { email: new RegExp(q, 'i') },
  ];

  if (all === 'true') {
    const items = await Employee.find(filter)
      .populate('department', 'name').populate('shift', 'name startTime endTime')
      .sort({ name: 1 });
    return res.json({ success: true, items, total: items.length, page: 1, pages: 1 });
  }

  const skip = (Number(page) - 1) * Number(limit);
  const [items, total] = await Promise.all([
    Employee.find(filter)
      .populate('department', 'name').populate('shift', 'name startTime endTime')
      .sort({ createdAt: -1 }).skip(skip).limit(Number(limit)),
    Employee.countDocuments(filter),
  ]);
  res.json({ success: true, items, total, page: Number(page), pages: Math.ceil(total / Number(limit)) });
});

export const getEmployee = catchAsync(async (req, res) => {
  const emp = await Employee.findById(req.params.id)
    .populate('department', 'name').populate('shift');
  if (!emp) throw new ApiError(404, 'Employee not found');
  res.json({ success: true, employee: emp });
});

export const createEmployee = catchAsync(async (req, res) => {
  const data = req.body;
  let photoUrl = '', photoPublicId = '';
  let photoSkipped = false;

  if (req.file) {
    if (isCloudinaryConfigured()) {
      const uploaded = await uploadImage(req.file.buffer);
      photoUrl = uploaded.secure_url;
      photoPublicId = uploaded.public_id;
    } else {
      photoSkipped = true;
    }
  }

  let user;
  try {
    user = await createEmployeeUser({
      name: data.name,
      email: data.email,
      password: data.employeeCode + '@' + Math.random().toString(36).slice(2, 8), // initial password = code + random
    });
    const emp = await Employee.create({
      ...data,
      user: user._id,
      photoUrl,
      photoPublicId,
      joinDate: data.joinDate ? new Date(data.joinDate) : new Date(),
    });
    user.employee = emp._id;
    await user.save();
    await audit(req, 'employee.create', 'Employee', emp._id, { name: emp.name });
    res.status(201).json({ success: true, employee: emp, photoSkipped, initialPasswordNote: 'Password = EMPLOYEE_CODE + random suffix (see User record or reset).' });
  } catch (err) {
    if (photoPublicId) await deleteImage(photoPublicId);
    if (user) await User.deleteOne({ _id: user._id });
    throw err;
  }
});

export const updateEmployee = catchAsync(async (req, res) => {
  const emp = await Employee.findById(req.params.id);
  if (!emp) throw new ApiError(404, 'Employee not found');

  const photoSkipped = Boolean(req.file && !isCloudinaryConfigured());
  if (req.file && !photoSkipped) {
    const uploaded = await uploadImage(req.file.buffer);
    await deleteImage(emp.photoPublicId);
    emp.photoUrl = uploaded.secure_url;
    emp.photoPublicId = uploaded.public_id;
  }

  const fields = ['name', 'email', 'phone', 'designation', 'department', 'shift', 'employeeCode', 'joinDate'];
  for (const f of fields) if (req.body[f] !== undefined) emp[f] = req.body[f];

  await emp.save();
  await audit(req, 'employee.update', 'Employee', emp._id);
  res.json({ success: true, employee: emp, photoSkipped });
});

export const deleteEmployee = catchAsync(async (req, res) => {
  const emp = await Employee.findById(req.params.id);
  if (!emp) throw new ApiError(404, 'Employee not found');
  emp.isActive = false; // soft delete — preserves attendance history
  await emp.save();
  if (emp.user) await User.updateOne({ _id: emp.user }, { isActive: false });
  await audit(req, 'employee.deactivate', 'Employee', emp._id, { name: emp.name });
  res.json({ success: true, message: 'Employee deactivated' });
});

// Register / re-register face embeddings (admin, from webcam capture)
export const registerFace = catchAsync(async (req, res) => {
  const emp = await Employee.findById(req.params.id).select('+faceEmbeddings');
  if (!emp) throw new ApiError(404, 'Employee not found');

  const { embeddings } = req.body;
  try {
    assertSamplesAreLiveAndDiverse(embeddings);
  } catch (err) {
    try {
      await SecurityAlert.create({
        type: 'spoofing_attempt',
        title: 'Biometric Spoofing Attempt at Registration',
        message: `Employee "${emp.name}" (${emp.employeeCode}) registration attempted with static duplicate photo samples.`,
        severity: 'high',
        source: 'Face Registration',
        employee: emp._id,
        employeeName: emp.name,
        employeeCode: emp.employeeCode,
        ipAddress: req.ip || '',
      });
    } catch {}
    throw err;
  }
  await assertFaceIsUnique(emp._id, embeddings);
  const Setting = (await import('../models/Setting.js')).default;
  const s = (await Setting.findOne({ key: 'global' })) ||
    (await Setting.create({ key: 'global' }));
  const max = s.maxEmbeddingsPerEmployee ||
    parseInt(process.env.MAX_EMBEDDINGS_PER_EMPLOYEE || '5', 10);

  emp.faceEmbeddings = embeddings.slice(0, max);
  emp.faceRegistered = true;
  await emp.save();
  await audit(req, 'employee.registerFace', 'Employee', emp._id, {
    samples: embeddings.length,
  });
  res.json({ success: true, message: 'Face registered successfully', faceRegistered: true });
});

export const removeFace = catchAsync(async (req, res) => {
  const emp = await Employee.findById(req.params.id).select('+faceEmbeddings');
  if (!emp) throw new ApiError(404, 'Employee not found');
  emp.faceEmbeddings = [];
  emp.faceRegistered = false;
  await emp.save();
  await audit(req, 'employee.removeFace', 'Employee', emp._id);
  res.json({ success: true, message: 'Face data removed' });
});
