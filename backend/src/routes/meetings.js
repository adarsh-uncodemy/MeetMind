import { Router } from 'express';
import mongoose from 'mongoose';
import multer from 'multer';
import { body, validationResult } from 'express-validator';
import Meeting from '../models/Meeting.js';
import Workspace from '../models/Workspace.js';
import { protect } from '../middleware/auth.js';
import { handleAudioUpload } from '../services/meetingService.js';
import config from '../config/index.js';

const router = Router();

router.param('id', (req, res, next, id) => {
  if (!mongoose.isValidObjectId(id)) {
    return res.status(400).json({ success: false, message: 'Invalid meeting id' });
  }
  next();
});

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: config.maxAudioSizeMb * 1024 * 1024 },
  fileFilter: (req, file, cb) => {
    const allowed = [
      'audio/mpeg',
      'audio/mp3',
      'audio/wav',
      'audio/x-wav',
      'audio/mp4',
      'audio/m4a',
      'audio/webm',
      'audio/ogg',
      'video/webm', // browser recordings sometimes
    ];
    if (allowed.includes(file.mimetype) || file.originalname.match(/\.(mp3|wav|m4a|ogg|webm)$/i)) {
      cb(null, true);
    } else {
      cb(new Error('Unsupported audio format. Use MP3, WAV, M4A, OGG or WebM.'));
    }
  },
});

/** Helper: verify user belongs to workspace */
async function userInWorkspace(userId, workspaceId) {
  if (!mongoose.isValidObjectId(workspaceId)) return false;
  const ws = await Workspace.findOne({
    _id: workspaceId,
    'members.user': userId,
  });
  return !!ws;
}

/**
 * POST /api/meetings
 */
router.post(
  '/',
  protect,
  [
    body('title').trim().notEmpty().withMessage('Title is required'),
    body('workspaceId').notEmpty().withMessage('workspaceId is required'),
  ],
  async (req, res) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ success: false, errors: errors.array() });
    }

    try {
      const { title, description, meetingAt, workspaceId, participants, language } = req.body;
      if (!(await userInWorkspace(req.user._id, workspaceId))) {
        return res.status(403).json({ success: false, message: 'Not a member of this workspace' });
      }

      const meeting = await Meeting.create({
        workspace: workspaceId,
        createdBy: req.user._id,
        title,
        description: description || '',
        meetingAt: meetingAt ? new Date(meetingAt) : new Date(),
        language: language || 'en',
        participants: participants || [],
        status: 'draft',
      });

      res.status(201).json({ success: true, meeting });
    } catch (err) {
      console.error(err);
      res.status(500).json({ success: false, message: 'Failed to create meeting' });
    }
  }
);

/**
 * GET /api/meetings
 */
router.get('/', protect, async (req, res) => {
  try {
    const { workspaceId, status, page = 1, limit = 20 } = req.query;
    if (!workspaceId) {
      return res.status(400).json({ success: false, message: 'workspaceId query param required' });
    }
    if (!(await userInWorkspace(req.user._id, workspaceId))) {
      return res.status(403).json({ success: false, message: 'Forbidden' });
    }

    const filter = { workspace: workspaceId };
    if (status) filter.status = status;

    const skip = (parseInt(page, 10) - 1) * parseInt(limit, 10);
    const [meetings, total] = await Promise.all([
      Meeting.find(filter)
        .sort({ meetingAt: -1 })
        .skip(skip)
        .limit(parseInt(limit, 10))
        .select('-transcripts.segments -audioAssets')
        .lean(),
      Meeting.countDocuments(filter),
    ]);

    res.json({
      success: true,
      meetings,
      pagination: { page: parseInt(page, 10), limit: parseInt(limit, 10), total },
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ success: false, message: 'Failed to list meetings' });
  }
});

/**
 * GET /api/meetings/:id
 */
router.get('/:id', protect, async (req, res) => {
  try {
    const meeting = await Meeting.findById(req.params.id)
      .populate('createdBy', 'name email')
      .populate('actionItems.assigneeUser', 'name email');
    if (!meeting) {
      return res.status(404).json({ success: false, message: 'Meeting not found' });
    }
    if (!(await userInWorkspace(req.user._id, meeting.workspace))) {
      return res.status(403).json({ success: false, message: 'Forbidden' });
    }
    res.json({ success: true, meeting });
  } catch (err) {
    res.status(500).json({ success: false, message: 'Failed to get meeting' });
  }
});

/**
 * PATCH /api/meetings/:id
 */
router.patch('/:id', protect, async (req, res) => {
  try {
    const meeting = await Meeting.findById(req.params.id);
    if (!meeting) return res.status(404).json({ success: false, message: 'Not found' });
    if (!(await userInWorkspace(req.user._id, meeting.workspace))) {
      return res.status(403).json({ success: false, message: 'Forbidden' });
    }

    const allowed = ['title', 'description', 'meetingAt', 'language', 'participants'];
    for (const key of allowed) {
      if (req.body[key] !== undefined) meeting[key] = req.body[key];
    }
    await meeting.save();
    res.json({ success: true, meeting });
  } catch (err) {
    res.status(500).json({ success: false, message: 'Update failed' });
  }
});

/**
 * DELETE /api/meetings/:id
 */
router.delete('/:id', protect, async (req, res) => {
  try {
    const meeting = await Meeting.findById(req.params.id);
    if (!meeting) return res.status(404).json({ success: false, message: 'Not found' });
    if (!(await userInWorkspace(req.user._id, meeting.workspace))) {
      return res.status(403).json({ success: false, message: 'Forbidden' });
    }
    await meeting.deleteOne();
    res.json({ success: true, message: 'Meeting deleted' });
  } catch (err) {
    res.status(500).json({ success: false, message: 'Delete failed' });
  }
});

/**
 * POST /api/meetings/:id/audio
 * Upload audio and enqueue processing (demo mock transcription).
 */
router.post(
  '/:id/audio',
  protect,
  (req, res, next) => {
    upload.single('audio')(req, res, (err) => {
      if (err) {
        return res.status(400).json({ success: false, message: err.message });
      }
      next();
    });
  },
  async (req, res) => {
    try {
      if (!req.file) {
        return res.status(400).json({ success: false, message: 'No audio file uploaded' });
      }
      const meeting = await Meeting.findById(req.params.id);
      if (!meeting) return res.status(404).json({ success: false, message: 'Meeting not found' });
      if (!(await userInWorkspace(req.user._id, meeting.workspace))) {
        return res.status(403).json({ success: false, message: 'Forbidden' });
      }

      const updated = await handleAudioUpload(meeting, req.file);
      res.status(202).json({
        success: true,
        message: 'Audio uploaded. Processing started (demo mode uses mock transcript).',
        meeting: updated,
        demoMode: config.demoMode,
      });
    } catch (err) {
      console.error(err);
      res.status(500).json({ success: false, message: 'Upload processing failed' });
    }
  }
);

/**
 * GET /api/meetings/:id/transcript
 */
router.get('/:id/transcript', protect, async (req, res) => {
  try {
    const meeting = await Meeting.findById(req.params.id);
    if (!meeting) return res.status(404).json({ success: false, message: 'Not found' });
    if (!(await userInWorkspace(req.user._id, meeting.workspace))) {
      return res.status(403).json({ success: false, message: 'Forbidden' });
    }
    const latest = meeting.transcripts?.[meeting.transcripts.length - 1] || null;
    res.json({ success: true, transcript: latest, status: meeting.status });
  } catch (err) {
    res.status(500).json({ success: false, message: 'Failed' });
  }
});

/**
 * GET /api/meetings/:id/summary
 */
router.get('/:id/summary', protect, async (req, res) => {
  try {
    const meeting = await Meeting.findById(req.params.id);
    if (!meeting) return res.status(404).json({ success: false, message: 'Not found' });
    if (!(await userInWorkspace(req.user._id, meeting.workspace))) {
      return res.status(403).json({ success: false, message: 'Forbidden' });
    }
    const latest = meeting.summaries?.[meeting.summaries.length - 1] || null;
    res.json({ success: true, summary: latest });
  } catch (err) {
    res.status(500).json({ success: false, message: 'Failed' });
  }
});

/**
 * PATCH /api/action-items/:meetingId/:itemId  (nested for simplicity)
 */
router.patch('/:id/action-items/:itemId', protect, async (req, res) => {
  try {
    const meeting = await Meeting.findById(req.params.id);
    if (!meeting) return res.status(404).json({ success: false, message: 'Not found' });
    if (!(await userInWorkspace(req.user._id, meeting.workspace))) {
      return res.status(403).json({ success: false, message: 'Forbidden' });
    }

    const item = meeting.actionItems.id(req.params.itemId);
    if (!item) return res.status(404).json({ success: false, message: 'Action item not found' });

    const fields = ['title', 'description', 'status', 'priority', 'dueAt', 'assigneeName', 'needsReview'];
    for (const f of fields) {
      if (req.body[f] !== undefined) item[f] = req.body[f];
    }
    if (req.body.assigneeUser !== undefined) item.assigneeUser = req.body.assigneeUser;
    if (req.body.needsReview === false) item.needsReview = false;

    await meeting.save();
    res.json({ success: true, actionItem: item });
  } catch (err) {
    res.status(500).json({ success: false, message: 'Update failed' });
  }
});

/**
 * GET /api/search
 */
router.get('/search/q', protect, async (req, res) => {
  // Note: this is under /api/meetings/search/q to keep router simple; real app would have /api/search
  try {
    const { q, workspaceId } = req.query;
    if (!workspaceId || !q) {
      return res.status(400).json({ success: false, message: 'q and workspaceId required' });
    }
    if (!(await userInWorkspace(req.user._id, workspaceId))) {
      return res.status(403).json({ success: false, message: 'Forbidden' });
    }
    const meetings = await Meeting.find({
      workspace: workspaceId,
      $text: { $search: q },
    })
      .limit(20)
      .select('title status meetingAt')
      .lean();
    res.json({ success: true, results: meetings });
  } catch (err) {
    res.json({ success: true, results: [] }); // text index may not exist yet
  }
});

export default router;
