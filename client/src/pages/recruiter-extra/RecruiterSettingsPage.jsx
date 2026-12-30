import { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import { AlertCircle } from 'lucide-react';
import { recruiterExtraService } from '../../services/recruiterExtraService';
import { getErrorMessage } from '../../utils/axiosInstance';
import { useAuth } from '../../context/AuthContext';
import Button from '../../components/ui/Button';
import Input from '../../components/ui/Input';
import Modal from '../../components/ui/Modal';
import EmptyState from '../../components/ui/EmptyState';
import { SkeletonList } from '../../components/ui/Skeleton';

// Friendly labels for known preference keys; any other boolean key the API
// returns is rendered too, so new server-side prefs show up automatically.
const LABELS = {
  emailNotifications: ['Email notifications', 'Important account and hiring updates by email.'],
  applicationNotifications: ['New application alerts', 'Get notified when a candidate applies to your jobs.'],
  newApplicationEmails: ['New application emails', 'An email for every new application.'],
  messageNotifications: ['Message notifications', 'Get notified when a candidate messages you.'],
  weeklyDigest: ['Weekly digest', 'A weekly summary of views, applications and pipeline activity.'],
  profileVisible: ['Recruiter profile visible', 'Show your recruiter profile to candidates.'],
};
const prettify = (key) => key.replace(/([A-Z])/g, ' $1').replace(/^./, (ch) => ch.toUpperCase());

export default function RecruiterSettingsPage() {
  const navigate = useNavigate();
  const { logout, user } = useAuth();
  const [settings, setSettings] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const [pw, setPw] = useState({ currentPassword: '', newPassword: '', confirm: '' });
  const [pwSaving, setPwSaving] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deleteText, setDeleteText] = useState('');
  const [deletePassword, setDeletePassword] = useState('');
  const [deleting, setDeleting] = useState(false);

  const load = useCallback(async () => {
    setIsLoading(true); setError('');
    try {
      const d = await recruiterExtraService.getSettings();
      const s = d?.settings || d || {};
      const booleans = Object.fromEntries(Object.entries(s).filter(([, v]) => typeof v === 'boolean'));
      setSettings(Object.keys(booleans).length ? booleans : { emailNotifications: true, applicationNotifications: true });
    } catch (err) { setError(getErrorMessage(err, 'Could not load your settings.')); }
    finally { setIsLoading(false); }
  }, []);
  useEffect(() => { load(); }, [load]);

  const saveSettings = async () => {
    setSaving(true);
    try {
      await recruiterExtraService.updateSettings(settings);
      toast.success('Settings saved.');
    } catch (err) { toast.error(getErrorMessage(err, 'Could not save settings.')); }
    finally { setSaving(false); }
  };

  const changePassword = async (e) => {
    e.preventDefault();
    if (pw.newPassword.length < 8) { toast.error('New password must be at least 8 characters.'); return; }
    if (pw.newPassword !== pw.confirm) { toast.error('New passwords do not match.'); return; }
    setPwSaving(true);
    try {
      await recruiterExtraService.changePassword({ currentPassword: pw.currentPassword, newPassword: pw.newPassword });
      toast.success('Password changed.');
      setPw({ currentPassword: '', newPassword: '', confirm: '' });
    } catch (err) { toast.error(getErrorMessage(err, 'Could not change password.')); }
    finally { setPwSaving(false); }
  };

  const deleteAccount = async () => {
    setDeleting(true);
    try {
      await recruiterExtraService.deleteAccount(deletePassword ? { password: deletePassword } : {});
      toast.success('Your account has been deleted.');
      await logout();
      navigate('/');
    } catch (err) { toast.error(getErrorMessage(err, 'Could not delete your account.')); setDeleting(false); }
  };

  if (isLoading) return <SkeletonList count={3} />;
  if (error) return <EmptyState icon={AlertCircle} title="Could not load settings" description={error} action={<Button onClick={load}>Try again</Button>} />;

  return (
    <div className="space-y-6 max-w-3xl">
      <div>
        <h1 className="text-2xl font-display font-bold text-ink-900">Settings</h1>
        <p className="text-sm text-ink-500 mt-1">Notifications and account security{user?.email ? ` for ${user.email}` : ''}.</p>
      </div>

      <section className="surface p-6 space-y-1">
        <h2 className="font-display font-semibold text-lg text-ink-900 mb-2">Notification preferences</h2>
        {Object.keys(settings).map((key) => {
          const [label, hint] = LABELS[key] || [prettify(key), ''];
          return (
            <label key={key} className="flex items-start justify-between gap-4 py-3 border-b border-cream-100 last:border-0 cursor-pointer">
              <span>
                <span className="block text-sm font-medium text-ink-800">{label}</span>
                {hint && <span className="block text-sm text-ink-500 mt-0.5">{hint}</span>}
              </span>
              <input type="checkbox" checked={Boolean(settings[key])} className="mt-1 h-5 w-5 shrink-0 accent-forest-600"
                onChange={(e) => setSettings((s) => ({ ...s, [key]: e.target.checked }))} />
            </label>
          );
        })}
        <div className="pt-4"><Button isLoading={saving} onClick={saveSettings}>Save settings</Button></div>
      </section>

      <section className="surface p-6">
        <h2 className="font-display font-semibold text-lg text-ink-900 mb-4">Change password</h2>
        <form onSubmit={changePassword} className="space-y-4 max-w-md">
          <Input label="Current password" type="password" required autoComplete="current-password"
            value={pw.currentPassword} onChange={(e) => setPw({ ...pw, currentPassword: e.target.value })} />
          <Input label="New password" type="password" required autoComplete="new-password" hint="At least 8 characters."
            value={pw.newPassword} onChange={(e) => setPw({ ...pw, newPassword: e.target.value })} />
          <Input label="Confirm new password" type="password" required autoComplete="new-password"
            value={pw.confirm} onChange={(e) => setPw({ ...pw, confirm: e.target.value })} />
          <Button type="submit" isLoading={pwSaving}>Change password</Button>
        </form>
      </section>

      <section className="surface p-6 border-rose-200">
        <h2 className="font-display font-semibold text-lg text-rose-700 mb-2">Delete account</h2>
        <p className="text-sm text-ink-500 mb-4">Permanently deletes your recruiter account. Companies and jobs you own may be removed too. This cannot be undone.</p>
        <Button variant="danger" onClick={() => setDeleteOpen(true)}>Delete my account</Button>
      </section>

      <Modal isOpen={deleteOpen} onClose={() => setDeleteOpen(false)} title="Delete your account?">
        <div className="space-y-4">
          <p className="text-sm text-ink-600">This permanently removes your account and data. Type <strong>DELETE</strong> to confirm.</p>
          <Input label="Type DELETE to confirm" value={deleteText} onChange={(e) => setDeleteText(e.target.value)} placeholder="DELETE" />
          <Input label="Password (if asked by the server)" type="password" autoComplete="current-password"
            value={deletePassword} onChange={(e) => setDeletePassword(e.target.value)} />
          <div className="flex justify-end gap-2">
            <Button variant="secondary" onClick={() => setDeleteOpen(false)}>Cancel</Button>
            <Button variant="danger" disabled={deleteText !== 'DELETE'} isLoading={deleting} onClick={deleteAccount}>
              Permanently delete
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
