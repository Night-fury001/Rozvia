import { useState } from 'react';
import toast from 'react-hot-toast';
import { Plus, Trophy, ShieldCheck, Pencil, Trash2 } from 'lucide-react';
import Card from '../../../components/ui/Card';
import Button from '../../../components/ui/Button';
import Modal from '../../../components/ui/Modal';
import Input from '../../../components/ui/Input';
import EmptyState from '../../../components/ui/EmptyState';
import { profileService } from '../../../services/profileService';
import { getErrorMessage } from '../../../utils/axiosInstance';

const STATUS = {
  VERIFIED: ['✓ Verified', 'bg-brand-600 text-white'],
  PENDING: ['Pending verification', 'bg-amber-100 text-amber-800'],
  REJECTED: ['Rejected', 'bg-rose-100 text-rose-700'],
};

export default function AchievementsTab({ profile, onRefresh }) {
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [busy, setBusy] = useState(false);
  const [form, setForm] = useState({ title: '', organization: '', date: '', description: '', proofUrl: '', credentialId: '' });
  const [proof, setProof] = useState(null);
  const achievements = profile.achievements || [];

  const start = (a) => {
    setEditing(a || null);
    setForm(a ? { title: a.title, organization: a.organization, date: a.date?.slice(0, 10) || '', description: a.description || '', proofUrl: a.proofUrl || '', credentialId: a.credentialId || '' }
      : { title: '', organization: '', date: '', description: '', proofUrl: '', credentialId: '' });
    setProof(null); setOpen(true);
  };

  const onFile = (e) => {
    const f = e.target.files?.[0]; if (!f) return;
    if (f.size > 2 * 1024 * 1024) return toast.error('Proof file max 2 MB.');
    const reader = new FileReader();
    reader.onload = () => setProof({ proofFileName: f.name, proofMime: f.type, proofData: String(reader.result).split(',')[1] });
    reader.readAsDataURL(f);
  };

  const save = async () => {
    if (!form.title.trim() || !form.organization.trim()) return toast.error('Title and event/organization are required.');
    setBusy(true);
    try {
      const payload = { ...form, ...(proof || {}) };
      if (editing) await profileService.updateAchievement(editing.id, payload);
      else await profileService.createAchievement(payload);
      toast.success('Saved. Status: Pending verification (edit resets to pending).');
      setOpen(false); onRefresh();
    } catch (e) { toast.error(getErrorMessage(e)); } finally { setBusy(false); }
  };

  return (
    <Card animate={false}>
      <div className="flex items-center justify-between mb-4">
        <h2 className="font-semibold text-ink-900">Achievements</h2>
        <Button size="sm" icon={Plus} onClick={() => start(null)}>Add achievement</Button>
      </div>
      <p className="text-xs text-ink-500 mb-3">Add proof (certificate file, proof URL, or credential ID) — an Achievement Verifier checks it. Only then you get the Verified badge. Without proof it stays Unverified.</p>
      {achievements.length === 0 ? (
        <EmptyState icon={Trophy} title="No achievements yet" description="Hackathons, awards, competitions — add them with proof to get verified." />
      ) : (
        <div className="space-y-3">
          {achievements.map((a) => {
            const hasProof = a.proofUrl || a.credentialId || a.proofFileName;
            const [label, cls] = a.status === 'PENDING' && !hasProof ? ['Unverified', 'bg-ink-100 text-ink-500'] : STATUS[a.status] || STATUS.PENDING;
            return (
              <div key={a.id} className="rounded-2xl border border-cream-300 p-4 flex items-start justify-between gap-3">
                <div>
                  <p className="font-semibold text-ink-900 flex items-center gap-2">{a.title}
                    <span className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${cls}`}>{a.status === 'VERIFIED' && <ShieldCheck className="inline w-3 h-3 mr-0.5" />}{label}</span>
                  </p>
                  <p className="text-sm text-ink-500">{a.organization}{a.date ? ` · ${new Date(a.date).toLocaleDateString()}` : ''}</p>
                  {a.description && <p className="text-sm text-ink-600 mt-1">{a.description}</p>}
                  {a.autoNote && <p className="text-xs text-ink-400 mt-1">{a.autoNote}</p>}
                  {a.reviewNote && a.status === 'REJECTED' && <p className="text-xs text-rose-600 mt-1">Reason: {a.reviewNote} — edit to resubmit.</p>}
                </div>
                <div className="flex gap-1">
                  <button onClick={() => start(a)} className="p-1.5 rounded-full hover:bg-cream-200"><Pencil className="w-4 h-4" /></button>
                  <button onClick={async () => { await profileService.deleteAchievement(a.id); onRefresh(); }} className="p-1.5 rounded-full hover:bg-cream-200"><Trash2 className="w-4 h-4" /></button>
                </div>
              </div>
            );
          })}
        </div>
      )}
      <Modal isOpen={open} onClose={() => setOpen(false)} title={editing ? 'Edit achievement' : 'Add achievement'}>
        <div className="space-y-3">
          <Input label="Title (e.g. Winner, Smart India Hackathon)" value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} />
          <Input label="Event / Organization" value={form.organization} onChange={(e) => setForm({ ...form, organization: e.target.value })} />
          <Input label="Date" type="date" value={form.date} onChange={(e) => setForm({ ...form, date: e.target.value })} />
          <Input label="Description" value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} />
          <Input label="Proof URL (certificate link)" value={form.proofUrl} onChange={(e) => setForm({ ...form, proofUrl: e.target.value })} />
          <Input label="Credential ID" value={form.credentialId} onChange={(e) => setForm({ ...form, credentialId: e.target.value })} />
          <label className="block text-sm text-ink-600">Certificate / proof file (PDF/image, max 2 MB, private)
            <input type="file" accept=".pdf,image/*" onChange={onFile} className="mt-1 block w-full text-sm" />
          </label>
          {proof && <p className="text-xs text-brand-700">Attached: {proof.proofFileName}</p>}
          <Button className="w-full" isLoading={busy} onClick={save}>Save achievement</Button>
        </div>
      </Modal>
    </Card>
  );
}
