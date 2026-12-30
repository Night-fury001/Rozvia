import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Search, Users, MapPin, Briefcase, AlertCircle } from 'lucide-react';
import { recruiterExtraService } from '../../services/recruiterExtraService';
import { taxonomyService } from '../../services/taxonomyService';
import { getErrorMessage } from '../../utils/axiosInstance';
import Button from '../../components/ui/Button';
import Select from '../../components/ui/Select';
import Avatar from '../../components/ui/Avatar';
import Badge from '../../components/ui/Badge';
import EmptyState from '../../components/ui/EmptyState';
import { SkeletonList } from '../../components/ui/Skeleton';
import { formatLocation } from '../../utils/formatters';

const nameOf = (c) => c.fullName || c.name || c.user?.fullName || c.email || c.user?.email || 'Candidate';
const skillName = (s) => s?.skill?.name || s?.name || s;

export default function CandidatesPage() {
  const [candidates, setCandidates] = useState([]);
  const [pagination, setPagination] = useState(null);
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const [skill, setSkill] = useState('');
  const [skills, setSkills] = useState([]);
  const [minExperience, setMinExperience] = useState('');
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    taxonomyService.getSkills()
      .then((d) => setSkills(d?.skills || (Array.isArray(d) ? d : [])))
      .catch(() => {});
  }, []);

  const load = useCallback(async () => {
    setIsLoading(true); setError('');
    try {
      const params = { page, limit: 24 };
      if (search.trim()) params.search = search.trim();
      if (skill) params.skill = skill;
      if (minExperience !== '') params.minExperience = Number(minExperience);
      const d = await recruiterExtraService.getCandidates(params);
      setCandidates(d?.candidates || (Array.isArray(d) ? d : []));
      setPagination(d?.pagination || null);
    } catch (err) { setError(getErrorMessage(err, 'Could not load candidates.')); }
    finally { setIsLoading(false); }
  }, [page, search, skill, minExperience]);

  useEffect(() => {
    const t = setTimeout(load, 300);
    return () => clearTimeout(t);
  }, [load]);

  const totalPages = pagination?.totalPages || pagination?.pages || 1;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-display font-bold text-ink-900">Talent pool</h1>
        <p className="text-sm text-ink-500 mt-1">Candidates who made their profile visible to recruiters.</p>
      </div>

      <div className="flex flex-wrap gap-3">
        <div className="relative flex-1 min-w-[220px] max-w-md">
          <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-ink-400" />
          <input value={search} onChange={(e) => { setSearch(e.target.value); setPage(1); }}
            placeholder="Search by name, headline or keyword…"
            className="w-full rounded-2xl border border-ink-200 bg-[#fffaf0] py-2.5 pl-10 pr-4 text-sm focus-ring" />
        </div>
        <Select placeholder="Any skill" containerClassName="w-48" value={skill}
          onChange={(e) => { setSkill(e.target.value); setPage(1); }}
          options={skills.map((s) => ({ value: s.name || s.id, label: s.name || s.id }))} />
        <Select placeholder="Any experience" containerClassName="w-48" value={minExperience}
          onChange={(e) => { setMinExperience(e.target.value); setPage(1); }}
          options={[0, 1, 2, 3, 5, 8].map((y) => ({ value: String(y), label: `${y}+ years` }))} />
      </div>

      {isLoading ? <SkeletonList count={4} />
        : error ? <EmptyState icon={AlertCircle} title="Could not load candidates" description={error} action={<Button onClick={load}>Try again</Button>} />
        : candidates.length === 0 ? (
          <EmptyState icon={Users} title="No candidates match"
            description="Try a broader search, or remove the skill and experience filters." />
        ) : (
          <>
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {candidates.map((c) => {
                const exp = c.yearsOfExperience ?? c.totalExperience ?? c.experienceYears;
                return (
                  <Link key={c.id} to={`/recruiter/candidates/${c.id}`}
                    className="surface p-5 block hover:border-forest-300 transition-colors">
                    <div className="flex items-center gap-3">
                      <Avatar src={c.avatarUrl || c.avatar} name={nameOf(c)} size="lg" />
                      <div className="min-w-0">
                        <p className="font-semibold text-ink-900 truncate">{nameOf(c)}</p>
                        <p className="text-sm text-ink-500 truncate">{c.headline || c.currentRole || 'No headline set'}</p>
                      </div>
                    </div>
                    <div className="mt-3 space-y-1 text-sm text-ink-500">
                      {c.location && <p className="inline-flex items-center gap-1.5"><MapPin className="w-3.5 h-3.5" />{formatLocation(c.location)}</p>}
                      {exp != null && <p className="flex items-center gap-1.5"><Briefcase className="w-3.5 h-3.5" />{exp} years experience</p>}
                    </div>
                    {c.skills?.length > 0 && (
                      <div className="mt-3 flex flex-wrap gap-1.5">
                        {c.skills.slice(0, 5).map((s, i) => <Badge key={s?.id || i}>{skillName(s)}</Badge>)}
                        {c.skills.length > 5 && <span className="text-xs text-ink-400 self-center">+{c.skills.length - 5} more</span>}
                      </div>
                    )}
                  </Link>
                );
              })}
            </div>
            {totalPages > 1 && (
              <div className="flex items-center justify-center gap-3">
                <Button size="sm" variant="secondary" disabled={page <= 1} onClick={() => setPage((p) => p - 1)}>Previous</Button>
                <span className="text-sm text-ink-500">Page {page} of {totalPages}</span>
                <Button size="sm" variant="secondary" disabled={page >= totalPages} onClick={() => setPage((p) => p + 1)}>Next</Button>
              </div>
            )}
          </>
        )}
    </div>
  );
}
