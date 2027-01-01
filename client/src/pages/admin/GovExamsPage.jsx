import { useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import api, { unwrap, getErrorMessage } from '../../utils/axiosInstance';
import Button from '../../components/ui/Button';
import Input from '../../components/ui/Input';

export default function GovExamsPage() {
  const [exams, setExams] = useState([]);
  const [form, setForm] = useState({ name: '', organization: '', officialLink: '', applicationEnd: '', examDate: '', eligibility: '', degrees: '' });
  const load = async () => { try { const d = await unwrap(api.get('/admin/gov-exams')); setExams(d.exams); } catch { /* admin may not be client */ } };
  useEffect(() => { load(); }, []);
  const add = async () => {
    try {
      await unwrap(api.post('/admin/gov-exams', { ...form, eligibleDegrees: form.degrees.split(',').map((x) => x.trim()).filter(Boolean) }));
      toast.success('Exam added.'); load();
    } catch (e) { toast.error(getErrorMessage(e)); }
  };
  return (
    <div className="space-y-5">
      <div><h1 className="text-2xl font-display font-bold text-ink-900">Government Exams</h1>
      <p className="text-sm text-ink-500">Add only verified exams with official link. No fake dates.</p></div>
      <div className="surface p-5 grid sm:grid-cols-2 gap-3">
        <Input label="Exam name" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
        <Input label="Organization" value={form.organization} onChange={(e) => setForm({ ...form, organization: e.target.value })} />
        <Input label="Official link" value={form.officialLink} onChange={(e) => setForm({ ...form, officialLink: e.target.value })} />
        <Input label="Eligible degrees (comma separated)" value={form.degrees} onChange={(e) => setForm({ ...form, degrees: e.target.value })} />
        <Input label="Application last date" type="date" value={form.applicationEnd} onChange={(e) => setForm({ ...form, applicationEnd: e.target.value })} />
        <Input label="Exam date" type="date" value={form.examDate} onChange={(e) => setForm({ ...form, examDate: e.target.value })} />
        <Input label="Eligibility" value={form.eligibility} onChange={(e) => setForm({ ...form, eligibility: e.target.value })} />
      </div>
      <Button onClick={add}>Add verified exam</Button>
      {exams.map((e) => (
        <div key={e.id} className="surface p-4 flex justify-between">
          <p>{e.name} · {e.organization}</p>
          <button className="text-rose-600 text-sm" onClick={async () => { await unwrap(api.delete(`/admin/gov-exams/${e.id}`)); load(); }}>Delete</button>
        </div>
      ))}
    </div>
  );
}
