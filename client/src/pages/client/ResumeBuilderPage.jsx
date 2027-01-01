import { useEffect, useRef, useState } from 'react';
import toast from 'react-hot-toast';
import { candidateToolsService } from '../../services/candidateToolsService';
import { getErrorMessage } from '../../utils/axiosInstance';
import Button from '../../components/ui/Button';
import Input from '../../components/ui/Input';
import TextArea from '../../components/ui/TextArea';

const EMPTY = {
  fullName: '', headline: '', email: '', phone: '', linkedinUrl: '', githubUrl: '',
  portfolioUrl: '', summary: '', skills: [], experiences: [], projects: [], educations: [], certifications: [],
};
const TEMPLATES = [
  { id: 'classic', label: 'Classic (forest)' },
  { id: 'modern', label: 'Modern (terracotta)' },
  { id: 'minimal', label: 'Minimal' },
];
const titleOf = (x) => x?.title || x?.name || x?.degree || '';
const subOf = (x) => x?.company || x?.institution || x?.school || x?.issuer || '';

export default function ResumeBuilderPage() {
  const [tab, setTab] = useState('score');
  const [score, setScore] = useState(null);
  const [history, setHistory] = useState([]);
  const [targetRole, setTargetRole] = useState('Frontend Developer');
  const [data, setData] = useState(EMPTY);
  const [drafts, setDrafts] = useState([]);
  const [draftId, setDraftId] = useState(null);
  const [template, setTemplate] = useState('classic');
  const [busy, setBusy] = useState(false);
  const previewRef = useRef(null);

  const loadScore = async () => {
    setBusy(true);
    try {
      const r = await candidateToolsService.resumeScore({ targetRole });
      setScore(r.score); setHistory(r.history);
    } catch (e) { toast.error(getErrorMessage(e, 'Could not score resume.')); }
    finally { setBusy(false); }
  };
  useEffect(() => {
    loadScore();
    candidateToolsService.listDrafts().then((r) => {
      setDrafts(r.drafts);
      if (r.drafts[0]) { setData({ ...EMPTY, ...r.drafts[0].data }); setDraftId(r.drafts[0].id); setTemplate(r.drafts[0].template); }
      else if (r.importData) setData({ ...EMPTY, ...r.importData });
    }).catch(() => {});
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const set = (k, v) => setData((d) => ({ ...d, [k]: v }));
  const setList = (k, i, field, v) => setData((d) => ({
    ...d, [k]: d[k].map((x, j) => (j === i ? { ...x, [field]: v } : x)),
  }));
  const addItem = (k) => setData((d) => ({ ...d, [k]: [...(d[k] || []), { title: '', company: '', description: '' }] }));
  const removeItem = (k, i) => setData((d) => ({ ...d, [k]: d[k].filter((_, j) => j !== i) }));

  const save = async () => {
    setBusy(true);
    try {
      const r = await candidateToolsService.saveDraft({ id: draftId, title: `${data.fullName || 'My'} Resume`, template, data });
      setDraftId(r.draft.id);
      toast.success('Resume draft saved.');
      const list = await candidateToolsService.listDrafts(); setDrafts(list.drafts);
    } catch (e) { toast.error(getErrorMessage(e, 'Save failed.')); }
    finally { setBusy(false); }
  };
  const setDefault = async () => {
    if (!draftId) { toast.error('Save the draft first.'); return; }
    try {
      await candidateToolsService.setDefaultDraft(draftId);
      toast.success('Set as default resume for applications.');
    } catch (e) { toast.error(getErrorMessage(e, 'Could not set default.')); }
  };
  const downloadPdf = () => {
    const html = previewRef.current?.innerHTML || '';
    const w = window.open('', '_blank');
    if (!w) { toast.error('Allow pop-ups to download PDF.'); return; }
    w.document.write(`<html><head><title>${data.fullName} Resume</title><style>body{font-family:Georgia,serif;padding:40px;color:#2b2118}h1{margin:0}h2{border-bottom:2px solid #2f5d33;padding-bottom:4px}</style></head><body>${html}<script>window.onload=()=>window.print()<\/script></body></html>`);
    w.document.close();
  };

  const accent = template === 'modern' ? '#c05621' : template === 'minimal' ? '#555' : '#2f5d33';

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-display font-bold text-ink-900">Resume Score &amp; Builder</h1>
        <p className="text-sm text-ink-500 mt-1">AI-assisted score (rule-based) — guidance only, no interview guarantee.</p>
      </div>
      <div className="flex gap-2">
        {[['score', 'Resume Score'], ['builder', 'Resume Builder']].map(([v, label]) => (
          <button key={v} onClick={() => setTab(v)}
            className={`rounded-full px-4 py-2 text-sm font-semibold ${tab === v ? 'bg-brand-600 text-white' : 'bg-ink-100 text-ink-600'}`}>{label}</button>
        ))}
      </div>

      {tab === 'score' && (
        <div className="space-y-5">
          <div className="flex flex-wrap gap-2 items-end">
            <Input label="Target role" value={targetRole} onChange={(e) => setTargetRole(e.target.value)} containerClassName="w-64" />
            <Button onClick={loadScore} isLoading={busy}>Recalculate score</Button>
          </div>
          {score && (
            <>
              <div className="surface p-6 flex flex-wrap items-center gap-6">
                <div className="text-center">
                  <p className="text-5xl font-display font-bold text-brand-700">{score.overall}</p>
                  <p className="text-xs text-ink-500">out of 100</p>
                </div>
                <div className="flex-1 min-w-56 space-y-2">
                  {Object.entries(score.breakdown).map(([k, v]) => (
                    <div key={k}>
                      <div className="flex justify-between text-xs text-ink-600">
                        <span className="capitalize">{k.replace(/([A-Z])/g, ' $1')}</span><span>{v}/100</span>
                      </div>
                      <div className="h-2 rounded-full bg-ink-100"><div className="h-2 rounded-full bg-brand-600" style={{ width: `${v}%` }} /></div>
                    </div>
                  ))}
                </div>
              </div>
              <div className="grid gap-4 md:grid-cols-2">
                <div className="surface p-5">
                  <h2 className="font-semibold text-ink-900 mb-2">Strengths</h2>
                  <ul className="list-disc pl-5 text-sm text-ink-600 space-y-1">{score.strengths.map((s) => <li key={s}>{s}</li>)}</ul>
                  {score.missingSkills?.length > 0 && (
                    <p className="mt-3 text-sm text-amber-700">Missing for {targetRole}: {score.missingSkills.join(', ')}</p>
                  )}
                </div>
                <div className="surface p-5">
                  <h2 className="font-semibold text-ink-900 mb-2">Improve next</h2>
                  <ul className="list-disc pl-5 text-sm text-ink-600 space-y-1">{score.tips.map((s) => <li key={s}>{s}</li>)}</ul>
                </div>
              </div>
              {history.length > 1 && (
                <p className="text-xs text-ink-400">Score history: {history.map((h) => h.overall).join(' → ')}</p>
              )}
            </>
          )}
        </div>
      )}

      {tab === 'builder' && (
        <div className="grid gap-6 lg:grid-cols-2">
          <div className="space-y-4">
            <div className="flex flex-wrap gap-2">
              {TEMPLATES.map((t) => (
                <button key={t.id} onClick={() => setTemplate(t.id)}
                  className={`rounded-full px-3 py-1.5 text-xs font-semibold ${template === t.id ? 'bg-brand-600 text-white' : 'bg-ink-100 text-ink-600'}`}>{t.label}</button>
              ))}
              {drafts.length > 1 && (
                <select className="rounded-full border border-ink-200 px-3 py-1.5 text-xs" value={draftId || ''}
                  onChange={(e) => { const d = drafts.find((x) => x.id === e.target.value); if (d) { setData({ ...EMPTY, ...d.data }); setDraftId(d.id); setTemplate(d.template); } }}>
                  {drafts.map((d) => <option key={d.id} value={d.id}>{d.title}{d.isDefault ? ' (default)' : ''}</option>)}
                </select>
              )}
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <Input label="Full name" value={data.fullName} onChange={(e) => set('fullName', e.target.value)} />
              <Input label="Headline" value={data.headline} onChange={(e) => set('headline', e.target.value)} />
              <Input label="Email" value={data.email} onChange={(e) => set('email', e.target.value)} />
              <Input label="Phone" value={data.phone} onChange={(e) => set('phone', e.target.value)} />
              <Input label="LinkedIn" value={data.linkedinUrl} onChange={(e) => set('linkedinUrl', e.target.value)} />
              <Input label="GitHub / Portfolio" value={data.githubUrl} onChange={(e) => set('githubUrl', e.target.value)} />
            </div>
            <TextArea label="Summary" rows={3} value={data.summary} onChange={(e) => set('summary', e.target.value)} />
            <Input label="Skills (comma separated)" value={(data.skills || []).join(', ')}
              onChange={(e) => set('skills', e.target.value.split(',').map((s) => s.trim()).filter(Boolean))} />
            {[['experiences', 'Experience'], ['projects', 'Projects'], ['educations', 'Education'], ['certifications', 'Certifications']].map(([key, label]) => (
              <div key={key} className="space-y-2">
                <div className="flex items-center justify-between">
                  <h3 className="font-semibold text-ink-900 text-sm">{label}</h3>
                  <button className="text-xs font-semibold text-brand-700" onClick={() => addItem(key)}>+ Add</button>
                </div>
                {(data[key] || []).map((item, i) => (
                  <div key={i} className="rounded-2xl border border-ink-100 p-3 space-y-2">
                    <div className="grid gap-2 sm:grid-cols-2">
                      <Input label="Title" value={titleOf(item)} onChange={(e) => setList(key, i, 'title', e.target.value)} />
                      <Input label="Company / Institution" value={subOf(item)} onChange={(e) => setList(key, i, 'company', e.target.value)} />
                    </div>
                    <TextArea label="Description" rows={2} value={item.description || ''} onChange={(e) => setList(key, i, 'description', e.target.value)} />
                    <button className="text-xs text-rose-600" onClick={() => removeItem(key, i)}>Remove</button>
                  </div>
                ))}
              </div>
            ))}
            <div className="flex flex-wrap gap-2">
              <Button onClick={save} isLoading={busy}>Save draft</Button>
              <Button variant="secondary" onClick={downloadPdf}>Download PDF</Button>
              <Button variant="secondary" onClick={setDefault}>Set as default resume</Button>
            </div>
          </div>

          <div className="surface p-6 h-fit lg:sticky lg:top-24" ref={previewRef}>
            <h1 className="text-2xl font-display font-bold" style={{ color: accent }}>{data.fullName || 'Your Name'}</h1>
            <p className="text-sm text-ink-600">{data.headline}</p>
            <p className="text-xs text-ink-500 break-all">{[data.email, data.phone, data.linkedinUrl, data.githubUrl].filter(Boolean).join(' · ')}</p>
            {data.summary && <><h2 className="mt-4 font-semibold" style={{ color: accent }}>Summary</h2><p className="text-sm text-ink-700">{data.summary}</p></>}
            {data.skills?.length > 0 && <><h2 className="mt-4 font-semibold" style={{ color: accent }}>Skills</h2><p className="text-sm text-ink-700">{data.skills.join(' · ')}</p></>}
            {[['experiences', 'Experience'], ['projects', 'Projects'], ['educations', 'Education'], ['certifications', 'Certifications']].map(([key, label]) => (
              data[key]?.length > 0 && (
                <div key={key}>
                  <h2 className="mt-4 font-semibold" style={{ color: accent }}>{label}</h2>
                  {data[key].map((item, i) => (
                    <div key={i} className="mt-1">
                      <p className="text-sm font-semibold text-ink-900">{titleOf(item)}{subOf(item) ? ` — ${subOf(item)}` : ''}</p>
                      {item.description && <p className="text-sm text-ink-600 whitespace-pre-wrap">{item.description}</p>}
                    </div>
                  ))}
                </div>
              )
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
