import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import api, { errorMessage } from '../services/api';
import { useAuth } from '../context/AuthContext';
import Layout from '../components/Layout';

interface Meeting {
  _id: string;
  title: string;
  status: string;
  meetingAt: string;
  createdAt: string;
}

export default function DashboardPage() {
  const { user, workspaceId } = useAuth();
  const [meetings, setMeetings] = useState<Meeting[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!workspaceId) {
      setLoading(false);
      setError('No workspace found for this account. Try signing out and back in.');
      return;
    }
    api
      .get('/meetings', { params: { workspaceId, limit: 20 } })
      .then((res) => {
        setMeetings(res.data.meetings || []);
      })
      .catch((err) => setError(errorMessage(err, 'Failed to load meetings')))
      .finally(() => setLoading(false));
  }, [workspaceId]);

  const statusColor = (s: string) => {
    const map: Record<string, string> = {
      completed: 'bg-emerald-100 text-emerald-800',
      failed: 'bg-red-100 text-red-800',
      draft: 'bg-slate-100 text-slate-700',
      queued: 'bg-amber-100 text-amber-800',
      transcribing: 'bg-blue-100 text-blue-800',
      summarizing: 'bg-indigo-100 text-indigo-800',
      extracting: 'bg-violet-100 text-violet-800',
      uploaded: 'bg-sky-100 text-sky-800',
    };
    return map[s] || 'bg-slate-100 text-slate-700';
  };

  return (
    <Layout>
      <div className="mb-8 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold text-slate-900">
            Good {new Date().getHours() < 12 ? 'morning' : 'afternoon'}, {user?.name?.split(' ')[0]}
          </h1>
          <p className="text-slate-500 mt-1">Your recent meetings and action items</p>
        </div>
        <Link
          to="/meetings/new"
          className="inline-flex items-center justify-center px-4 py-2.5 rounded-lg bg-teal-600 hover:bg-teal-700 text-white font-medium shadow-sm transition"
        >
          + New meeting
        </Link>
      </div>

      {/* Summary cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
        {[
          { label: 'Meetings', value: meetings.length },
          { label: 'Completed', value: meetings.filter((m) => m.status === 'completed').length },
          { label: 'Processing', value: meetings.filter((m) => !['completed', 'failed', 'draft'].includes(m.status)).length },
          { label: 'Failed', value: meetings.filter((m) => m.status === 'failed').length },
        ].map((c) => (
          <div key={c.label} className="bg-white rounded-xl border border-slate-200 p-4 shadow-sm">
            <p className="text-sm text-slate-500">{c.label}</p>
            <p className="text-2xl font-semibold text-slate-900 mt-1">{c.value}</p>
          </div>
        ))}
      </div>

      <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between">
          <h2 className="font-semibold text-slate-900">Recent meetings</h2>
        </div>

        {loading ? (
          <div className="p-12 text-center text-slate-400">Loading…</div>
        ) : error ? (
          <div className="p-12 text-center text-red-600">{error}</div>
        ) : meetings.length === 0 ? (
          <div className="p-12 text-center">
            <p className="text-slate-500 mb-4">No meetings yet. Create one and upload audio to try the full pipeline.</p>
            <Link to="/meetings/new" className="text-teal-600 font-medium hover:underline">
              Create your first meeting →
            </Link>
          </div>
        ) : (
          <ul className="divide-y divide-slate-100">
            {meetings.map((m) => (
              <li key={m._id}>
                <Link
                  to={`/meetings/${m._id}`}
                  className="flex items-center justify-between px-6 py-4 hover:bg-slate-50 transition"
                >
                  <div>
                    <p className="font-medium text-slate-900">{m.title}</p>
                    <p className="text-sm text-slate-500 mt-0.5">
                      {new Date(m.meetingAt).toLocaleString()}
                    </p>
                  </div>
                  <span className={`text-xs font-medium px-2.5 py-1 rounded-full capitalize ${statusColor(m.status)}`}>
                    {m.status}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </div>

      <div className="mt-6 p-4 rounded-lg bg-amber-50 border border-amber-100 text-sm text-amber-900">
        <strong>Demo mode:</strong> Audio uploads use a mock transcript and AI analysis so you can explore the full
        workflow without API keys. Real providers can be enabled via environment variables.
      </div>
    </Layout>
  );
}
