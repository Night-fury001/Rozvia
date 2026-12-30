import { useCallback, useEffect, useRef, useState } from 'react';
import toast from 'react-hot-toast';
import { FileText, Upload, Trash2, Star, ExternalLink, AlertCircle } from 'lucide-react';
import { candidateExtraService } from '../../services/candidateExtraService';
import { getErrorMessage } from '../../utils/axiosInstance';
import Button from '../../components/ui/Button';
import Badge from '../../components/ui/Badge';
import EmptyState from '../../components/ui/EmptyState';
import { SkeletonList } from '../../components/ui/Skeleton';
import { formatDate } from '../../utils/formatters';

const asList = (d) => d?.resumes || d?.items || (Array.isArray(d) ? d : []);

export default function ResumesPage() {
  const [resumes, setResumes] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState('');
  const [uploading, setUploading] = useState(false);
  const [busyId, setBusyId] = useState(null);
  const fileRef = useRef(null);

  const load = useCallback(async () => {
    setIsLoading(true); setError('');
    try { setResumes(asList(await candidateExtraService.getResumes())); }
    catch (err) { setError(getErrorMessage(err, 'Could not load your resumes.')); }
    finally { setIsLoading(false); }
  }, []);
  useEffect(() => { load(); }, [load]);

  const onFiles = async (e) => {
    const files = Array.from(e.target.files || []);
    if (!files.length) return;
    setUploading(true);
    let ok = 0;
    for (const file of files) {
      try { await candidateExtraService.uploadResume(file); ok += 1; }
      catch (err) { toast.error(`${file.name}: ${getErrorMessage(err, 'Upload failed.')}`); }
    }
    if (ok) toast.success(ok === 1 ? 'Resume uploaded.' : `${ok} resumes uploaded.`);
    setUploading(false);
    if (fileRef.current) fileRef.current.value = '';
    load();
  };

  const setDefault = async (r) => {
    setBusyId(r.id);
    try {
      await candidateExtraService.setDefaultResume(r.id);
      setResumes((p) => p.map((x) => ({ ...x, isDefault: x.id === r.id })));
      toast.success('Default resume updated.');
    } catch (err) { toast.error(getErrorMessage(err)); }
    finally { setBusyId(null); }
  };

  const remove = async (r) => {
    if (!window.confirm(`Delete "${r.fileName || r.name || 'this resume'}"? This cannot be undone.`)) return;
    setBusyId(r.id);
    try {
      await candidateExtraService.deleteResume(r.id);
      setResumes((p) => p.filter((x) => x.id !== r.id));
      toast.success('Resume deleted.');
    } catch (err) { toast.error(getErrorMessage(err)); }
    finally { setBusyId(null); }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-display font-bold text-ink-900">My resumes</h1>
          <p className="text-sm text-ink-500 mt-1">Keep a few versions and choose which one recruiters see by default.</p>
        </div>
        <Button icon={Upload} isLoading={uploading} onClick={() => fileRef.current?.click()}>
          Upload resume
        </Button>
        <input ref={fileRef} type="file" accept=".pdf,.doc,.docx" multiple hidden onChange={onFiles} />
      </div>

      {isLoading ? <SkeletonList count={3} />
        : error ? (
          <EmptyState icon={AlertCircle} title="Could not load resumes" description={error}
            action={<Button onClick={load}>Try again</Button>} />
        ) : resumes.length === 0 ? (
          <EmptyState icon={FileText} title="No resumes yet"
            description="Upload a PDF or Word resume. You can keep several versions for different roles."
            action={<Button icon={Upload} isLoading={uploading} onClick={() => fileRef.current?.click()}>Upload your first resume</Button>} />
        ) : (
          <div className="grid gap-4 sm:grid-cols-2">
            {resumes.map((r) => {
              const score = r.atsScore ?? r.score ?? r.analysis?.atsScore;
              const url = r.url || r.fileUrl || r.resumeUrl;
              return (
                <div key={r.id} className="surface p-5 space-y-3">
                  <div className="flex items-start gap-3">
                    <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-forest-50 text-forest-600">
                      <FileText className="w-5 h-5" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="font-semibold text-ink-900 truncate">{r.fileName || r.name || r.title || 'Resume'}</p>
                      <p className="text-xs text-ink-400 mt-0.5">
                        {r.createdAt ? `Uploaded ${formatDate(r.createdAt)}` : ''}
                        {r.fileSize ? ` · ${(r.fileSize / 1024).toFixed(0)} KB` : ''}
                      </p>
                    </div>
                    {r.isDefault && <Badge variant="emerald">Default</Badge>}
                  </div>
                  <p className="text-sm text-ink-500">
                    {score != null
                      ? <>ATS score: <span className="font-semibold text-ink-900">{Math.round(score)}%</span></>
                      : 'No ATS score for this file yet — scores appear only when an analysis has run on it.'}
                  </p>
                  <div className="flex flex-wrap gap-2 pt-1">
                    {url && (
                      <a href={url} target="_blank" rel="noreferrer"
                        className="inline-flex items-center gap-1.5 rounded-xl border border-ink-200 px-3 py-1.5 text-sm font-medium text-ink-700 hover:bg-cream-50">
                        <ExternalLink className="w-3.5 h-3.5" /> View
                      </a>
                    )}
                    {!r.isDefault && (
                      <Button size="sm" variant="secondary" icon={Star} isLoading={busyId === r.id} onClick={() => setDefault(r)}>
                        Make default
                      </Button>
                    )}
                    <Button size="sm" variant="ghost" icon={Trash2} isLoading={busyId === r.id}
                      className="text-rose-600 hover:bg-rose-50" onClick={() => remove(r)}>Delete</Button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
    </div>
  );
}
