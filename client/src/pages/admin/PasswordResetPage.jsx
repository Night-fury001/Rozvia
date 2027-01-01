import { useState } from 'react';
import toast from 'react-hot-toast';
import { KeyRound, Search, Copy } from 'lucide-react';
import { adminUserService } from '../../services/adminUserService';
import { getErrorMessage } from '../../utils/axiosInstance';
import Badge from '../../components/ui/Badge';
import Button from '../../components/ui/Button';

export default function PasswordResetPage() {
  const [search, setSearch] = useState('');
  const [users, setUsers] = useState([]);
  const [busyId, setBusyId] = useState(null);
  const [result, setResult] = useState(null);

  const doSearch = async () => {
    try { const d = await adminUserService.supportSearch(search); setUsers(d.users); }
    catch (e) { toast.error(getErrorMessage(e, 'Search failed.')); }
  };
  const reset = async (user, mode) => {
    if (!window.confirm(`Reset password for ${user.email}? Their old sessions will be logged out.`)) return;
    setBusyId(user.id);
    try {
      const r = await adminUserService.supportReset(user.id, mode);
      setResult({ email: user.email, ...r });
      toast.success('Password reset done.');
    } catch (e) { toast.error(getErrorMessage(e, 'Reset failed.')); }
    finally { setBusyId(null); }
  };
  const secret = result?.temporaryPassword || result?.resetLink;

  return (
    <div className="space-y-6 max-w-3xl">
      <div>
        <h1 className="text-2xl font-display font-bold text-ink-900 flex items-center gap-2"><KeyRound className="w-6 h-6" /> Password Reset</h1>
        <p className="text-sm text-ink-500 mt-1">Search a job seeker or employer and reset their password. Admin passwords cannot be reset here.</p>
      </div>
      <div className="flex gap-2">
        <div className="relative flex-1">
          <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-ink-400" />
          <input value={search} onChange={(e) => setSearch(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && doSearch()}
            placeholder="Search by email or name…" className="w-full rounded-2xl border border-ink-200 bg-[#fffaf0] py-2.5 pl-10 pr-4 text-sm focus-ring" />
        </div>
        <Button onClick={doSearch}>Search</Button>
      </div>
      {result && (
        <div className="surface p-5 space-y-2 border border-amber-300">
          <p className="font-semibold text-ink-900">{result.mode === 'link' ? 'One-time reset link' : 'Temporary password'} for {result.email}</p>
          <p className="text-xs text-amber-700">Shown only once. Share securely. {result.mode === 'temporary' ? 'User must change it at next login.' : 'Link expires in 60 minutes.'}</p>
          <div className="flex items-center gap-2">
            <code className="flex-1 break-all rounded-xl bg-ink-100 px-3 py-2 text-sm">{secret}</code>
            <button className="rounded-full p-2 hover:bg-ink-100" aria-label="Copy"
              onClick={() => { navigator.clipboard.writeText(secret); toast.success('Copied.'); }}><Copy className="w-4 h-4" /></button>
          </div>
        </div>
      )}
      <div className="space-y-2">
        {users.map((u) => (
          <div key={u.id} className="surface p-4 flex flex-wrap items-center gap-3">
            <div className="flex-1 min-w-0">
              <p className="font-medium text-ink-900 truncate">{u.jobSeekerProfile?.fullName || u.recruiterProfile?.fullName || u.email}</p>
              <p className="text-xs text-ink-400 truncate">{u.email}</p>
            </div>
            <Badge>{u.role === 'CLIENT' ? 'Job seeker' : 'Employer'}</Badge>
            <Button size="sm" isLoading={busyId === u.id} onClick={() => reset(u, 'temporary')}>Temporary password</Button>
            <Button size="sm" variant="secondary" isLoading={busyId === u.id} onClick={() => reset(u, 'link')}>Reset link</Button>
          </div>
        ))}
      </div>
    </div>
  );
}
