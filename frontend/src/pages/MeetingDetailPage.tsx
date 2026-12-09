import { useEffect, useState, useCallback } from 'react';
import { useParams, Link, useLocation } from 'react-router-dom';
import api, { errorMessage } from '../services/api';
import Layout from '../components/Layout';

interface Segment {
  _id?: string;
  speakerLabel: string;
  startMs: number;
  endMs: number;
  text: string;
  confidence: number;
}

interface ActionItem {
  _id: string;
  title: string;
  description: string;
  assigneeName?: string;
  status: string;
  priority: string;
  dueAt?: string;
  evidence?: string;
  confidence: number;
  needsReview: boolean;
}

interface Meeting {
  _id: string;
  title: string;
  description: string;
  status: string;
  meetingAt: string;
  processingError?: string;
  transcripts: Array<{
    fullText: string;
    status: string;
    segments: Segment[];
    provider: string;
  }>;
  summaries: Array<{
    overview: string;
    keyPoints: string[];
    decisions: Array<{ decision: string; evidence: string }>;
    risks: string[];
    openQuestions: string[];
    provider: string;
  }>;
  actionItems: ActionItem[];
}

function formatTime(ms: number) {
  const s = Math.floor(ms / 1000);
  const m = Math.floor(s / 60);
  const sec = s % 60;
  return `${m.toString().padStart(2, '0')}:${sec.toString().padStart(2, '0')}`;
}

export default function MeetingDetailPage() {
  const { id } = useParams();
  const location = useLocation();
  const uploadError = (location.state as { uploadError?: string } | null)?.uploadError;
  const [meeting, setMeeting] = useState<Meeting | null>(null);
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState<'overview' | 'transcript' | 'actions'>('overview');
  const [uploading, setUploading] = useState(false);

  const load = useCallback(() => {
    if (!id) return;
    api
      .get(`/meetings/${id}`)
      .then((res) => setMeeting(res.data.meeting))
      .catch(console.error)
      .finally(() => setLoading(false));
  }, [id]);

  useEffect(() => {
    load();
  }, [load]);

  // Poll while the backend is still processing
  const status = meeting?.status;
  useEffect(() => {
    if (!status || ['completed', 'failed', 'draft'].includes(status)) return;
    const interval = setInterval(load, 2000);
    return () => clearInterval(interval);
  }, [status, load]);

  const handleUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !id) return;
    setUploading(true);
    try {
      const form = new FormData();
      form.append('audio', file);
      await api.post(`/meetings/${id}/audio`, form);
      load();
    } catch (err) {
      alert(errorMessage(err, 'Upload failed'));
    } finally {
      setUploading(false);
    }
  };

  const updateAction = async (itemId: string, patch: Partial<ActionItem>) => {
    if (!id) return;
    try {
      await api.patch(`/meetings/${id}/action-items/${itemId}`, patch);
      load();
    } catch (err) {
      console.error(err);
    }
  };

  if (loading) {
    return (
      <Layout>
        <div className="animate-pulse text-slate-400">Loading meeting…</div>
      </Layout>
    );
  }

  if (!meeting) {
    return (
      <Layout>
        <p>Meeting not found.</p>
        <Link to="/" className="text-teal-600">← Back</Link>
      </Layout>
    );
  }

  const transcript = meeting.transcripts?.[meeting.transcripts.length - 1];
  const summary = meeting.summaries?.[meeting.summaries.length - 1];
  const isProcessing = !['completed', 'failed', 'draft'].includes(meeting.status);

  return (
    <Layout>
      <div className="mb-6">
        <Link to="/" className="text-sm text-teal-600 hover:underline">
          ← Dashboard
        </Link>
        <div className="mt-2 flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3">
          <div>
            <h1 className="text-2xl font-semibold text-slate-900">{meeting.title}</h1>
            <p className="text-slate-500 text-sm mt-1">
              {new Date(meeting.meetingAt).toLocaleString()} · Status:{' '}
              <span className="font-medium capitalize">{meeting.status}</span>
            </p>
          </div>
          {meeting.status === 'draft' || meeting.status === 'failed' ? (
            <label className="inline-flex items-center px-4 py-2 rounded-lg bg-teal-600 text-white text-sm font-medium cursor-pointer hover:bg-teal-700">
              {uploading ? 'Uploading…' : 'Upload audio'}
              <input type="file" accept="audio/*" className="hidden" onChange={handleUpload} disabled={uploading} />
            </label>
          ) : null}
        </div>
      </div>

      {uploadError && meeting.status === 'draft' && (
        <div className="mb-6 p-4 rounded-lg bg-red-50 border border-red-100 text-red-800 text-sm">
          The meeting was created, but the audio upload failed: {uploadError}. You can try again with “Upload audio”.
        </div>
      )}

      {isProcessing && (
        <div className="mb-6 p-4 rounded-lg bg-blue-50 border border-blue-100 text-blue-900 text-sm">
          Processing… current step: <strong className="capitalize">{meeting.status}</strong>. This page refreshes
          automatically. (Demo uses mock speech + LLM.)
        </div>
      )}

      {meeting.status === 'failed' && (
        <div className="mb-6 p-4 rounded-lg bg-red-50 border border-red-100 text-red-800 text-sm">
          Processing failed: {meeting.processingError || 'Unknown error'}. You can re-upload audio.
        </div>
      )}

      {/* Tabs */}
      <div className="flex gap-1 border-b border-slate-200 mb-6">
        {(['overview', 'transcript', 'actions'] as const).map((t) => (
          <button
            key={t}
            onClick={() => setTab(t)}
            className={`px-4 py-2.5 text-sm font-medium capitalize border-b-2 -mb-px transition ${
              tab === t
                ? 'border-teal-600 text-teal-700'
                : 'border-transparent text-slate-500 hover:text-slate-800'
            }`}
          >
            {t === 'actions' ? `Action items (${meeting.actionItems?.length || 0})` : t}
          </button>
        ))}
      </div>

      {tab === 'overview' && (
        <div className="space-y-6">
          {summary ? (
            <>
              <section className="bg-white rounded-xl border border-slate-200 p-6 shadow-sm">
                <div className="flex items-center gap-2 mb-3">
                  <h2 className="font-semibold text-slate-900">Summary</h2>
                  <span className="text-xs px-2 py-0.5 rounded bg-slate-100 text-slate-600">
                    AI · {summary.provider}
                  </span>
                </div>
                <p className="text-slate-700 leading-relaxed">{summary.overview}</p>
              </section>

              <div className="grid md:grid-cols-2 gap-4">
                <section className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm">
                  <h3 className="font-medium text-slate-900 mb-2">Key points</h3>
                  <ul className="space-y-2 text-sm text-slate-700">
                    {summary.keyPoints?.map((p, i) => (
                      <li key={i} className="flex gap-2">
                        <span className="text-teal-500">•</span>
                        {p}
                      </li>
                    ))}
                  </ul>
                </section>
                <section className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm">
                  <h3 className="font-medium text-slate-900 mb-2">Decisions</h3>
                  <ul className="space-y-3 text-sm">
                    {summary.decisions?.map((d, i) => (
                      <li key={i}>
                        <p className="text-slate-800 font-medium">{d.decision}</p>
                        <p className="text-slate-400 text-xs mt-0.5">{d.evidence}</p>
                      </li>
                    ))}
                  </ul>
                </section>
                <section className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm">
                  <h3 className="font-medium text-slate-900 mb-2">Risks</h3>
                  <ul className="space-y-1 text-sm text-slate-700">
                    {summary.risks?.map((r, i) => (
                      <li key={i}>⚠ {r}</li>
                    ))}
                  </ul>
                </section>
                <section className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm">
                  <h3 className="font-medium text-slate-900 mb-2">Open questions</h3>
                  <ul className="space-y-1 text-sm text-slate-700">
                    {summary.openQuestions?.map((q, i) => (
                      <li key={i}>? {q}</li>
                    ))}
                  </ul>
                </section>
              </div>
            </>
          ) : (
            <div className="bg-white rounded-xl border border-slate-200 p-12 text-center text-slate-500">
              {meeting.status === 'draft'
                ? 'Upload audio to generate a summary.'
                : isProcessing
                  ? 'Summary will appear when processing finishes.'
                  : 'No summary available.'}
            </div>
          )}
        </div>
      )}

      {tab === 'transcript' && (
        <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
          {transcript?.segments?.length ? (
            <ul className="divide-y divide-slate-100">
              {transcript.segments.map((seg, i) => (
                <li key={i} className="px-5 py-4 hover:bg-slate-50">
                  <div className="flex items-baseline gap-3 mb-1">
                    <span className="text-xs font-mono text-slate-400">{formatTime(seg.startMs)}</span>
                    <span className="text-xs font-semibold text-teal-700">{seg.speakerLabel}</span>
                  </div>
                  <p className="text-slate-800 leading-relaxed">{seg.text}</p>
                </li>
              ))}
            </ul>
          ) : (
            <div className="p-12 text-center text-slate-500">
              {isProcessing ? 'Transcript is being generated…' : 'No transcript yet. Upload audio to start.'}
            </div>
          )}
        </div>
      )}

      {tab === 'actions' && (
        <div className="space-y-3">
          {meeting.actionItems?.length ? (
            meeting.actionItems.map((item) => (
              <div
                key={item._id}
                className={`bg-white rounded-xl border p-5 shadow-sm ${
                  item.needsReview ? 'border-amber-300' : 'border-slate-200'
                }`}
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <h3 className="font-medium text-slate-900">{item.title}</h3>
                      {item.needsReview && (
                        <span className="text-xs px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 font-medium">
                          Needs review
                        </span>
                      )}
                      <span className="text-xs px-2 py-0.5 rounded-full bg-slate-100 text-slate-600 capitalize">
                        {item.priority}
                      </span>
                    </div>
                    {item.description && (
                      <p className="text-sm text-slate-600 mt-1">{item.description}</p>
                    )}
                    <p className="text-xs text-slate-400 mt-2">
                      Owner: {item.assigneeName || 'Unassigned'} · Confidence:{' '}
                      {Math.round((item.confidence || 0) * 100)}%
                    </p>
                    {item.evidence && (
                      <p className="text-xs text-slate-400 mt-1 italic">Evidence: {item.evidence}</p>
                    )}
                  </div>
                  <div className="flex items-center gap-2">
                    <select
                      value={item.status}
                      onChange={(e) => updateAction(item._id, { status: e.target.value })}
                      className="text-sm border border-slate-300 rounded-lg px-2 py-1.5"
                    >
                      <option value="open">Open</option>
                      <option value="in_progress">In progress</option>
                      <option value="completed">Completed</option>
                      <option value="cancelled">Cancelled</option>
                    </select>
                    {item.needsReview && (
                      <button
                        onClick={() => updateAction(item._id, { needsReview: false })}
                        className="text-xs px-2.5 py-1.5 rounded-lg bg-teal-50 text-teal-700 hover:bg-teal-100 font-medium"
                      >
                        Confirm
                      </button>
                    )}
                  </div>
                </div>
              </div>
            ))
          ) : (
            <div className="bg-white rounded-xl border border-slate-200 p-12 text-center text-slate-500">
              No action items extracted yet.
            </div>
          )}
        </div>
      )}
    </Layout>
  );
}
