import { useEffect, useRef, useState } from 'react';
import { useForm, Controller } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useNavigate, useParams, Link } from 'react-router-dom';
import toast from 'react-hot-toast';
import { motion } from 'framer-motion';
import { ArrowLeft, X, Plus, Search } from 'lucide-react';
import { recruiterJobService } from '../../services/recruiterJobService';
import { companyService } from '../../services/companyService';
import { taxonomyService } from '../../services/taxonomyService';
import { getErrorMessage } from '../../utils/axiosInstance';
import { jobFormSchema } from '../../utils/schemas';
import Card from '../../components/ui/Card';
import Input from '../../components/ui/Input';
import TextArea from '../../components/ui/TextArea';
import Select from '../../components/ui/Select';
import Button from '../../components/ui/Button';
import { SkeletonCard } from '../../components/ui/Skeleton';
import { EMPLOYMENT_TYPE_OPTIONS, WORK_MODE_OPTIONS, EXPERIENCE_LEVEL_OPTIONS } from '../../utils/constants';

function toDateInputValue(dateString) {
  if (!dateString) return '';
  return new Date(dateString).toISOString().slice(0, 10);
}

// ── Company field ─────────────────────────────────────────────────────────────
// companyNameRef: a React ref on the parent — we write directly to ref.current
// so the value is always readable at submit time, bypassing Zod stripping.
function CompanyField({ companies, register, errors, setValue, companyNameRef }) {
  const [mode, setMode] = useState(companies.length === 0 ? 'new' : 'select');
  const [newName, setNewName] = useState('');

  useEffect(() => {
    if (mode === 'new') {
      setValue('companyId', '__new__');
    }
  }, [mode, setValue]);

  const handleNameChange = (e) => {
    setNewName(e.target.value);
    companyNameRef.current = e.target.value; // store directly in ref — bypasses Zod
  };

  if (mode === 'new') {
    return (
      <div>
        <label className="block text-sm font-medium text-ink-700 mb-1.5">
          Company name <span className="text-rose-500">*</span>
        </label>
        <div className="flex gap-2">
          <input
            value={newName}
            onChange={handleNameChange}
            placeholder="e.g. Bharat Tech"
            className="flex-1 rounded-2xl border border-cream-200 bg-cream-50 px-4 py-2.5 text-sm focus:outline-none focus:border-forest-400 transition-colors"
          />
          {companies.length > 0 && (
            <button type="button"
              onClick={() => {
                setMode('select');
                setValue('companyId', '');
                companyNameRef.current = '';
              }}
              className="shrink-0 rounded-2xl border border-cream-300 px-4 py-2 text-xs font-medium text-ink-600 hover:bg-cream-100 transition-colors">
              Pick existing
            </button>
          )}
        </div>
        <p className="text-xs text-ink-400 mt-1.5">
          A company profile will be created automatically with this name.
        </p>
      </div>
    );
  }

  return (
    <div>
      <label className="block text-sm font-medium text-ink-700 mb-1.5">
        Company <span className="text-rose-500">*</span>
      </label>
      <select
        {...register('companyId')}
        className="w-full rounded-2xl border border-cream-200 bg-cream-50 px-4 py-2.5 text-sm focus:outline-none focus:border-forest-400 transition-colors"
      >
        <option value="">Select a company…</option>
        {companies.map(c => (
          <option key={c.id} value={c.id}>{c.name}</option>
        ))}
      </select>
      {errors.companyId && (
        <p className="text-xs text-rose-500 mt-1">{errors.companyId.message}</p>
      )}
      <button type="button"
        onClick={() => { setMode('new'); companyNameRef.current = ''; }}
        className="mt-1.5 inline-flex items-center gap-1 text-xs font-medium text-forest-600 hover:text-forest-700">
        <Plus className="w-3.5 h-3.5" />
        Create a new company instead
      </button>
    </div>
  );
}

// ── Skills picker ─────────────────────────────────────────────────────────────
function SkillsPicker({ skillCatalog, setSkillCatalog, selectedSkillIds, setValue }) {
  const [query, setQuery] = useState('');
  const [customInput, setCustomInput] = useState('');
  const [isCreating, setIsCreating] = useState(false);
  const inputRef = useRef(null);

  const filteredCatalog = query.trim()
    ? skillCatalog.filter(s => s.name.toLowerCase().includes(query.toLowerCase()))
    : skillCatalog;

  const toggle = (skillId) => {
    if (selectedSkillIds.includes(skillId)) {
      setValue('skillIds', selectedSkillIds.filter(s => s !== skillId));
    } else if (selectedSkillIds.length < 30) {
      setValue('skillIds', [...selectedSkillIds, skillId]);
    }
  };

  const addCustomSkill = async () => {
    const name = customInput.trim();
    if (!name) return;
    setIsCreating(true);
    try {
      const { skill } = await taxonomyService.createSkill(name);
      setSkillCatalog(prev => {
        if (prev.find(s => s.id === skill.id)) return prev;
        return [...prev, skill];
      });
      if (!selectedSkillIds.includes(skill.id)) {
        setValue('skillIds', [...selectedSkillIds, skill.id]);
      }
      setCustomInput('');
      toast.success(`"${skill.name}" added.`);
    } catch (err) {
      toast.error(getErrorMessage(err, 'Could not add skill.'));
    } finally {
      setIsCreating(false);
    }
  };

  const selectedSkills = skillCatalog.filter(s => selectedSkillIds.includes(s.id));

  return (
    <div>
      <p className="text-sm font-medium text-ink-700 mb-3">Required skills</p>

      {selectedSkills.length > 0 && (
        <div className="flex flex-wrap gap-2 mb-3 pb-3 border-b border-cream-100">
          {selectedSkills.map(skill => (
            <span key={skill.id}
              className="inline-flex items-center gap-1 rounded-full px-3 py-1.5 text-xs font-semibold text-white"
              style={{ background: '#2f5d33' }}>
              {skill.name}
              <button type="button" onClick={() => toggle(skill.id)} className="ml-0.5 hover:opacity-70">
                <X className="w-3 h-3" />
              </button>
            </span>
          ))}
          <span className="text-xs text-ink-400 self-center">{selectedSkills.length} selected</span>
        </div>
      )}

      <div className="flex gap-2 mb-3">
        <div className="relative flex-1">
          <Plus className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-ink-400" />
          <input
            ref={inputRef}
            value={customInput}
            onChange={e => setCustomInput(e.target.value)}
            onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); addCustomSkill(); } }}
            placeholder="Type a custom skill and press Enter…"
            className="w-full rounded-full border border-dashed border-cream-300 bg-cream-50 pl-8 pr-4 py-2 text-sm focus:outline-none focus:border-forest-400 transition-colors"
          />
        </div>
        <button type="button" onClick={addCustomSkill}
          disabled={isCreating || !customInput.trim()}
          className="shrink-0 rounded-full px-4 py-2 text-xs font-semibold text-white disabled:opacity-50 transition-colors"
          style={{ background: '#2f5d33' }}>
          {isCreating ? '…' : 'Add'}
        </button>
      </div>

      <div className="relative mb-2">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-ink-400" />
        <input
          value={query}
          onChange={e => setQuery(e.target.value)}
          placeholder="Search catalog…"
          className="w-full rounded-full border border-cream-200 bg-cream-50 pl-8 pr-4 py-2 text-sm focus:outline-none focus:border-forest-400 transition-colors"
        />
      </div>

      <div className="flex flex-wrap gap-2 max-h-48 overflow-y-auto pr-1">
        {filteredCatalog.map(skill => {
          const active = selectedSkillIds.includes(skill.id);
          return (
            <button type="button" key={skill.id} onClick={() => toggle(skill.id)}
              className={`rounded-full border px-3 py-1.5 text-xs font-medium transition-colors ${
                active
                  ? 'bg-forest-500 border-forest-500 text-white'
                  : 'bg-[#fffaf0] border-cream-200 text-ink-600 hover:border-forest-400 hover:text-forest-600'
              }`}>
              {skill.name}
              {active && <X className="w-3 h-3 inline ml-1" />}
            </button>
          );
        })}
        {filteredCatalog.length === 0 && query && (
          <p className="text-xs text-ink-400 py-2">
            No matches — press Add above to create &quot;{query}&quot; as a new skill.
          </p>
        )}
      </div>
    </div>
  );
}

// ── Main page ─────────────────────────────────────────────────────────────────
export default function JobFormPage() {
  const { id } = useParams();
  const isEdit = Boolean(id);
  const navigate = useNavigate();

  const [companies,    setCompanies]    = useState([]);
  const [categories,   setCategories]   = useState([]);
  const [locations,    setLocations]    = useState([]);
  const [skillCatalog, setSkillCatalog] = useState([]);
  const [isLoading,    setIsLoading]    = useState(isEdit);
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Stores the typed company name outside react-hook-form so Zod cannot strip it
  const companyNameRef = useRef('');

  const { register, handleSubmit, control, reset, watch, setValue, formState: { errors } } = useForm({
    resolver: zodResolver(jobFormSchema),
    defaultValues: {
      companyId: '', title: '',
      description: '', requirements: '', responsibilities: '', benefits: '',
      categoryId: '', locationId: '',
      jobType: 'FULL_TIME', workMode: 'ONSITE', experienceLevel: 'MID',
      salaryMin: '', salaryMax: '', currency: 'USD',
      vacancies: 1, applicationDeadline: '', skillIds: [],
    },
  });

  const selectedSkillIds = watch('skillIds') || [];

  useEffect(() => {
    Promise.all([
      companyService.getMyCompanies(),
      taxonomyService.getCategories(),
      taxonomyService.getSkills(),
      taxonomyService.getLocations(),
    ]).then(([compData, catData, skillData, locData]) => {
      setCompanies(compData.companies);
      setCategories(catData.categories);
      setSkillCatalog(skillData.skills);
      setLocations(locData.locations);
    }).catch(() => {});
  }, []);

  useEffect(() => {
    if (!isEdit) return;
    let cancelled = false;
    async function loadJob() {
      try {
        const { job } = await recruiterJobService.getJobById(id);
        if (cancelled) return;
        reset({
          companyId: job.companyId,
          title: job.title,
          description: job.description,
          requirements: job.requirements,
          responsibilities: job.responsibilities || '',
          benefits: job.benefits || '',
          categoryId: job.categoryId,
          locationId: job.locationId,
          jobType: job.jobType,
          workMode: job.workMode,
          experienceLevel: job.experienceLevel,
          salaryMin: job.salaryMin ?? '',
          salaryMax: job.salaryMax ?? '',
          currency: job.currency,
          vacancies: job.vacancies,
          applicationDeadline: toDateInputValue(job.applicationDeadline),
          skillIds: (job.requiredSkills || []).map(rs => rs.skill.id),
        });
      } catch (err) {
        toast.error(getErrorMessage(err, 'Could not load this job.'));
        navigate('/recruiter/jobs');
      } finally {
        if (!cancelled) setIsLoading(false);
      }
    }
    loadJob();
    return () => { cancelled = true; };
  }, [id, isEdit, reset, navigate]);

  const performSubmit = async (data, explicitStatus) => {
    setIsSubmitting(true);
    try {
      let companyId = data.companyId;

      if (companyId === '__new__') {
        // Read from ref — not from react-hook-form data (Zod strips unknown fields)
        const newName = companyNameRef.current.trim();
        if (!newName) {
          toast.error('Please enter a company name.');
          setIsSubmitting(false);
          return;
        }
        const created = await companyService.createCompany({ name: newName });
        companyId = created.company.id;
        setCompanies(prev => [...prev, created.company]);
      }

      const payload = {
        ...data,
        companyId,
        salaryMin: data.salaryMin === '' ? undefined : Number(data.salaryMin),
        salaryMax: data.salaryMax === '' ? undefined : Number(data.salaryMax),
        vacancies: Number(data.vacancies),
        applicationDeadline: data.applicationDeadline || undefined,
      };
      if (!isEdit && explicitStatus) payload.status = explicitStatus;

      if (isEdit) {
        await recruiterJobService.updateJob(id, payload);
        toast.success('Job updated.');
      } else {
        await recruiterJobService.createJob(payload);
        toast.success(explicitStatus === 'OPEN' ? 'Job published!' : 'Job saved as draft.');
      }
      navigate('/recruiter/jobs');
    } catch (err) {
      toast.error(getErrorMessage(err, 'Could not save this job.'));
    } finally {
      setIsSubmitting(false);
    }
  };

  const saveDraft = handleSubmit(data => performSubmit(data, 'DRAFT'));
  const publish   = handleSubmit(data => performSubmit(data, 'OPEN'));
  const saveEdit  = handleSubmit(data => performSubmit(data));

  if (isLoading) return <SkeletonCard />;

  return (
    <div className="max-w-3xl mx-auto space-y-6">
      <Link to="/recruiter/jobs"
        className="inline-flex items-center gap-1.5 text-sm font-medium text-ink-500 hover:text-ink-800">
        <ArrowLeft className="w-4 h-4" /> Back to job postings
      </Link>

      <div>
        <h1 className="text-2xl font-display font-bold text-ink-900">
          {isEdit ? 'Edit job posting' : 'Post a new job'}
        </h1>
        <p className="text-sm text-ink-500 mt-1">
          Fields marked required help our AI match candidates accurately.
        </p>
      </div>

      <motion.form initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }}
        className="space-y-6" onSubmit={e => e.preventDefault()}>

        <Card animate={false} className="space-y-4">
          <CompanyField
            companies={companies}
            register={register}
            errors={errors}
            setValue={setValue}
            companyNameRef={companyNameRef}
          />
          <Input label="Job title" placeholder="e.g. Senior Full-Stack Engineer"
            error={errors.title?.message} {...register('title')} />
          <div className="grid grid-cols-2 gap-4">
            <Select label="Category"
              options={categories.map(c => ({ value: c.id, label: c.name }))}
              error={errors.categoryId?.message} {...register('categoryId')} />
            <Select label="Location"
              options={locations.map(l => ({ value: l.id, label: [l.city, l.country].filter(Boolean).join(', ') }))}
              error={errors.locationId?.message} {...register('locationId')} />
          </div>
          <div className="grid grid-cols-3 gap-4">
            <Select label="Job type" options={EMPLOYMENT_TYPE_OPTIONS}
              error={errors.jobType?.message} {...register('jobType')} />
            <Select label="Work mode" options={WORK_MODE_OPTIONS}
              error={errors.workMode?.message} {...register('workMode')} />
            <Select label="Experience" options={EXPERIENCE_LEVEL_OPTIONS}
              error={errors.experienceLevel?.message} {...register('experienceLevel')} />
          </div>
        </Card>

        <Card animate={false} className="space-y-4">
          <TextArea label="Description" rows={6}
            error={errors.description?.message} {...register('description')} />
          <TextArea label="Requirements" rows={4}
            error={errors.requirements?.message} {...register('requirements')} />
          <TextArea label="Responsibilities (optional)" rows={4}
            error={errors.responsibilities?.message} {...register('responsibilities')} />
          <TextArea label="Benefits (optional)" rows={3}
            error={errors.benefits?.message} {...register('benefits')} />
        </Card>

        <Card animate={false} className="space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <Input label="Salary min (optional)" type="number"
              error={errors.salaryMin?.message} {...register('salaryMin')} />
            <Input label="Salary max (optional)" type="number"
              error={errors.salaryMax?.message} {...register('salaryMax')} />
          </div>
          <div className="grid grid-cols-2 gap-4">
            <Input label="Vacancies" type="number" min={1}
              error={errors.vacancies?.message} {...register('vacancies')} />
            <Input label="Application deadline (optional)" type="date"
              error={errors.applicationDeadline?.message} {...register('applicationDeadline')} />
          </div>
        </Card>

        <Card animate={false}>
          <Controller
            name="skillIds"
            control={control}
            render={() => (
              <SkillsPicker
                skillCatalog={skillCatalog}
                setSkillCatalog={setSkillCatalog}
                selectedSkillIds={selectedSkillIds}
                setValue={setValue}
              />
            )}
          />
        </Card>

        <div className="flex items-center gap-3 justify-end">
          {!isEdit && (
            <Button type="button" variant="secondary" isLoading={isSubmitting} onClick={saveDraft}>
              Save as draft
            </Button>
          )}
          <Button type="button" isLoading={isSubmitting} onClick={isEdit ? saveEdit : publish}>
            {isEdit ? 'Save changes' : 'Publish job'}
          </Button>
        </div>
      </motion.form>
    </div>
  );
}
