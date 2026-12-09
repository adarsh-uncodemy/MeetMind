import { Router } from 'express';
import { body, validationResult } from 'express-validator';
import User from '../models/User.js';
import Workspace from '../models/Workspace.js';
import { signToken, protect } from '../middleware/auth.js';

const router = Router();

/**
 * POST /api/auth/register
 */
router.post(
  '/register',
  [
    body('name').trim().notEmpty().withMessage('Name is required'),
    body('email').isEmail().normalizeEmail().withMessage('Valid email required'),
    body('password').isLength({ min: 8 }).withMessage('Password must be at least 8 characters'),
  ],
  async (req, res) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ success: false, errors: errors.array() });
    }

    try {
      const { name, email, password, timezone } = req.body;
      const existing = await User.findOne({ email });
      if (existing) {
        return res.status(409).json({ success: false, message: 'Email already registered' });
      }

      const passwordHash = await User.hashPassword(password);
      const user = await User.create({
        name,
        email,
        passwordHash,
        timezone: timezone || 'UTC',
      });

      // Auto-create personal workspace
      const workspace = await Workspace.create({
        name: `${name}'s Workspace`,
        createdBy: user._id,
        members: [{ user: user._id, role: 'owner' }],
      });

      const token = signToken(user._id);
      res.status(201).json({
        success: true,
        token,
        user: user.toJSON(),
        workspaceId: workspace._id,
      });
    } catch (err) {
      console.error('Register error:', err);
      res.status(500).json({ success: false, message: 'Registration failed' });
    }
  }
);

/**
 * POST /api/auth/login
 */
router.post(
  '/login',
  [
    body('email').isEmail().normalizeEmail(),
    body('password').notEmpty(),
  ],
  async (req, res) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ success: false, errors: errors.array() });
    }

    try {
      const { email, password } = req.body;
      const user = await User.findOne({ email });
      if (!user || !(await user.comparePassword(password))) {
        return res.status(401).json({ success: false, message: 'Invalid email or password' });
      }

      const token = signToken(user._id);
      // Find primary workspace
      const workspace = await Workspace.findOne({ 'members.user': user._id }).sort({ createdAt: 1 });

      res.json({
        success: true,
        token,
        user: user.toJSON(),
        workspaceId: workspace?._id || null,
      });
    } catch (err) {
      console.error('Login error:', err);
      res.status(500).json({ success: false, message: 'Login failed' });
    }
  }
);

/**
 * GET /api/auth/me
 */
router.get('/me', protect, async (req, res) => {
  const workspace = await Workspace.findOne({ 'members.user': req.user._id }).sort({ createdAt: 1 });
  res.json({
    success: true,
    user: req.user,
    workspaceId: workspace?._id || null,
  });
});

export default router;
