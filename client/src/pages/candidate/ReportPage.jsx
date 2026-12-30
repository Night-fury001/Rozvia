import { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import toast from 'react-hot-toast';
import { Flag, CheckCircle2 } from 'lucide-react';
import { candidateExtraService } from '../../services/candidateExtraService';
import { getErrorMessage } from '../../utils/axiosInstance';
import Button from '../../components/ui/Button';
import Input from '../../components/ui/Input';
import Select from '../../components/ui/Select';
import TextArea from '../../components/ui/TextArea';

const TYPES = [
  { value: 'BUG', label: 'Something is broken (bug)' },
  { value: 'SPAM', label: 'Spam or scam' },
  { value: 'INAPPROPRIATE', label: 'Inappropriate content or behaviour' },
  { value: 'FAKE_JOB', label: 'Fake or misleading job posting' },
  { value: 'OTHER', label: 'Something else' },
];
const ENTITIES = [
  { value: '', label: 'Not about a specific item' },
  { value: 'JOB', label: 'A job posting' },
  { value: 'COMPANY', label: 'A company' },
  { value: 'USER', label: 'A user' },
  { value: 'MESSAGE', label: 'A message' },
];

export default function ReportPage() {
  const [searchParams] = useSearchParams();
  const [form, setForm] = useState({
    type: 'BUG', title: '', description: '',
    entityType: searchParams.get('entityType') || '',
    entityId: searchParams.get('entityId') || '',
  });
  const [saving, setSaving] = useState(false);
  const [done, setDone] = useState(false);
  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));

  const submit = async (e) => {
    e.preventDefault();
    if (!form.title.trim() || !form.description.trim()) { toast.error('Please add a title and a description.'); return; }
    setSaving(true);
    try {
      await candidateExtraService.createReport({
        type: form.type, title: form.title.trim(), description: form.description.trim(),
        entityType: form.entityType || undefined, entityId: form.entityId.trim() || undefined,
      });
      setDone(true);
      toast.success('Report submitted. Thank you.');
    } catch (err) { toast.error(getErrorMessage(err, 'Could not submit your report.')); }
    finally { setSaving(false); }
  };

  if (done) {
    return (
      <div className="surface p-8 max-w-2xl text-center space-y-3">
        <CheckCircle2 className="w-12 h-12 mx-auto text-forest-500" />
        <h1 className="text-2xl font-display font-bold text-ink-900">Report received</h1>
        <p className="text-sm text-ink-500">Our team will review it. We may follow up through your notifications or email.</p>
        <Button variant="secondary" onClick={() => { setDone(false); setForm({ type: 'BUG', title: '', description: '', entityType: '', entityId: '' }); }}>
          Report something else
        </Button>
      </div>
    );
  }

  return (
    <div className="space-y-6 max-w-2xl">
      <div>
        <h1 className="text-2xl font-display font-bold text-ink-900">Report an issue</h1>
        <p className="text-sm text-ink-500 mt-1">Tell us about a bug, spam, or anything that does not look right.</p>
      </div>
      <form onSubmit={submit} className="surface p-6 space-y-4">
        <Select label="What kind of issue is it?" value={form.type} onChange={set('type')} options={TYPES} placeholder="Select a type" />
        <Input label="Title" required value={form.title} onChange={set('title')} placeholder="Short summary" />
        <TextArea label="Description" required rows={5} value={form.description} onChange={set('description')}
          placeholder="What happened? Steps to reproduce, links, or details that help us check." />
        <div className="grid gap-4 sm:grid-cols-2">
          <Select label="Related to" value={form.entityType} onChange={set('entityType')} options={ENTITIES} placeholder="Not about a specific item" />
          <Input label="Item ID (optional)" value={form.entityId} onChange={set('entityId')} placeholder="If you have it" />
        </div>
        <Button type="submit" icon={Flag} isLoading={saving}>Submit report</Button>
      </form>
    </div>
  );
}
