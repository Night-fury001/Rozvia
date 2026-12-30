import { useCallback, useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import { BellRing, Plus, Pencil, Trash2, AlertCircle } from 'lucide-react';
import { candidateExtraService } from '../../services/candidateExtraService';
import { taxonomyService } from '../../services/taxonomyService';
import { getErrorMessage } from '../../utils/axiosInstance';
import Button from '../../components/ui/Button';
import Input from '../../components/ui/Input';
import Select from '../../components/ui/Select';
import Badge from '../../components/ui/Badge';
import Modal from '../../components/ui/Modal';
import EmptyState from '../../components/ui/EmptyState';
import { SkeletonList } from '../../components/ui/Skeleton';
import { EMPLOYMENT_TYPE_OPTIONS, WORK_MODE_OPTIONS, JOB_TYPE_LABELS, WORK_MODE_LABELS } from '../../utils/constants';

const asList = (d, k) => d?.[k] || d?.items || (Array.isArray(d) ? d : []);
const FREQUENCY = [
  { value: 'DAILY', label: 'Daily' }, { value: 'WEEKLY', label: 'Weekly' },
  { value: 'INSTANT', label: 'As soon as posted' },
];
const EMPTY = { name: '', keyword: '', categoryId: '', locationId: '', jobType: '', workMode: '', salaryMin: '', frequency: 'DAILY', isActive: true };

export default function JobAlertsPage() {
  const [alerts, setAlerts] = useState([]);
  const [categories, setCategories] = useState([]);
  const [locations, setLocations] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState('');
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(EMPTY);
  const [saving, setSaving] = useState(false);
  const [busyId, setBusyId] = useState(null);

  const load = useCallback(async () => {
    setIsLoading(true); setError('');
    try { setAlerts(asList(await candidateExtraService.getJobAlerts(), 'jobAlerts')); }
    catch (err) { setError(getErrorMessage(err, 'Could not load job alerts.')); }
    finally { setIsLoading(false); }
  }, []);

  useEffect(() => {
    load();
    taxonomyService.getCategories().then((d) => setCategories(asList(d, 'categories'))).catch(() => {});
    taxonomyService.getLocations().then((d) => setLocations(asList(d, 'locations'))).catch(() => {});
  }, [load]);

  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));
  const openCreate = () => { setEditing(null); setForm(EMPTY); setFormOpen(true); };
  const openEdit = (a) => {
    setEditing(a);
    setForm({
      name: a.name || '', keyword: a.keyword || '', categoryId: a.categoryId || a.category?.id || '',
      locationId: a.locationId || a.location?.id || '', jobType: a.jobType || '', workMode: a.workMode || '',
      salaryMin: a.salaryMin ?? '', frequency: a.frequency || 'DAILY', isActive: a.isActive !== false,
    });
    setFormOpen(true);
  };

  const submit = async (e) => {
    e.preventDefault();
    if (!form.name.trim() && !form.keyword.trim()) { toast.error('Give the alert a name or a keyword.'); return; }
    const payload = {
      name: form.name.trim() || form.keyword.trim(), keyword: form.keyword.trim() || undefined,
      categoryId: form.categoryId || undefined, locationId: form.locationId || undefined,
      jobType: form.jobType || undefined, workMode: form.workMode || undefined,
      salaryMin: form.salaryMin === '' ? undefined : Number(form.salaryMin),
      frequency: form.frequency, isActive: form.isActive,
    };
    setSaving(true);
    try {
      if (editing) { await candidateExtraService.updateJobAlert(editing.id, payload); toast.success('Job alert updated.'); }
      else { await candidateExtraService.createJobAlert(payload); toast.success('Job alert created.'); }
      setFormOpen(false); load();
    } catch (err) { toast.error(getErrorMessage(err, 'Could not save this alert.')); }
    finally { setSaving(false); }
  };

  const toggle = async (a) => {
    setBusyId(a.id);
    try {
      await candidateExtraService.updateJobAlert(a.id, { isActive: !a.isActive });
      setAlerts((p) => p.map((x) => (x.id === a.id ? { ...x, isActive: !a.isActive } : x)));
    } catch (err) { toast.error(getErrorMessage(err)); }
    finally { setBusyId(null); }
  };

  const remove = async (a) => {
    if (!window.confirm(`Delete the alert "${a.name || a.keyword}"?`)) return;
    setBusyId(a.id);
    try {
      await candidateExtraService.deleteJobAlert(a.id);
      setAlerts((p) => p.filter((x) => x.id !== a.id));
      toast.success('Job alert deleted.');
    } catch (err) { toast.error(getErrorMessage(err)); }
    finally { setBusyId(null); }
  };

  const locLabel = (l) => [l.city, l.state, l.country].filter(Boolean).join(', ') || l.name;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-display font-bold text-ink-900">Job alerts</h1>
          <p className="text-sm text-ink-500 mt-1">Get notified when new roles match what you are looking for.</p>
        </div>
        <Button icon={Plus} onClick={openCreate}>New alert</Button>
      </div>

      {isLoading ? <SkeletonList count={3} />
        : error ? <EmptyState icon={AlertCircle} title="Could not load job alerts" description={error} action={<Button onClick={load}>Try again</Button>} />
        : alerts.length === 0 ? (
          <EmptyState icon={BellRing} title="No job alerts yet"
            description="Create an alert with a keyword, category or location and we will flag matching jobs."
            action={<Button icon={Plus} onClick={openCreate}>Create your first alert</Button>} />
        ) : (
          <div className="space-y-3">
            {alerts.map((a) => (
              <div key={a.id} className="surface p-5 flex flex-wrap items-center gap-4">
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="font-semibold text-ink-900">{a.name || a.keyword || 'Job alert'}</p>
                    <Badge variant={a.isActive ? 'emerald' : 'default'}>{a.isActive ? 'Active' : 'Paused'}</Badge>
                    {a.frequency && <Badge>{FREQUENCY.find((f) => f.value === a.frequency)?.label || a.frequency}</Badge>}
                  </div>
                  <p className="text-sm text-ink-500 mt-1">
                    {[a.keyword && `"${a.keyword}"`, a.category?.name, a.location && locLabel(a.location),
                      JOB_TYPE_LABELS[a.jobType], WORK_MODE_LABELS[a.workMode],
                      a.salaryMin ? `from ${Number(a.salaryMin).toLocaleString()}` : null].filter(Boolean).join(' · ') || 'All new jobs'}
                  </p>
                </div>
                <label className="flex items-center gap-2 text-sm text-ink-600">
                  <input type="checkbox" checked={Boolean(a.isActive)} disabled={busyId === a.id}
                    onChange={() => toggle(a)} className="h-4 w-4 accent-forest-600" />
                  {a.isActive ? 'On' : 'Off'}
                </label>
                <Button size="sm" variant="secondary" icon={Pencil} onClick={() => openEdit(a)}>Edit</Button>
                <Button size="sm" variant="ghost" icon={Trash2} isLoading={busyId === a.id}
                  className="text-rose-600 hover:bg-rose-50" onClick={() => remove(a)}>Delete</Button>
              </div>
            ))}
          </div>
        )}

      <Modal isOpen={formOpen} onClose={() => setFormOpen(false)} title={editing ? 'Edit job alert' : 'New job alert'} maxWidth="max-w-xl">
        <form onSubmit={submit} className="space-y-4">
          <Input label="Alert name" value={form.name} onChange={set('name')} placeholder="e.g. Remote React roles" />
          <Input label="Keyword" value={form.keyword} onChange={set('keyword')} placeholder="e.g. React, data analyst" />
          <div className="grid gap-4 sm:grid-cols-2">
            <Select label="Category" placeholder="Any category" value={form.categoryId} onChange={set('categoryId')}
              options={categories.map((c) => ({ value: c.id, label: c.name }))} />
            <Select label="Location" placeholder="Any location" value={form.locationId} onChange={set('locationId')}
              options={locations.map((l) => ({ value: l.id, label: locLabel(l) }))} />
            <Select label="Job type" placeholder="Any type" value={form.jobType} onChange={set('jobType')} options={EMPLOYMENT_TYPE_OPTIONS} />
            <Select label="Work mode" placeholder="Any mode" value={form.workMode} onChange={set('workMode')} options={WORK_MODE_OPTIONS} />
            <Input label="Minimum salary" type="number" min="0" value={form.salaryMin} onChange={set('salaryMin')} placeholder="Optional" />
            <Select label="Frequency" placeholder="Daily" value={form.frequency} onChange={set('frequency')} options={FREQUENCY} />
          </div>
          <label className="flex items-center gap-2 text-sm text-ink-700">
            <input type="checkbox" checked={form.isActive} className="h-4 w-4 accent-forest-600"
              onChange={(e) => setForm((f) => ({ ...f, isActive: e.target.checked }))} />
            Alert is active
          </label>
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="secondary" onClick={() => setFormOpen(false)}>Cancel</Button>
            <Button type="submit" isLoading={saving}>{editing ? 'Save changes' : 'Create alert'}</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
