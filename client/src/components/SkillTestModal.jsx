import { useEffect, useRef, useState } from 'react';
import toast from 'react-hot-toast';
import { ShieldCheck, Timer, AlertTriangle } from 'lucide-react';
import Modal from './ui/Modal';
import Button from './ui/Button';
import { profileService } from '../services/profileService';
import { getErrorMessage } from '../utils/axiosInstance';

export default function SkillTestModal({ skillName, isOpen, onClose, onDone }) {
  const [session, setSession] = useState(null);
  const [question, setQuestion] = useState(null);
  const [qNum, setQNum] = useState(1);
  const [total, setTotal] = useState(10);
  const [selected, setSelected] = useState(null);
  const [result, setResult] = useState(null);
  const [busy, setBusy] = useState(false);
  const [secondsLeft, setSecondsLeft] = useState(0);
  const tabSwitches = useRef(0);
  const [tabCount, setTabCount] = useState(0);

  useEffect(() => {
    if (!isOpen) { setSession(null); setQuestion(null); setResult(null); setSelected(null); tabSwitches.current = 0; setTabCount(0); }
  }, [isOpen]);

  useEffect(() => {
    if (!session || result) return undefined;
    const onVis = () => { if (document.hidden) { tabSwitches.current += 1; setTabCount(tabSwitches.current); toast.error('Tab switch recorded. Please stay on the test.'); } };
    document.addEventListener('visibilitychange', onVis);
    const t = setInterval(() => setSecondsLeft((s) => Math.max(0, s - 1)), 1000);
    return () => { document.removeEventListener('visibilitychange', onVis); clearInterval(t); };
  }, [session, result]);

  const start = async () => {
    setBusy(true);
    try {
      const d = await profileService.startSkillTest({ skillName, minutes: 10 });
      setSession(d.sessionId); setQuestion(d.question); setQNum(d.questionNumber); setTotal(d.totalQuestions);
      setSecondsLeft(10 * 60); setResult(null); setSelected(null);
      if (d.generic) toast('General skill test (no specific bank for this skill yet).');
    } catch (e) { toast.error(getErrorMessage(e)); } finally { setBusy(false); }
  };

  const submit = async () => {
    if (selected === null) return toast.error('Choose an answer.');
    setBusy(true);
    try {
      const d = await profileService.answerSkillTest({ sessionId: session, answerIndex: selected, tabSwitches: tabSwitches.current });
      setSelected(null);
      if (d.done) { setResult(d); setQuestion(null); onDone?.(); }
      else { setQuestion(d.question); setQNum(d.questionNumber); setTotal(d.totalQuestions); }
    } catch (e) { toast.error(getErrorMessage(e)); } finally { setBusy(false); }
  };

  const mm = String(Math.floor(secondsLeft / 60)).padStart(2, '0');
  const ss = String(secondsLeft % 60).padStart(2, '0');

  return (
    <Modal isOpen={isOpen} onClose={onClose} title={`Verify skill: ${skillName || ''}`}>
      {!session && !result && (
        <div className="space-y-4">
          <p className="text-sm text-ink-600">Adaptive test: starts easy, correct answers get harder. Pass with 70%+ to earn a <strong>Verified Skill</strong> badge with your level. Questions are shuffled and different for everyone.</p>
          <div className="rounded-full border border-brand-600 bg-brand-50 px-3 py-2 text-center text-sm font-medium text-ink-900">10 questions · 10 minutes</div>
          <p className="text-xs text-ink-500">Same for everyone. If you skip for now, this skill stays Unverified — you can verify it anytime later with the Verify button.</p>
          <p className="text-xs text-ink-500 flex items-center gap-1"><AlertTriangle className="w-3.5 h-3.5" /> One question at a time, no going back. Tab switches are counted. Retake cooldown: 24 hours.</p>
          <div className="flex gap-2">
            <Button className="flex-1" isLoading={busy} onClick={start}>Give test now</Button>
            <Button className="flex-1" variant="secondary" onClick={onClose}>Skip for now</Button>
          </div>
        </div>
      )}
      {session && question && (
        <div className="space-y-4">
          <div className="flex items-center justify-between text-xs text-ink-500">
            <span>Question {qNum} of {total} · {question.difficulty}</span>
            <span className="flex items-center gap-1"><Timer className="w-3.5 h-3.5" /> {mm}:{ss}{tabCount > 0 ? ` · tab switches: ${tabCount}` : ''}</span>
          </div>
          <div className="h-1.5 rounded-full bg-cream-200"><div className="h-full rounded-full bg-brand-600" style={{ width: `${(qNum / total) * 100}%` }} /></div>
          <p className="font-medium text-ink-900">{question.question}</p>
          <div className="space-y-2">
            {question.options.map((opt, i) => (
              <button key={i} onClick={() => setSelected(i)} className={`w-full text-left rounded-xl border px-3 py-2.5 text-sm ${selected === i ? 'border-brand-600 bg-brand-50 text-ink-900' : 'border-cream-300 text-ink-700'}`}>{opt}</button>
            ))}
          </div>
          <Button className="w-full" isLoading={busy} onClick={submit}>{qNum >= total ? 'Submit & finish' : 'Submit answer'}</Button>
        </div>
      )}
      {result && (
        <div className="space-y-3 text-center">
          {result.passed ? <ShieldCheck className="w-12 h-12 mx-auto text-brand-600" /> : <AlertTriangle className="w-12 h-12 mx-auto text-amber-600" />}
          <p className="text-lg font-semibold text-ink-900">{result.score}% · {result.level}</p>
          <p className="text-sm text-ink-600">{result.message}</p>
          {result.tabSwitches > 0 && <p className="text-xs text-ink-500">Tab switches recorded: {result.tabSwitches}</p>}
          <Button className="w-full" onClick={onClose}>Done</Button>
        </div>
      )}
    </Modal>
  );
}
