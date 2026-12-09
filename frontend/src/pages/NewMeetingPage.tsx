import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import api, { errorMessage } from '../services/api';
import { useAuth } from '../context/AuthContext';
import Layout from '../components/Layout';

export default function NewMeetingPage() {
  const { workspaceId } = useAuth();
  const navigate = useNavigate();
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [meetingAt, setMeetingAt] = useState('');
  const [file, setFile] = useState<File | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [progress, setProgress] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!workspaceId) return;
    setError('');
    setLoading(true);
    setProgress('Creating meeting…');
    try {
      const { data } = await api.post('/meetings', {
        title,
        description,
        meetingAt: meetingAt || undefined,
        workspaceId,
      });
      const meetingId = data.meeting._id;
      let uploadError = '';

      if (file) {
        setProgress('Uploading audio…');
        try {
          const form = new FormData();
          form.append('audio', file);
          await api.post(`/meetings/${meetingId}/audio`, form);
          setProgress('Processing started…');
        } catch (upErr) {
          uploadError = errorMessage(upErr, 'Audio upload failed');
        }
      }

      navigate(`/meetings/${meetingId}`, { state: uploadError ? { uploadError } : undefined });
    } catch (err) {
      setError(errorMessage(err, 'Failed to create meeting'));
    } finally {
      setLoading(false);
      setProgress('');
    }
  };

  return (
    <Layout>
      <div className="max-w-xl">
        <h1 className="text-2xl font-semibold text-slate-900 mb-1">New meeting</h1>
        <p className="text-slate-500 mb-6">Create a meeting and optionally upload audio for transcription.</p>

        {error && (
          <div className="mb-4 p-3 rounded-lg bg-red-50 text-red-700 text-sm border border-red-100">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="bg-white rounded-xl border border-slate-200 p-6 shadow-sm space-y-5">
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">Title *</label>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              required
              className="w-full px-3 py-2.5 rounded-lg border border-slate-300 focus:ring-2 focus:ring-teal-500 focus:border-teal-500 outline-none"
              placeholder="Product planning sync"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">Description</label>
            <textarea
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              rows={3}
              className="w-full px-3 py-2.5 rounded-lg border border-slate-300 focus:ring-2 focus:ring-teal-500 focus:border-teal-500 outline-none"
              placeholder="Optional notes…"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">Meeting date/time</label>
            <input
              type="datetime-local"
              value={meetingAt}
              onChange={(e) => setMeetingAt(e.target.value)}
              className="w-full px-3 py-2.5 rounded-lg border border-slate-300 focus:ring-2 focus:ring-teal-500 focus:border-teal-500 outline-none"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">Audio file (optional)</label>
            <input
              type="file"
              accept="audio/*,.mp3,.wav,.m4a,.ogg,.webm"
              onChange={(e) => setFile(e.target.files?.[0] || null)}
              className="w-full text-sm text-slate-600 file:mr-4 file:py-2 file:px-4 file:rounded-lg file:border-0 file:bg-teal-50 file:text-teal-700 file:font-medium hover:file:bg-teal-100"
            />
            <p className="text-xs text-slate-400 mt-1">
              MP3, WAV, M4A, OGG, WebM · max 50 MB. In demo mode any file triggers a sample transcript.
            </p>
          </div>

          <div className="flex gap-3 pt-2">
            <button
              type="submit"
              disabled={loading || !title}
              className="px-5 py-2.5 rounded-lg bg-teal-600 hover:bg-teal-700 text-white font-medium disabled:opacity-60 transition"
            >
              {loading ? progress || 'Working…' : 'Create meeting'}
            </button>
            <button
              type="button"
              onClick={() => navigate('/')}
              className="px-5 py-2.5 rounded-lg border border-slate-300 text-slate-700 hover:bg-slate-50 transition"
            >
              Cancel
            </button>
          </div>
        </form>
      </div>
    </Layout>
  );
}
