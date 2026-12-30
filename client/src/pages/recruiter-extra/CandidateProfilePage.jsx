import { useCallback, useEffect, useState } from 'react';
import { openResume } from '../../utils/resumeDownload';
import { Link, useNavigate, useParams } from 'react-router-dom';
import toast from 'react-hot-toast';
import {
  ArrowLeft, MapPin, Briefcase, GraduationCap, FileText, MessageSquare,
  SendHorizonal, AlertCircle, Globe, FolderGit2, Award,
} from 'lucide-react';
import { recruiterExtraService } from '../../services/recruiterExtraService';
import { messageService } from '../../services/messageService';
import { getErrorMessage } from '../../utils/axiosInstance';
import { useAuth } from '../../context/AuthContext';
import Button from '../../components/ui/Button';
import Avatar from '../../components/ui/Avatar';
import Badge from '../../components/ui/Badge';
import Modal from '../../components/ui/Modal';
import TextArea from '../../components/ui/TextArea';
import EmptyState from '../../components/ui/EmptyState';
import { SkeletonList } from '../../components/ui/Skeleton';
import { formatDate, formatLocation } from '../../utils/formatters';
import { SKILL_LEVEL_LABELS } from '../../utils/constants';

export default function CandidateProfilePage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();
  const [candidate, setCandidate] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState('');
  const [inviteOpen, setInviteOpen] = useState(false);
  const [inviteText, setInviteText] = useState('');
  const [sending, setSending] = useState(false);

  const load = useCallback(async () => {
    setIsLoading(true); setError('');
    try {
      const d = await recruiterExtraService.getCandidate(id);
      setCandidate(d?.candidate || d);
    } catch (err) { setError(getErrorMessage(err, 'Could not load this candidate.')); }
    finally { setIsLoading(false); }
  }, [id]);
  useEffect(() => { load(); }, [load]);

  if (isLoading) return <SkeletonList count={3} />;
  if (error || !candidate) {
    return <EmptyState icon={AlertCircle} title="Candidate not available" description={error || 'This profile could not be found.'}
      action={<Link to="/recruiter/candidates"><Button>Back to talent pool</Button></Link>} />;
  }

  const c = candidate;
  const name = c.fullName || c.name || c.user?.fullName || c.email || 'Candidate';
  const candidateUserId = c.userId || c.user?.id || c.id;
  const resumeUrl = c.resumeUrl || c.defaultResume?.url || c.resumes?.find((r) => r.isDefault)?.url || c.resumes?.[0]?.url;
  const exp = c.yearsOfExperience ?? c.totalExperience ?? c.experienceYears;
  const experiences = c.experiences || [];
  const educations = c.educations || c.education || [];
  const projects = c.projects || [];
  const certifications = c.certifications || [];

  const openInvite = () => {
    const first = name.split(' ')[0];
    setInviteText(
      `Hi ${first}, I found your profile on Rozvia and I think you could be a great fit for a role we are hiring for. ` +
      `Would you be open to applying? Happy to share the job details here. — ${user?.email || 'Recruiting team'}`
    );
    setInviteOpen(true);
  };

  const sendInvite = async () => {
    if (!inviteText.trim()) { toast.error('Write a message first.'); return; }
    setSending(true);
    try {
      await messageService.sendMessage(candidateUserId, inviteText.trim());
      toast.success('Invite sent as a message.');
      setInviteOpen(false);
      navigate(`/recruiter/messages?userId=${candidateUserId}`);
    } catch (err) { toast.error(getErrorMessage(err, 'Could not send the invite.')); }
    finally { setSending(false); }
  };

  const range = (item) =>
    [item.startDate ? formatDate(item.startDate, { month: 'short', year: 'numeric' }) : null,
     item.isCurrent || item.current ? 'Present' : item.endDate ? formatDate(item.endDate, { month: 'short', year: 'numeric' }) : null]
      .filter(Boolean).join(' – ');

  return (
    <div className="space-y-6">
      <Link to="/recruiter/candidates" className="inline-flex items-center gap-1.5 text-sm font-medium text-ink-600 hover:text-forest-700">
        <ArrowLeft className="w-4 h-4" /> Talent pool
      </Link>

      <div className="surface p-6">
        <div className="flex flex-wrap items-start gap-5">
          <Avatar src={c.avatarUrl || c.avatar} name={name} size="xl" />
          <div className="min-w-0 flex-1">
            <h1 className="text-2xl font-display font-bold text-ink-900">{name}</h1>
            <p className="text-ink-500 mt-0.5">{c.headline || c.currentRole || 'No headline set'}</p>
            <div className="flex flex-wrap gap-x-4 gap-y-1 mt-2 text-sm text-ink-500">
              {c.location && <span className="inline-flex items-center gap-1.5"><MapPin className="w-3.5 h-3.5" />{formatLocation(c.location)}</span>}
              {exp != null && <span className="inline-flex items-center gap-1.5"><Briefcase className="w-3.5 h-3.5" />{exp} years experience</span>}
              {(c.website || c.portfolioUrl) && (
                <a href={c.website || c.portfolioUrl} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1.5 text-forest-700 hover:underline">
                  <Globe className="w-3.5 h-3.5" /> Portfolio
                </a>
              )}
            </div>
            {c.summary || c.about ? <p className="text-sm text-ink-600 mt-3 max-w-2xl whitespace-pre-wrap">{c.summary || c.about}</p> : null}
          </div>
          <div className="flex flex-col gap-2 shrink-0">
            <Button icon={MessageSquare} onClick={() => navigate(`/recruiter/messages?userId=${candidateUserId}`)}>Message</Button>
            <Button variant="secondary" icon={SendHorizonal} onClick={openInvite}>Invite to apply</Button>
            {resumeUrl && (
              <button type="button" onClick={() => openResume(resumeUrl)}
                className="inline-flex items-center justify-center gap-2 rounded-2xl border border-ink-200 px-4 py-2.5 text-sm font-medium text-ink-700 hover:bg-cream-50">
                <FileText className="w-4 h-4" /> View resume
              </button>
            )}
          </div>
        </div>
      </div>

      {c.skills?.length > 0 && (
        <section className="surface p-6">
          <h2 className="font-display font-semibold text-lg text-ink-900 mb-3">Skills</h2>
          <div className="flex flex-wrap gap-1.5">
            {c.skills.map((s, i) => (
              <Badge key={s?.id || i}>
                {s?.skill?.name || s?.name || s}{s?.level ? ` · ${SKILL_LEVEL_LABELS[s.level] || s.level}` : ''}
              </Badge>
            ))}
          </div>
        </section>
      )}

      {experiences.length > 0 && (
        <section className="surface p-6">
          <h2 className="font-display font-semibold text-lg text-ink-900 mb-4 inline-flex items-center gap-2">
            <Briefcase className="w-4 h-4" /> Experience
          </h2>
          <ul className="space-y-4">
            {experiences.map((e, i) => (
              <li key={e.id || i} className="border-l-2 border-forest-200 pl-4">
                <p className="font-medium text-ink-900">{e.title}{e.company ? ` · ${e.company}` : ''}</p>
                <p className="text-xs text-ink-400 mt-0.5">{range(e)}</p>
                {e.description && <p className="text-sm text-ink-500 mt-1 whitespace-pre-wrap">{e.description}</p>}
              </li>
            ))}
          </ul>
        </section>
      )}

      {educations.length > 0 && (
        <section className="surface p-6">
          <h2 className="font-display font-semibold text-lg text-ink-900 mb-4 inline-flex items-center gap-2">
            <GraduationCap className="w-4 h-4" /> Education
          </h2>
          <ul className="space-y-4">
            {educations.map((e, i) => (
              <li key={e.id || i} className="border-l-2 border-peach-300 pl-4">
                <p className="font-medium text-ink-900">
                  {[e.degree, e.fieldOfStudy || e.field].filter(Boolean).join(', ') || e.institution || e.school}
                </p>
                <p className="text-sm text-ink-500">{e.institution || e.school}</p>
                <p className="text-xs text-ink-400 mt-0.5">{range(e) || (e.graduationYear ? `Class of ${e.graduationYear}` : '')}</p>
              </li>
            ))}
          </ul>
        </section>
      )}

      {projects.length > 0 && (
        <section className="surface p-6">
          <h2 className="font-display font-semibold text-lg text-ink-900 mb-4 inline-flex items-center gap-2">
            <FolderGit2 className="w-4 h-4" /> Projects
          </h2>
          <div className="grid gap-4 sm:grid-cols-2">
            {projects.map((p, i) => (
              <div key={p.id || i} className="rounded-2xl border border-cream-200 p-4">
                <p className="font-medium text-ink-900">{p.title || p.name}</p>
                {p.description && <p className="text-sm text-ink-500 mt-1">{p.description}</p>}
                {(p.url || p.link || p.githubUrl) && (
                  <a href={p.url || p.link || p.githubUrl} target="_blank" rel="noreferrer" className="text-sm text-forest-700 hover:underline mt-2 inline-block">View project</a>
                )}
              </div>
            ))}
          </div>
        </section>
      )}

      {certifications.length > 0 && (
        <section className="surface p-6">
          <h2 className="font-display font-semibold text-lg text-ink-900 mb-3 inline-flex items-center gap-2">
            <Award className="w-4 h-4" /> Certifications
          </h2>
          <ul className="space-y-2 text-sm">
            {certifications.map((cert, i) => (
              <li key={cert.id || i} className="text-ink-700">
                <span className="font-medium text-ink-900">{cert.name || cert.title}</span>
                {cert.issuer ? ` · ${cert.issuer}` : ''}{cert.issuedAt || cert.issueDate ? ` · ${formatDate(cert.issuedAt || cert.issueDate)}` : ''}
              </li>
            ))}
          </ul>
        </section>
      )}

      <Modal isOpen={inviteOpen} onClose={() => setInviteOpen(false)} title={`Invite ${name.split(' ')[0]} to apply`} maxWidth="max-w-xl">
        <div className="space-y-4">
          <p className="text-sm text-ink-500">This sends a direct message to the candidate. Edit it before sending.</p>
          <TextArea label="Message" rows={6} value={inviteText} onChange={(e) => setInviteText(e.target.value)} />
          <div className="flex justify-end gap-2">
            <Button variant="secondary" onClick={() => setInviteOpen(false)}>Cancel</Button>
            <Button icon={SendHorizonal} isLoading={sending} onClick={sendInvite}>Send invite</Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
