import User from '../models/User.js';
import Employee from '../models/Employee.js';
import ApiError from '../utils/ApiError.js';
import catchAsync from '../utils/catchAsync.js';
import { signToken } from '../middleware/auth.js';
import { audit } from '../utils/audit.js';
import bcrypt from 'bcryptjs';

export const login = catchAsync(async (req, res) => {
  const { email, password } = req.body;
  const user = await User.findOne({ email }).select('+password');
  if (!user || !(await user.comparePassword(password))) {
    throw new ApiError(401, 'Invalid email or password');
  }
  if (!user.isActive) throw new ApiError(403, 'Account is deactivated');

  await audit({ ...req, user }, 'auth.login', 'User', user._id, { email });
  res.json({
    success: true,
    token: signToken(user),
    user: { id: user._id, name: user.name, email: user.email, role: user.role, employee: user.employee },
  });
});

export const me = catchAsync(async (req, res) => {
  const user = req.user.toObject();
  if (user.role === 'employee' && user.employee) {
    const emp = await Employee.findById(user.employee).populate('department', 'name').populate('shift');
    return res.json({ success: true, user: { ...user, employee: emp } });
  }
  res.json({ success: true, user });
});

export const changePassword = catchAsync(async (req, res) => {
  const { currentPassword, newPassword } = req.body;
  const user = await User.findById(req.user._id).select('+password');
  if (!(await user.comparePassword(currentPassword))) {
    throw new ApiError(400, 'Current password is incorrect');
  }
  user.password = newPassword;
  await user.save();
  await audit(req, 'auth.changePassword', 'User', user._id);
  res.json({ success: true, message: 'Password updated' });
});

// Used when admin creates an employee: create linked user account
export const createEmployeeUser = async ({ name, email, password }) => {
  const exists = await User.findOne({ email });
  if (exists) throw new ApiError(409, `A user with email ${email} already exists`);
  return User.create({ name, email, password, role: 'employee' });
};

export const resetEmployeePassword = catchAsync(async (req, res) => {
  const { newPassword } = req.body;
  const user = await User.findById(req.params.userId).select('+password');
  if (!user) throw new ApiError(404, 'User not found');
  user.password = await bcrypt.hash(newPassword, 12);
  await user.save();
  await audit(req, 'auth.resetPassword', 'User', user._id);
  res.json({ success: true, message: 'Password reset' });
});
