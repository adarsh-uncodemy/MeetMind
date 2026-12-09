/**
 * Speech-to-text provider abstraction.
 * DEMO / mock implementation returns a realistic sample transcript.
 * Swap the implementation behind this interface for real providers (Whisper, Deepgram, AssemblyAI, etc.).
 */

const SAMPLE_TRANSCRIPT = {
  language: 'en',
  segments: [
    {
      speakerLabel: 'Speaker 1',
      startMs: 0,
      endMs: 8500,
      text: "Good morning everyone. Thanks for joining the product planning meeting. Let's review the launch checklist.",
      confidence: 0.96,
    },
    {
      speakerLabel: 'Speaker 2',
      startMs: 8600,
      endMs: 15200,
      text: "Sure. I think we should complete the QA review by Thursday so we have buffer before the release.",
      confidence: 0.94,
    },
    {
      speakerLabel: 'Speaker 1',
      startMs: 15300,
      endMs: 22100,
      text: "Agreed. Priya, can you own the final QA checklist and share it with the team by end of day Thursday?",
      confidence: 0.92,
    },
    {
      speakerLabel: 'Speaker 3',
      startMs: 22200,
      endMs: 27800,
      text: "Yes, I can take that. I'll also flag any open risks in the shared doc.",
      confidence: 0.91,
    },
    {
      speakerLabel: 'Speaker 2',
      startMs: 27900,
      endMs: 34500,
      text: "One risk is the dependency on vendor approval for the new payment flow. We should track that.",
      confidence: 0.93,
    },
    {
      speakerLabel: 'Speaker 1',
      startMs: 34600,
      endMs: 41000,
      text: "Good point. Let's decide to proceed with the revised launch plan assuming vendor sign-off by Friday. Any other open questions?",
      confidence: 0.95,
    },
    {
      speakerLabel: 'Speaker 3',
      startMs: 41100,
      endMs: 46200,
      text: "Who owns the final QA sign-off after the checklist is done?",
      confidence: 0.9,
    },
    {
      speakerLabel: 'Speaker 1',
      startMs: 46300,
      endMs: 51000,
      text: "I'll own the final sign-off. Thanks everyone — meeting notes will be in MeetMind shortly.",
      confidence: 0.97,
    },
  ],
};

/**
 * Transcribe an audio file path (or buffer metadata).
 * In mock mode we ignore the actual audio and return the sample.
 */
export async function transcribeAudio({ filePath, mimeType, language = 'en' }) {
  // Simulate processing latency
  await new Promise((r) => setTimeout(r, 1200));

  const fullText = SAMPLE_TRANSCRIPT.segments.map((s) => s.text).join(' ');

  return {
    provider: 'mock',
    language: SAMPLE_TRANSCRIPT.language,
    fullText,
    segments: SAMPLE_TRANSCRIPT.segments,
    durationSeconds: Math.round(SAMPLE_TRANSCRIPT.segments.at(-1).endMs / 1000),
  };
}

export default { transcribeAudio };
