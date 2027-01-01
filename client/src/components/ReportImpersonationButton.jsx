import { useState } from 'react';
import toast from 'react-hot-toast';
import { Flag } from 'lucide-react';
import { candidateExtraService } from '../services/candidateExtraService';
import { getErrorMessage } from '../utils/axiosInstance';
import { useAuth } from '../context/AuthContext';

export default function ReportImpersonationButton({ entityType, entityId, label }) {
  const { isAuthenticated } = useAuth();
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);

  const report = async () => {
    if (!isAuthenticated) { toast.error('Log in to report impersonation.'); return; }
    const details = window.prompt('Why do you think this is impersonation? (e.g. fake company, asking for money)');
    if (!details || details.trim().length < 5) return;
    setBusy(true);
    try {
      await candidateExtraService.createReport({
        type: 'IMPERSONATION',
        title: `Possible impersonation: ${label}`,
        description: details.trim(),
        entityType,
        entityId,
      });
      setDone(true);
      toast.success('Report sent to Rozvia admin. Thank you.');
    } catch (err) {
      toast.error(getErrorMessage(err, 'Could not send report.'));
    } finally { setBusy(false); }
  };

  return (
    <button
      type="button"
      onClick={report}
      disabled={busy || done}
      className="inline-flex min-h-[40px] items-center gap-1.5 rounded-full border border-ink-300 bg-[#fffaf0] px-4 py-2 text-sm font-semibold text-ink-700 transition-colors hover:bg-rose-50 hover:text-rose-700 focus-ring disabled:opacity-50"
    >
      <Flag className="h-4 w-4" />
      {done ? 'Reported' : 'Report impersonation'}
    </button>
  );
}
