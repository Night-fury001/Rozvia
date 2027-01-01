import { useEffect, useRef, useState } from 'react';
import toast from 'react-hot-toast';
import { Mic, MicOff, Timer } from 'lucide-react';
import { candidateToolsService } from '../../services/candidateToolsService';
import { getErrorMessage } from '../../utils/axiosInstance';
import Button from '../../components/ui/Button';
import Input from '../../components/ui/Input';
import Select from '../../components/ui/Select';
import TextArea from '../../components/ui/TextArea';

export default function MockInterviewPage() {
  const [role, setRole] = useState('Frontend Developer');
  const [category, setCategory] = useState('technical');
  const [level, setLevel] = useState('fresher');
  const [session, setSession] = useState(null);
  const [index, setIndex] = useState(0);
  const [answers, setAnswers] = useState([]);
  const [current, setCurrent] = useState('');
  const [result, setResult] = useState(null);
  const [history, setHistory] = useState([]);
  const [busy, setBusy] = useState(false);
  const [listening, setListening] = useState(false);
  const [seconds, setSeconds] = useState(0);
  const recognitionRef = useRef(null);
  const speechSupported = typeof window !== 'undefined'
    && (window.SpeechRecognition || window.webkitSpeechRecognition);

  useEffect(() => {
    if (!session || result) return undefined;
    const id = setInterval(() => setSeconds((s) => s + 1), 1000);
    return () => clearInterval(id);
  }, [session, result]);

  const start = async () => {
    setBusy(true);
    try {
      const r = await candidateToolsService.startMock({ role, category, level });
      setSession(r); setIndex(0); setAnswers([]); setCurrent(''); setResult(null); setSeconds(0);
    } catch (e) { toast.error(getErrorMessage(e, 'Could not start mock interview.')); }
    finally { setBusy(false); }
  };

  const next = async () => {
    const all = [...answers, current];
    setAnswers(all); setCurrent('');
    if (index + 1 < session.questions.length) { setIndex(index + 1); return; }
    setBusy(true);
    try {
      const r = await candidateToolsService.submitMock({
        role: session.role, category: session.category, level: session.level,
        questions: session.questions, answers: all,
      });
      setResult(r.result); setHistory(r.history);
    } catch (e) { toast.error(getErrorMessage(e, 'Could not score interview.')); }
    finally { setBusy(false); }
  };

  const toggleMic = () => {
    if (!speechSupported) { toast.error('Speech recognition is not supported in this browser — please type.'); return; }
    if (listening) { recognitionRef.current?.stop(); setListening(false); return; }
    const Rec = window.SpeechRecognition || window.webkitSpeechRecognition;
    const rec = new Rec();
    rec.lang = 'en-IN'; rec.interimResults = false;
    rec.onresult = (e) => setCurrent((c) => `${c} ${e.results[0][0].transcript}`.trim());
    rec.onend = () => setListening(false);
    rec.onerror = () => setListening(false);
    recognitionRef.current = rec;
    rec.start(); setListening(true);
  };

  const mm = String(Math.floor(seconds / 60)).padStart(2, '0');
  const ss = String(seconds % 60).padStart(2, '0');

  return (
    <div className="space-y-6 max-w-3xl">
      <div>
        <h1 className="text-2xl font-display font-bold text-ink-900">AI Mock Interview</h1>
        <p className="text-sm text-ink-500 mt-1">Practice with AI-assisted feedback (rule-based). Not a real interviewer, no hiring guarantee.</p>
      </div>

      {!session && (
        <div className="surface p-5 space-y-4">
          <Input label="Role" value={role} onChange={(e) => setRole(e.target.value)} />
          <div className="grid gap-3 sm:grid-cols-2">
            <Select label="Type" value={category} onChange={(e) => setCategory(e.target.value)}
              options={[{ value: 'technical', label: 'Technical' }, { value: 'hr', label: 'HR' }, { value: 'behavioral', label: 'Behavioral' }]} />
            <Select label="Level" value={level} onChange={(e) => setLevel(e.target.value)}
              options={[{ value: 'fresher', label: 'Fresher / Intern' }, { value: 'junior', label: 'Junior' }, { value: 'mid', label: 'Mid-level' }]} />
          </div>
          <Button onClick={start} isLoading={busy}>Start mock interview (5 questions)</Button>
        </div>
      )}

      {session && !result && (
        <div className="surface p-5 space-y-4">
          <div className="flex items-center justify-between text-xs text-ink-500">
            <span>Question {index + 1} of {session.questions.length} · {session.role}</span>
            <span className="inline-flex items-center gap-1"><Timer className="w-3.5 h-3.5" /> {mm}:{ss}</span>
          </div>
          <div className="h-2 rounded-full bg-ink-100">
            <div className="h-2 rounded-full bg-brand-600" style={{ width: `${(index / session.questions.length) * 100}%` }} />
          </div>
          <p className="text-lg font-semibold text-ink-900">{session.questions[index].question}</p>
          <TextArea label="Your answer" rows={6} value={current} onChange={(e) => setCurrent(e.target.value)}
            placeholder="Answer with an example: situation, your action, result…" />
          <div className="flex flex-wrap gap-2">
            <Button onClick={next} isLoading={busy} disabled={!current.trim()}>
              {index + 1 === session.questions.length ? 'Finish & get report' : 'Next question'}
            </Button>
            <Button variant="secondary" onClick={toggleMic}>
              {listening ? <><MicOff className="w-4 h-4 mr-1" /> Stop mic</> : <><Mic className="w-4 h-4 mr-1" /> Speak answer</>}
            </Button>
            {!speechSupported && <span className="text-xs text-ink-400 self-center">Mic not supported here — typing works.</span>}
          </div>
        </div>
      )}

      {result && (
        <div className="space-y-4">
          <div className="surface p-6 text-center">
            <p className="text-5xl font-display font-bold text-brand-700">{result.overall}</p>
            <p className="text-xs text-ink-500">overall score / 100 · time {mm}:{ss}</p>
          </div>
          {result.perAnswer.map((a, i) => (
            <div key={i} className="surface p-5 space-y-2">
              <p className="font-semibold text-ink-900">{i + 1}. {a.question} <span className="text-brand-700">· {a.score}/100</span></p>
              <p className="text-sm text-ink-600 whitespace-pre-wrap">{a.answer}</p>
              <ul className="list-disc pl-5 text-sm text-emerald-700">{a.strengths.map((s) => <li key={s}>{s}</li>)}</ul>
              {a.missingPoints?.length > 0 && (
                <p className="text-sm text-amber-700">Missing points: {a.missingPoints.join(', ')}</p>
              )}
              <p className="text-xs text-ink-500">{a.betterStructure}</p>
            </div>
          ))}
          {history.length > 1 && <p className="text-xs text-ink-400">History: {history.map((h) => `${h.role} ${h.overall}`).join(' · ')}</p>}
          <Button onClick={() => { setSession(null); setResult(null); }}>Practice again</Button>
        </div>
      )}
    </div>
  );
}
