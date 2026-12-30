import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import toast from 'react-hot-toast';
import { Building2, AlertCircle } from 'lucide-react';
import { companyService } from '../../services/companyService';
import { taxonomyService } from '../../services/taxonomyService';
import { getErrorMessage } from '../../utils/axiosInstance';
import Button from '../../components/ui/Button';
import Input from '../../components/ui/Input';
import Select from '../../components/ui/Select';
import TextArea from '../../components/ui/TextArea';
import Avatar from '../../components/ui/Avatar';
import EmptyState from '../../components/ui/EmptyState';
import { SkeletonList } from '../../components/ui/Skeleton';

const listToText = (v) => (Array.isArray(v) ? v.join(', ') : v || '');
const textToList = (v) => v.split(',').map((s) => s.trim()).filter(Boolean);
const socialToText = (v) => {
  if (!v) return '';
  if (typeof v === 'string') return v;
  return Object.entries(v).map(([k, val]) => `${k}: ${val}`).join('\n');
};
const textToSocial = (v) => {
  const out = {};
  v.split('\n').map((l) => l.trim()).filter(Boolean).forEach((line) => {
    const idx = line.indexOf(':');
    if (idx > 0 && !line.slice(0, idx).includes('/')) out[line.slice(0, idx).trim().toLowerCase()] = line.slice(idx + 1).trim();
    else out[line.replace(/^https?:\/\//, '').split('.')[0]] = line;
  });
  return out;
};

export default function CompanyProfileEditPage() {
  const [companies, setCompanies] = useState([]);
  const [locations, setLocations] = useState([]);
  const [selectedId, setSelectedId] = useState('');
  const [form, setForm] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  const fillForm = (c) => setForm({
    name: c.name || '', website: c.website || '', description: c.description || '',
    industry: c.industry || '', size: c.size || '', foundedYear: c.foundedYear || '',
    headquartersId: c.headquartersId || c.headquarters?.id || '',
    culture: c.culture || '', techStack: listToText(c.techStack), perks: listToText(c.perks),
    socialLinks: socialToText(c.socialLinks),
    logo: c.logo || c.logoUrl || '', banner: c.banner || c.bannerUrl || c.coverUrl || '',
  });

  const load = useCallback(async () => {
    setIsLoading(true); setError('');
    try {
      const d = await companyService.getMyCompanies();
      const list = d?.companies || (Array.isArray(d) ? d : []);
      setCompanies(list);
      if (list.length) { setSelectedId(list[0].id); fillForm(list[0]); }
    } catch (err) { setError(getErrorMessage(err, 'Could not load your companies.')); }
    finally { setIsLoading(false); }
  }, []);

  useEffect(() => {
    load();
    taxonomyService.getLocations()
      .then((d) => setLocations(d?.locations || (Array.isArray(d) ? d : [])))
      .catch(() => {});
  }, [load]);

  const pick = async (id) => {
    setSelectedId(id);
    const local = companies.find((c) => c.id === id);
    if (local) fillForm(local);
    try {
      const d = await companyService.getCompanyById(id);
      const full = d?.company || d;
      if (full?.id) fillForm(full);
    } catch { /* keep list data */ }
  };

  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));

  const submit = async (e) => {
    e.preventDefault();
    if (!selectedId || !form.name.trim()) { toast.error('Company name is required.'); return; }
    const payload = {
      name: form.name.trim(), website: form.website.trim() || undefined,
      description: form.description.trim() || undefined, industry: form.industry.trim() || undefined,
      size: form.size.trim() || undefined,
      foundedYear: form.foundedYear === '' ? undefined : Number(form.foundedYear),
      headquartersId: form.headquartersId || undefined,
      culture: form.culture.trim() || undefined,
      techStack: textToList(form.techStack), perks: textToList(form.perks),
      socialLinks: textToSocial(form.socialLinks),
      logo: form.logo.trim() || undefined, banner: form.banner.trim() || undefined,
    };
    setSaving(true);
    try {
      await companyService.updateCompany(selectedId, payload);
      toast.success('Company profile saved.');
      load();
    } catch (err) { toast.error(getErrorMessage(err, 'Could not save the company profile.')); }
    finally { setSaving(false); }
  };

  if (isLoading) return <SkeletonList count={3} />;
  if (error) return <EmptyState icon={AlertCircle} title="Could not load companies" description={error} action={<Button onClick={load}>Try again</Button>} />;
  if (!companies.length) {
    return (
      <EmptyState icon={Building2} title="No company yet"
        description="Create a company first, then come back here to build out its public profile."
        action={<Link to="/recruiter/companies"><Button>Go to companies</Button></Link>} />
    );
  }

  return (
    <div className="space-y-6 max-w-3xl">
      <div>
        <h1 className="text-2xl font-display font-bold text-ink-900">Company profile</h1>
        <p className="text-sm text-ink-500 mt-1">What candidates see on your company page.</p>
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <Select label="Company" containerClassName="w-72" value={selectedId} onChange={(e) => pick(e.target.value)}
          placeholder="Choose a company"
          options={companies.map((c) => ({ value: c.id, label: c.name }))} />
        {form && <Avatar src={form.logo} name={form.name} size="lg" />}
      </div>

      {form && (
        <form onSubmit={submit} className="surface p-6 space-y-5">
          {form.banner && <img src={form.banner} alt="Company banner" className="h-36 w-full rounded-2xl object-cover" />}
          <div className="grid gap-4 sm:grid-cols-2">
            <Input label="Company name" required value={form.name} onChange={set('name')} />
            <Input label="Website" type="url" value={form.website} onChange={set('website')} placeholder="https://…" />
            <Input label="Industry" value={form.industry} onChange={set('industry')} />
            <Input label="Company size" value={form.size} onChange={set('size')} placeholder="e.g. 11-50" />
            <Input label="Founded year" type="number" value={form.foundedYear} onChange={set('foundedYear')} />
            <Select label="Headquarters" placeholder="Select location" value={form.headquartersId} onChange={set('headquartersId')}
              options={locations.map((l) => ({ value: l.id, label: [l.city, l.state, l.country].filter(Boolean).join(', ') || l.name }))} />
            <Input label="Logo URL" type="url" value={form.logo} onChange={set('logo')} placeholder="https://…/logo.png" />
            <Input label="Banner URL" type="url" value={form.banner} onChange={set('banner')} placeholder="https://…/banner.jpg" />
          </div>
          <TextArea label="About the company" rows={4} value={form.description} onChange={set('description')} />
          <TextArea label="Culture" rows={4} value={form.culture} onChange={set('culture')}
            placeholder="How your team works, values, rituals…" />
          <Input label="Tech stack" value={form.techStack} onChange={set('techStack')}
            hint="Comma-separated, e.g. React, Node.js, PostgreSQL" />
          <Input label="Perks & benefits" value={form.perks} onChange={set('perks')}
            hint="Comma-separated, e.g. Remote-first, Health insurance, Learning budget" />
          <TextArea label="Social links" rows={3} value={form.socialLinks} onChange={set('socialLinks')}
            hint="One per line, e.g. linkedin: https://linkedin.com/company/…" />
          <Button type="submit" isLoading={saving}>Save company profile</Button>
        </form>
      )}
    </div>
  );
}
