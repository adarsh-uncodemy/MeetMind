import mongoose from 'mongoose';

const participantSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    displayName: { type: String, required: true },
    email: { type: String },
  },
  { _id: true }
);

const audioAssetSchema = new mongoose.Schema(
  {
    storageKey: { type: String, required: true },
    originalFilename: { type: String },
    mimeType: { type: String },
    sizeBytes: { type: Number },
    durationSeconds: { type: Number },
    checksum: { type: String },
    uploadedAt: { type: Date, default: Date.now },
    deletedAt: { type: Date, default: null },
  },
  { _id: true }
);

const transcriptSegmentSchema = new mongoose.Schema(
  {
    speakerLabel: { type: String, default: 'Speaker' },
    startMs: { type: Number, required: true },
    endMs: { type: Number, required: true },
    text: { type: String, required: true },
    confidence: { type: Number, default: 1 },
  },
  { _id: true }
);

const transcriptSchema = new mongoose.Schema(
  {
    version: { type: Number, default: 1 },
    language: { type: String, default: 'en' },
    fullText: { type: String, default: '' },
    status: { type: String, enum: ['pending', 'processing', 'completed', 'failed'], default: 'pending' },
    provider: { type: String, default: 'mock' },
    segments: [transcriptSegmentSchema],
    errorMessage: { type: String },
  },
  { timestamps: true, _id: true }
);

const summarySchema = new mongoose.Schema(
  {
    overview: { type: String, default: '' },
    keyPoints: [{ type: String }],
    decisions: [{ decision: String, evidence: String }],
    risks: [{ type: String }],
    openQuestions: [{ type: String }],
    version: { type: Number, default: 1 },
    provider: { type: String, default: 'mock' },
  },
  { timestamps: true, _id: true }
);

const actionItemSchema = new mongoose.Schema(
  {
    title: { type: String, required: true },
    description: { type: String, default: '' },
    assigneeUser: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    assigneeName: { type: String, default: null },
    status: {
      type: String,
      enum: ['open', 'in_progress', 'completed', 'cancelled'],
      default: 'open',
    },
    priority: { type: String, enum: ['low', 'medium', 'high'], default: 'medium' },
    dueAt: { type: Date, default: null },
    sourceSegmentId: { type: mongoose.Schema.Types.ObjectId, default: null },
    evidence: { type: String, default: '' },
    confidence: { type: Number, default: 1 },
    needsReview: { type: Boolean, default: false },
  },
  { timestamps: true, _id: true }
);

const reminderSchema = new mongoose.Schema(
  {
    actionItemId: { type: mongoose.Schema.Types.ObjectId, required: true },
    recipientUser: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    scheduledAt: { type: Date, required: true },
    channel: { type: String, enum: ['in_app', 'email'], default: 'in_app' },
    status: { type: String, enum: ['pending', 'sent', 'failed', 'cancelled'], default: 'pending' },
    sentAt: { type: Date },
    idempotencyKey: { type: String, unique: true, sparse: true },
  },
  { timestamps: true, _id: true }
);

const meetingSchema = new mongoose.Schema(
  {
    workspace: { type: mongoose.Schema.Types.ObjectId, ref: 'Workspace', required: true },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    title: { type: String, required: true, trim: true },
    description: { type: String, default: '' },
    meetingAt: { type: Date, default: Date.now },
    status: {
      type: String,
      enum: [
        'draft',
        'uploaded',
        'queued',
        'transcribing',
        'summarizing',
        'extracting',
        'completed',
        'failed',
      ],
      default: 'draft',
    },
    language: { type: String, default: 'en' },
    durationSeconds: { type: Number, default: 0 },
    participants: [participantSchema],
    audioAssets: [audioAssetSchema],
    transcripts: [transcriptSchema],
    summaries: [summarySchema],
    actionItems: [actionItemSchema],
    reminders: [reminderSchema],
    processingError: { type: String },
    jobId: { type: String },
  },
  { timestamps: true }
);

meetingSchema.index({ workspace: 1, meetingAt: -1 });
meetingSchema.index({ status: 1 });
meetingSchema.index({ 'actionItems.assigneeUser': 1 });
meetingSchema.index({ 'actionItems.dueAt': 1 });
meetingSchema.index({ title: 'text', description: 'text' });

const Meeting = mongoose.model('Meeting', meetingSchema);
export default Meeting;
