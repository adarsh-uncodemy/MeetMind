import { v4 as uuidv4 } from 'uuid';
import path from 'path';
import fs from 'fs/promises';
import Meeting from '../models/Meeting.js';
import { transcribeAudio } from '../providers/speech.js';
import { analyzeTranscript } from '../providers/llm.js';
import config from '../config/index.js';

/**
 * Process uploaded audio: transcribe → summarize → extract actions.
 * Runs "in the background" (async) so the upload endpoint can return quickly.
 */
export async function processMeetingAudio(meetingId) {
  const meeting = await Meeting.findById(meetingId);
  if (!meeting) return;

  try {
    meeting.status = 'transcribing';
    await meeting.save();

    const latestAudio = meeting.audioAssets[meeting.audioAssets.length - 1];
    if (!latestAudio) throw new Error('No audio asset found');

    const filePath = path.join(config.audioStoragePath, latestAudio.storageKey);

    // 1. Transcription
    const transcriptResult = await transcribeAudio({
      filePath,
      mimeType: latestAudio.mimeType,
      language: meeting.language,
    });

    const transcriptDoc = {
      version: (meeting.transcripts?.length || 0) + 1,
      language: transcriptResult.language,
      fullText: transcriptResult.fullText,
      status: 'completed',
      provider: transcriptResult.provider,
      segments: transcriptResult.segments,
    };
    meeting.transcripts.push(transcriptDoc);
    meeting.durationSeconds = transcriptResult.durationSeconds || meeting.durationSeconds;
    meeting.status = 'summarizing';
    await meeting.save();

    // 2. LLM analysis
    meeting.status = 'extracting';
    await meeting.save();

    const analysis = await analyzeTranscript({
      fullText: transcriptResult.fullText,
      segments: transcriptResult.segments,
      meetingAt: meeting.meetingAt,
    });

    const summaryDoc = {
      overview: analysis.overview,
      keyPoints: analysis.keyPoints || [],
      decisions: analysis.decisions || [],
      risks: analysis.risks || [],
      openQuestions: analysis.openQuestions || [],
      version: (meeting.summaries?.length || 0) + 1,
      provider: analysis.provider,
    };
    meeting.summaries.push(summaryDoc);

    // Map action items — never invent owners/dates
    for (const item of analysis.actionItems || []) {
      meeting.actionItems.push({
        title: item.title,
        description: item.description || '',
        assigneeName: item.owner_name || null,
        assigneeUser: null, // human must confirm / map
        status: 'open',
        priority: item.priority || 'medium',
        dueAt: item.due_date ? new Date(item.due_date) : null,
        evidence: item.evidence || '',
        confidence: item.confidence ?? 0.5,
        needsReview: item.needs_review !== false, // default true for safety
      });
    }

    meeting.status = 'completed';
    meeting.processingError = undefined;
    await meeting.save();
    console.log(`[Job] Meeting ${meetingId} processing completed`);
  } catch (err) {
    console.error(`[Job] Meeting ${meetingId} failed:`, err.message);
    meeting.status = 'failed';
    meeting.processingError = err.message;
    await meeting.save();
  }
}

/**
 * Ensure upload directory exists.
 */
export async function ensureUploadDir() {
  await fs.mkdir(config.audioStoragePath, { recursive: true });
}

/**
 * Save uploaded file and attach metadata to meeting, then kick off processing.
 */
export async function handleAudioUpload(meeting, file) {
  await ensureUploadDir();
  const storageKey = `${uuidv4()}${path.extname(file.originalname) || '.audio'}`;
  const dest = path.join(config.audioStoragePath, storageKey);
  await fs.writeFile(dest, file.buffer);

  meeting.audioAssets.push({
    storageKey,
    originalFilename: file.originalname,
    mimeType: file.mimetype,
    sizeBytes: file.size,
    uploadedAt: new Date(),
  });
  meeting.status = 'queued';
  meeting.jobId = uuidv4();
  await meeting.save();

  // Fire-and-forget processing (in production use a real queue)
  setImmediate(() => processMeetingAudio(meeting._id.toString()));

  return meeting;
}
