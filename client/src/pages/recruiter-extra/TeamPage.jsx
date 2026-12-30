import { useCallback, useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import { Users, UserPlus, Trash2, AlertCircle, Info } from 'lucide-react';
import { recruiterExtraService } from '../../services/recruiterExtraService';
import { getErrorMessage } from '../../utils/axiosInstance';
import Button from '../../components/ui/Button';
import Input from '../../components/ui/Input';
import Select from '../../components/ui/Select';
import Badge from '../../components/ui/Badge';
import EmptyState from '../../components/ui/EmptyState';
import { SkeletonList } from '../../components/ui/Skeleton';
import { formatDate } from '../../utils/formatters';

const ROLES = [
  { value: 'RECRUITER', label: 'Recruiter' },
  { value: 'ADMIN', label: 'Admin' },
  { value: 'MEMBER', label: 'Member' },
  { value: 'VIEWER', label: 'Viewer' },
];

export default function TeamPage() {
  const [invites, setInvites] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState('');
  const [form, setForm] = useState({ email: '', role: 'RECRUITER' });
  const [saving, setSaving] = useState(false);
  const [busyId, setBusyId] = useState(null);

  const load = useCallback(async () => {
    setIsLoading(true); setError('');
    try {
      const d = await recruiterExtraService.getTeamInvites();
      setInvites(d?.invites || d?.teamInvites || (Array.isArray(d) ? d : []));
    } catch (err) { setError(getErrorMessage(err, 'Could not load team invites.')); }
    finally { setIsLoading(false); }
  }, []);
  useEffect(() => { load(); }, [load]);

  const submit = async (e) => {
    e.preventDefault();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email.trim())) { toast.error('Enter a valid email address.'); return; }
    setSaving(true);
    try {
      await recruiterExtraService.createTeamInvite({ email: form.email.trim(), role: form.role });
      toast.success('Invite created.');
      setForm({ email: '', role: 'RECRUITER' });
      load();
    } catch (err) { toast.error(getErrorMessage(err, 'Could not create the invite.')); }
    finally { setSaving(false); }
  };

  const revoke = async (inv) => {
    if (!window.confirm(`Revoke the invite for ${inv.email}?`)) return;
    setBusyId(inv.id);
    try {
      await recruiterExtraService.deleteTeamInvite(inv.id);
      setInvites((p) => p.filter((x) => x.id !== inv.id));
      toast.success('Invite revoked.');
    } catch (err) { toast.error(getErrorMessage(err)); }
    finally { setBusyId(null); }
  };

  return (
    <div className="space-y-6 max-w-3xl">
      <div>
        <h1 className="text-2xl font-display font-bold text-ink-900">Team</h1>
        <p className="text-sm text-ink-500 mt-1">Invite teammates to help manage jobs and candidates.</p>
      </div>

      <div className="flex gap-3 rounded-3xl border border-peach-200 bg-peach-50 p-4 text-sm text-ink-700">
        <Info className="w-5 h-5 shrink-0 text-peach-600" />
        <p>Creating an invite records it here. An invitation email is only sent if email delivery is configured on the server — if your teammate does not receive one, share the sign-up link with them directly.</p>
      </div>

      <form onSubmit={submit} className="surface p-6">
        <h2 className="font-display font-semibold text-lg text-ink-900 mb-4">Invite a teammate</h2>
        <div className="flex flex-wrap items-end gap-3">
          <Input label="Email" type="email" required containerClassName="flex-1 min-w-[220px]"
            value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} placeholder="teammate@company.com" />
          <Select label="Role" containerClassName="w-44" value={form.role}
            onChange={(e) => setForm({ ...form, role: e.target.value })} options={ROLES} placeholder="Recruiter" />
          <Button type="submit" icon={UserPlus} isLoading={saving}>Create invite</Button>
        </div>
      </form>

      {isLoading ? <SkeletonList count={2} />
        : error ? <EmptyState icon={AlertCircle} title="Could not load invites" description={error} action={<Button onClick={load}>Try again</Button>} />
        : invites.length === 0 ? (
          <EmptyState icon={Users} title="No invites yet" description="Invites you create will be listed here until they are accepted or revoked." />
        ) : (
          <div className="surface divide-y divide-cream-100 overflow-hidden">
            {invites.map((inv) => (
              <div key={inv.id} className="flex flex-wrap items-center gap-3 px-5 py-4">
                <div className="min-w-0 flex-1">
                  <p className="font-medium text-ink-900 truncate">{inv.email}</p>
                  <p className="text-xs text-ink-400 mt-0.5">
                    {inv.createdAt ? `Invited ${formatDate(inv.createdAt)}` : ''}
                    {inv.expiresAt ? ` · expires ${formatDate(inv.expiresAt)}` : ''}
                  </p>
                </div>
                <Badge variant="brand">{ROLES.find((r) => r.value === inv.role)?.label || inv.role || 'Recruiter'}</Badge>
                {inv.status && <Badge variant={inv.status === 'ACCEPTED' ? 'emerald' : 'amber'}>{inv.status}</Badge>}
                <Button size="sm" variant="ghost" icon={Trash2} isLoading={busyId === inv.id}
                  className="text-rose-600 hover:bg-rose-50" onClick={() => revoke(inv)}>Revoke</Button>
              </div>
            ))}
          </div>
        )}
    </div>
  );
}
