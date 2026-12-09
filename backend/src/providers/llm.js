/**
 * LLM provider for summary + structured action extraction.
 * Mock returns deterministic structured output matching the sample transcript.
 * Never invents owners/dates that are not clearly present.
 */

const MOCK_ANALYSIS = {
  overview:
    'Product planning meeting focused on the upcoming launch. The team reviewed the launch checklist, assigned QA ownership, noted a vendor-approval risk, and agreed to proceed with the revised plan pending sign-off.',
  keyPoints: [
    'QA review should be completed by Thursday to leave buffer before release.',
    'Priya will own and share the final QA checklist by end of day Thursday.',
    'Vendor approval for the new payment flow is a tracked risk.',
    'Revised launch plan is approved assuming vendor sign-off by Friday.',
  ],
  decisions: [
    {
      decision: 'Proceed with the revised launch plan assuming vendor sign-off by Friday.',
      evidence: 'Speaker 1: "Let\'s decide to proceed with the revised launch plan assuming vendor sign-off by Friday."',
    },
  ],
  risks: [
    'Dependency on vendor approval for the new payment flow.',
  ],
  openQuestions: [
    'Who owns the final QA sign-off after the checklist is done? (Answered in-meeting: meeting owner will sign off.)',
  ],
  actionItems: [
    {
      title: 'Complete and share final QA checklist',
      description: 'Own the final QA checklist and share it with the team by end of day Thursday.',
      owner_name: 'Priya',
      due_date: null, // relative "Thursday" — left null / needs_review so human confirms absolute date
      priority: 'high',
      evidence: 'Speaker 1 asked Priya to own the final QA checklist by end of day Thursday.',
      confidence: 0.88,
      needs_review: true,
    },
    {
      title: 'Track vendor approval for payment flow',
      description: 'Monitor and escalate vendor approval dependency for the new payment flow.',
      owner_name: null,
      due_date: null,
      priority: 'medium',
      evidence: 'Speaker 2: "One risk is the dependency on vendor approval..."',
      confidence: 0.75,
      needs_review: true,
    },
    {
      title: 'Final QA sign-off',
      description: 'Provide final QA sign-off after checklist completion.',
      owner_name: null, // "I" from Speaker 1 — not mapped to a named user without context
      due_date: null,
      priority: 'high',
      evidence: 'Speaker 1: "I\'ll own the final sign-off."',
      confidence: 0.7,
      needs_review: true,
    },
  ],
};

/**
 * Analyze transcript text and return structured summary + action items.
 */
export async function analyzeTranscript({ fullText, segments = [], meetingAt = null }) {
  // Simulate LLM latency
  await new Promise((r) => setTimeout(r, 900));

  // In a real implementation: call OpenAI / Anthropic / etc. with strict JSON schema
  // and validate the response. Never trust the model blindly.
  return {
    provider: 'mock',
    ...MOCK_ANALYSIS,
  };
}

export default { analyzeTranscript };
