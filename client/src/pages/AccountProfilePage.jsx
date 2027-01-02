import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import toast from 'react-hot-toast';
import { Camera, Trash2, Save } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { authService } from '../services/authService';
import { taxonomyService } from '../services/taxonomyService';
import { getErrorMessage } from '../utils/axiosInstance';
import Avatar from '../components/ui/Avatar';
import RoleTags from '../components/RoleTags';

const inputCls = 'w-full rounded-xl border border-ink-200 bg-white px-4 py-2.5 text-sm text-ink-900 focus-ring';
const labelCls = 'mb-1 block text-sm font-medium text-ink-700';

export default function AccountProfilePage() {
  const { user, refreshCurrentUser, setUser } = useAuth();
  const profile = user?.jobSeekerProfile || user?.recruiterProfile || {};
  const [form, setForm] = useState(null);
  const [locations, setLocations] = useState([]);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [preview, setPreview] = useState(null);
  const fileRef = useRef(null);

  useEffect(() => {
    if (user && !form) {
      setForm({
        fullName: profile.fullName || user.fullName || '',
        phone: profile.phone || user.phone || '',
        headline: profile.headline || profile.jobTitle || '',
        bio: profile.bio || '',
        portfolioUrl: profile.portfolioUrl || '',
        linkedinUrl: profile.linkedinUrl || '',
        githubUrl: profile.githubUrl || '',
        locationId: profile.locationId || '',
      });
    }
  }, [user]); // eslint-disable-line
  useEffect(() => { taxonomyService.getLocations().then((d) => setLocations(d.locations || [])).catch(() => {}); }, []);

  if (!user || !form) return <div className="p-8 text-center text-ink-500">Loading…</div>;
  const isCandidate = user.role === 'CLIENT';
  const isRecruiter = user.role === 'RECRUITER';
  const photo = preview || user.avatarUrl || profile.avatarUrl;
  const dashboard = isRecruiter ? '/recruiter/dashboard' : user.role === 'ADMIN' ? '/admin/dashboard' : '/candidate/dashboard';

  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));

  const save = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const payload = { fullName: form.fullName, phone: form.phone };
      if (isCandidate) Object.assign(payload, { headline: form.headline, bio: form.bio, portfolioUrl: form.portfolioUrl, linkedinUrl: form.linkedinUrl, githubUrl: form.githubUrl, locationId: form.locationId || null });
      if (isRecruiter) payload.jobTitle = form.headline;
      const d = await authService.updateAccountProfile(payload);
      if (d.user) setUser(d.user); else await refreshCurrentUser();
      toast.success('Profile saved.');
    } catch (err) { toast.error(getErrorMessage(err, 'Could not save profile.')); }
    finally { setSaving(false); }
  };

  const onPhoto = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (file.size > 2 * 1024 * 1024) { toast.error('Photo must be under 2 MB.'); return; }
    setPreview(URL.createObjectURL(file));
    setUploading(true);
    try {
      const d = await authService.uploadProfilePhoto(file);
      if (d.user) setUser(d.user);
      toast.success('Profile photo updated.');
    } catch (err) { setPreview(null); toast.error(getErrorMessage(err, 'Could not upload photo.')); }
    finally { setUploading(false); }
  };

  const removePhoto = async () => {
    try {
      const d = await authService.deleteProfilePhoto();
      setPreview(null);
      if (d.user) setUser(d.user);
      toast.success('Profile photo removed.');
    } catch (err) { toast.error(getErrorMessage(err, 'Could not remove photo.')); }
  };

  return (
    <div className="mx-auto max-w-2xl space-y-5 px-4 py-8">
      <div>
        <div className="flex flex-wrap items-center gap-3"><h1 className="text-2xl font-bold text-ink-900">My profile</h1><RoleTags user={user} /></div>
        <p className="mt-1 text-sm text-ink-500">Edit your name, account information and profile photo here. This is separate from your resume.</p>
      </div>

      <section className="surface rounded-2xl p-5 sm:p-7">
        <h2 className="mb-4 text-base font-semibold text-ink-900">Profile photo</h2>
        <div className="flex flex-wrap items-center gap-5">
          <Avatar src={photo} name={form.fullName || user.email} size="xl" className="ring-4 ring-white" />
          <div className="space-y-2">
            <input ref={fileRef} type="file" accept="image/jpeg,image/png,image/webp" onChange={onPhoto} className="hidden" />
            <button type="button" disabled={uploading} onClick={() => fileRef.current?.click()}
              className="inline-flex items-center gap-2 rounded-full bg-brand-600 px-5 py-2.5 text-sm font-semibold text-white disabled:opacity-60">
              <Camera className="h-4 w-4" /> {uploading ? 'Uploading…' : photo ? 'Change photo' : 'Add profile photo'}
            </button>
            {photo && (
              <button type="button" onClick={removePhoto} className="ml-2 inline-flex items-center gap-1 text-sm text-rose-600 hover:underline">
                <Trash2 className="h-4 w-4" /> Remove photo
              </button>
            )}
            <p className="text-xs text-ink-500">JPG, PNG or WEBP, up to 2 MB. Shown on your profile everywhere.</p>
          </div>
        </div>
      </section>

      <form onSubmit={save} className="surface space-y-4 rounded-2xl p-5 sm:p-7">
        <h2 className="text-base font-semibold text-ink-900">Account information</h2>
        <div className="grid gap-4 sm:grid-cols-2">
          <div><label className={labelCls}>Full name</label><input className={inputCls} value={form.fullName} onChange={set('fullName')} required /></div>
          <div><label className={labelCls}>Phone</label><input className={inputCls} value={form.phone} onChange={set('phone')} placeholder="+91…" /></div>
          <div><label className={labelCls}>Email (account ID)</label><input className={inputCls + ' bg-cream-50 text-ink-500'} value={user.email} readOnly /></div>
          <div><label className={labelCls}>Account type</label><div className="flex min-h-[42px] items-center rounded-xl border border-ink-200 bg-cream-50 px-3 py-2"><RoleTags user={user} /></div></div>
        </div>
        {(isCandidate || isRecruiter) && (
          <div><label className={labelCls}>{isRecruiter ? 'Job title' : 'Headline'}</label>
            <input className={inputCls} value={form.headline} onChange={set('headline')} placeholder={isRecruiter ? 'e.g. Hiring Manager' : 'e.g. AI & Data Science Student'} /></div>
        )}
        {isCandidate && (<>
          <div><label className={labelCls}>About me</label><textarea className={inputCls} rows={4} value={form.bio} onChange={set('bio')} /></div>
          <div><label className={labelCls}>Location</label>
            <select className={inputCls} value={form.locationId} onChange={set('locationId')}>
              <option value="">Select location</option>
              {locations.map((l) => <option key={l.id} value={l.id}>{[l.city, l.state, l.country].filter(Boolean).join(', ')}</option>)}
            </select></div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div><label className={labelCls}>Portfolio link</label><input className={inputCls} value={form.portfolioUrl} onChange={set('portfolioUrl')} placeholder="https://…" /></div>
            <div><label className={labelCls}>LinkedIn link</label><input className={inputCls} value={form.linkedinUrl} onChange={set('linkedinUrl')} placeholder="https://…" /></div>
            <div><label className={labelCls}>GitHub link</label><input className={inputCls} value={form.githubUrl} onChange={set('githubUrl')} placeholder="https://…" /></div>
          </div>
        </>)}
        <div className="flex flex-wrap items-center gap-3 pt-1">
          <button type="submit" disabled={saving} className="inline-flex items-center gap-2 rounded-full bg-brand-600 px-6 py-2.5 text-sm font-semibold text-white disabled:opacity-60">
            <Save className="h-4 w-4" /> {saving ? 'Saving…' : 'Save profile'}
          </button>
          <Link to={dashboard} className="text-sm font-medium text-brand-700 hover:underline">Back to dashboard</Link>
          {isCandidate && <Link to="/candidate/profile" className="text-sm font-medium text-brand-700 hover:underline">Resume, skills & more</Link>}
          {isRecruiter && <Link to="/recruiter/company-profile" className="text-sm font-medium text-brand-700 hover:underline">Company profile</Link>}
        </div>
      </form>
    </div>
  );
}
