import { useCallback, useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import { Trophy, ShieldCheck } from 'lucide-react';
import api, { unwrap, getErrorMessage } from '../../utils/axiosInstance';
import Button from '../../components/ui/Button';
import EmptyState from '../../components/ui/EmptyState';

export default function AchievementsPage() {
  const [items, setItems] = useState([]);
  const [status, setStatus] = useState('PENDING');
  const [pending, setPending] = useState(0);
  const [note, setNote] = useState('');
  const load = useCallback(async () => {
    try {
      const d = await unwrap(api.get('/admin/achievements', { params: status ? { status } : {} }));
      setItems(d.achievements); setPending(d.pendingCount);
    } catch (e) { toast.error(getErrorMessage(e)); }
  }, [status]);
  useEffect(() => { load(); }, [load]);

  const review = async (a, decision) => {
    if (decision === 'reject' && !note.trim()) return toast.error('Write a rejection reason first.');
    try {
      await unwrap(api.patch(`/admin/achievements/${a.id}/${decision}`, { note }));
      toast.success(decision === 'approve' ? 'Achievement verified.' : 'Achievement rejected.');
      setNote(''); load();
    } catch (e) { toast.error(getErrorMessage(e)); }
  };
  const downloadProof = async (a) => {
    try {
      const res = await api.get(`/client/achievements/${a.id}/proof`, { responseType: 'blob' });
      const url = URL.createObjectURL(res.data);
      const link = document.createElement('a'); link.href = url; link.download = a.proofFileName || 'proof'; link.click();
      URL.revokeObjectURL(url);
    } catch (e) { toast.error(getErrorMessage(e)); }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-display font-bold text-ink-900">Achievement Verification {pending > 0 && <span className="ml-1 rounded-full bg-amber-500 text-white text-xs font-bold px-2.5 py-1 align-middle">{pending} pending</span>}</h1>
        <p className="text-sm text-ink-500 mt-1">Check the proof (certificate file, URL, credential ID), then approve or reject with a note.</p>
      </div>
      <div className="flex gap-2">
        {[['PENDING', 'Pending'], ['VERIFIED', 'Verified'], ['REJECTED', 'Rejected'], ['', 'All']].map(([v, l]) => (
          <button key={v || 'all'} onClick={() => setStatus(v)} className={`rounded-full px-4 py-2 text-sm font-semibold ${status === v ? 'bg-brand-600 text-white' : 'bg-ink-100 text-ink-600'}`}>{l}</button>
        ))}
      </div>
      <input value={note} onChange={(e) => setNote(e.target.value)} placeholder="Note / rejection reason" className="w-full rounded-full border border-cream-300 px-4 py-2.5 text-sm" />
      {items.length === 0 ? <EmptyState icon={Trophy} title="Nothing here" description="No achievements in this list." /> : (
        <div className="space-y-3">
          {items.map((a) => (
            <div key={a.id} className="surface p-5">
              <p className="font-semibold text-ink-900">{a.title} <span className="text-xs font-normal text-ink-500">· {a.status}</span></p>
              <p className="text-sm text-ink-500">{a.organization}{a.date ? ` · ${new Date(a.date).toLocaleDateString()}` : ''} · {a.profile?.fullName} ({a.profile?.user?.email})</p>
              {a.description && <p className="text-sm text-ink-600 mt-1">{a.description}</p>}
              {a.autoNote && <p className="text-xs text-ink-500 mt-1">🤖 {a.autoNote}</p>}
              {a.extractedText && <details className="mt-1"><summary className="text-xs text-brand-700 cursor-pointer">Extracted proof text</summary><pre className="whitespace-pre-wrap text-xs text-ink-500 mt-1 max-h-40 overflow-auto">{a.extractedText}</pre></details>}
              <div className="flex flex-wrap gap-3 mt-2 text-sm">
                {a.proofUrl && <a className="text-brand-700 underline" href={a.proofUrl} target="_blank" rel="noreferrer">Proof URL</a>}
                {a.credentialId && <span>Credential ID: {a.credentialId}</span>}
                {a.proofFileName && <button className="text-brand-700 underline" onClick={() => downloadProof(a)}>Download proof: {a.proofFileName}</button>}
                {!a.proofUrl && !a.credentialId && !a.proofFileName && <span className="text-amber-700">No proof attached — Unverified</span>}
              </div>
              {a.status === 'PENDING' && (
                <div className="flex gap-2 mt-3">
                  <Button size="sm" icon={ShieldCheck} onClick={() => review(a, 'approve')}>Verify</Button>
                  <Button size="sm" variant="danger" onClick={() => review(a, 'reject')}>Reject</Button>
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
