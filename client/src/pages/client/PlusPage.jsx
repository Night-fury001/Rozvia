import { useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import { Landmark, FileText, Map, Users, KanbanSquare, Bell } from 'lucide-react';
import api, { unwrap, getErrorMessage } from '../../utils/axiosInstance';
import Button from '../../components/ui/Button';
import Input from '../../components/ui/Input';
import Select from '../../components/ui/Select';
import { JOB_FIELDS, JOB_DEGREES } from '../../utils/constants';

const TABS = [
  ['exams', 'Govt Exams', Landmark], ['cover', 'Cover Letter', FileText], ['roadmap', 'Roadmap', Map],
  ['tracker', 'Tracker', KanbanSquare], ['alerts', 'Job Alerts', Bell], ['referral', 'Refer & Earn Points', Users],
];
const STATUSES = ['APPLIED', 'SHORTLISTED', 'INTERVIEW', 'SELECTED', 'REJECTED'];

export default function PlusPage() {
  const [tab, setTab] = useState('exams');
  const [exams, setExams] = useState([]);
  const [reminders, setReminders] = useState([]);
  const [cover, setCover] = useState('');
  const [coverForm, setCoverForm] = useState({ role: '', company: '' });
  const [roadmap, setRoadmap] = useState(null);
  const [role, setRole] = useState('Frontend Developer');
  const [tracker, setTracker] = useState({ items: [], applications: [] });
  const [newItem, setNewItem] = useState({ title: '', company: '', link: '' });
  const [alerts, setAlerts] = useState([]);
  const [alertForm, setAlertForm] = useState({ name: '', keyword: '', field: '', degree: '', frequency: 'WEEKLY' });
  const [referral, setReferral] = useState(null);

  const load = async () => {
    try {
      if (tab === 'exams') {
        const [e, r] = await Promise.all([unwrap(api.get('/client/gov-exams')), unwrap(api.get('/client/gov-exams/reminders'))]);
        setExams(e.exams); setReminders(r.reminders.map((x) => x.examId));
      } else if (tab === 'roadmap') setRoadmap(await unwrap(api.get('/client/tools/roadmap', { params: { role } })));
      else if (tab === 'tracker') setTracker(await unwrap(api.get('/client/tracker')));
      else if (tab === 'alerts') { const d = await unwrap(api.get('/client/job-alerts')); setAlerts(d.jobAlerts || d.alerts || []); }
      else if (tab === 'referral') setReferral(await unwrap(api.get('/client/referral')));
    } catch (e) { toast.error(getErrorMessage(e)); }
  };
  useEffect(() => { load(); }, [tab, role]); // eslint-disable-line

  return (
    <div className="mx-auto w-full max-w-5xl px-4 py-6">
      <h1 className="text-2xl font-display font-bold text-ink-900">Career Plus</h1>
      <div className="flex flex-wrap gap-2 mt-4">
        {TABS.map(([k, label, Icon]) => (
          <button key={k} onClick={() => setTab(k)} className={`inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-sm font-semibold ${tab === k ? 'bg-brand-600 text-white' : 'bg-ink-100 text-ink-600'}`}><Icon className="w-4 h-4" />{label}</button>
        ))}
      </div>

      {tab === 'exams' && (
        <div className="mt-5 space-y-3">
          <p className="text-sm text-ink-500">Government job & exam calendar. Only admin-verified entries — always confirm on the official link. No fake dates.</p>
          {exams.length === 0 && <p className="surface p-5 text-ink-500">No exams added yet. Admin will add verified exams here.</p>}
          {exams.map((e) => (
            <div key={e.id} className="surface p-5">
              <p className="font-semibold text-ink-900">{e.name} · {e.organization}</p>
              <p className="text-sm text-ink-500">
                {e.applicationEnd && `Apply by ${new Date(e.applicationEnd).toLocaleDateString()} · `}
                {e.examDate && `Exam ${new Date(e.examDate).toLocaleDateString()} · `}
                {(e.eligibleDegrees || []).join(', ')}{e.eligibility ? ` · ${e.eligibility}` : ''}
              </p>
              <div className="flex gap-3 mt-2">
                <a className="text-brand-700 underline text-sm" href={e.officialLink} target="_blank" rel="noreferrer">Official link</a>
                <button className="text-sm font-semibold text-brand-700" onClick={async () => { await unwrap(api.post(`/client/gov-exams/${e.id}/remind`)); load(); }}>
                  {reminders.includes(e.id) ? '🔔 Reminder on (tap to remove)' : 'Remind me'}
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {tab === 'cover' && (
        <div className="mt-5 space-y-3">
          <p className="text-sm text-ink-500">Template-assisted from your profile — edit before sending.</p>
          <div className="grid sm:grid-cols-2 gap-3">
            <Input label="Job role" value={coverForm.role} onChange={(e) => setCoverForm({ ...coverForm, role: e.target.value })} />
            <Input label="Company" value={coverForm.company} onChange={(e) => setCoverForm({ ...coverForm, company: e.target.value })} />
          </div>
          <Button onClick={async () => { const d = await unwrap(api.post('/client/tools/cover-letter', coverForm)); setCover(d.letter); }}>Write cover letter</Button>
          {cover && <>
            <textarea className="w-full rounded-2xl border border-cream-300 p-4 text-sm" rows={12} value={cover} onChange={(e) => setCover(e.target.value)} />
            <div className="flex gap-2">
              <Button variant="secondary" onClick={() => { navigator.clipboard.writeText(cover); toast.success('Copied.'); }}>Copy</Button>
              <Button variant="secondary" onClick={() => { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([cover], { type: 'text/plain' })); a.download = 'cover-letter.txt'; a.click(); }}>Download</Button>
            </div>
          </>}
        </div>
      )}

      {tab === 'roadmap' && roadmap && (
        <div className="mt-5 space-y-3">
          <Select label="Target role" options={roadmap.roles.map((r) => ({ value: r, label: r }))} value={role} onChange={(e) => setRole(e.target.value)} />
          {roadmap.steps.map((step, i) => {
            const done = roadmap.completedSteps.includes(step);
            return (
              <label key={step} className="surface p-4 flex items-center gap-3 cursor-pointer">
                <input type="checkbox" checked={done} onChange={async () => {
                  const next = done ? roadmap.completedSteps.filter((s) => s !== step) : [...roadmap.completedSteps, step];
                  await unwrap(api.post('/client/tools/roadmap', { role, completedSteps: next }));
                  setRoadmap({ ...roadmap, completedSteps: next });
                }} />
                <span className={done ? 'line-through text-ink-400' : 'text-ink-800'}>Step {i + 1}: {step}</span>
              </label>
            );
          })}
          <p className="text-sm text-ink-500">Tip: verify skills in Profile → Skills, then apply from Jobs.</p>
        </div>
      )}

      {tab === 'tracker' && (
        <div className="mt-5 space-y-4">
          <div className="grid sm:grid-cols-3 gap-3">
            <Input label="Job title" value={newItem.title} onChange={(e) => setNewItem({ ...newItem, title: e.target.value })} />
            <Input label="Company" value={newItem.company} onChange={(e) => setNewItem({ ...newItem, company: e.target.value })} />
            <Input label="Link (optional)" value={newItem.link} onChange={(e) => setNewItem({ ...newItem, link: e.target.value })} />
          </div>
          <Button onClick={async () => { await unwrap(api.post('/client/tracker', newItem)); setNewItem({ title: '', company: '', link: '' }); load(); }}>Add external application</Button>
          <div className="grid md:grid-cols-5 gap-3">
            {STATUSES.map((st) => (
              <div key={st} className="rounded-2xl bg-cream-100 p-3">
                <p className="text-xs font-bold text-ink-600 mb-2">{st}</p>
                {tracker.items.filter((i) => i.status === st).map((i) => (
                  <div key={i.id} className="surface p-3 mb-2">
                    <p className="text-sm font-semibold">{i.title}</p><p className="text-xs text-ink-500">{i.company}</p>
                    <select className="mt-2 w-full rounded-full border border-cream-300 px-2 py-1 text-xs" value={i.status}
                      onChange={async (e) => { await unwrap(api.patch(`/client/tracker/${i.id}`, { status: e.target.value })); load(); }}>
                      {STATUSES.map((s) => <option key={s}>{s}</option>)}
                    </select>
                  </div>
                ))}
                {st === 'APPLIED' && tracker.applications.map((a) => (
                  <div key={a.id} className="surface p-3 mb-2"><p className="text-sm font-semibold">{a.job?.title}</p><p className="text-xs text-ink-500">{a.job?.company?.name} · Rozvia · {a.status}</p></div>
                ))}
              </div>
            ))}
          </div>
        </div>
      )}

      {tab === 'alerts' && (
        <div className="mt-5 space-y-3">
          <p className="text-sm text-ink-500">Saved criteria alerts (in-app; email digest works fully after domain verification).</p>
          <div className="grid sm:grid-cols-2 gap-3">
            <Input label="Alert name" value={alertForm.name} onChange={(e) => setAlertForm({ ...alertForm, name: e.target.value })} />
            <Input label="Keyword" value={alertForm.keyword} onChange={(e) => setAlertForm({ ...alertForm, keyword: e.target.value })} />
            <Select label="Field" placeholder="Any field" options={JOB_FIELDS.map((f) => ({ value: f, label: f }))} value={alertForm.field} onChange={(e) => setAlertForm({ ...alertForm, field: e.target.value })} />
            <Select label="Degree" placeholder="Any degree" options={JOB_DEGREES.map((d) => ({ value: d, label: d }))} value={alertForm.degree} onChange={(e) => setAlertForm({ ...alertForm, degree: e.target.value })} />
            <Select label="Frequency" options={['DAILY', 'WEEKLY', 'MONTHLY'].map((f) => ({ value: f, label: f }))} value={alertForm.frequency} onChange={(e) => setAlertForm({ ...alertForm, frequency: e.target.value })} />
          </div>
          <Button onClick={async () => { await unwrap(api.post('/client/job-alerts', { ...alertForm, field: alertForm.field || null, degree: alertForm.degree || null })); toast.success('Alert saved.'); load(); }}>Save alert</Button>
          {alerts.map((a) => <p key={a.id} className="surface p-4 text-sm">{a.name} · {a.field || 'Any field'} · {a.degree || 'Any degree'} · {a.frequency}</p>)}
        </div>
      )}

      {tab === 'referral' && referral && (
        <div className="mt-5 surface p-5 space-y-2">
          <p className="font-semibold">Your referral link</p>
          <p className="text-sm break-all text-brand-700">{referral.link}</p>
          <p className="text-sm">Code: <strong>{referral.code}</strong> · Invited: {referral.invited} · Points: {referral.points}</p>
          <p className="text-xs text-ink-500">{referral.note}</p>
          <Button variant="secondary" onClick={() => { navigator.clipboard.writeText(referral.link); toast.success('Link copied.'); }}>Copy link</Button>
        </div>
      )}
    </div>
  );
}
