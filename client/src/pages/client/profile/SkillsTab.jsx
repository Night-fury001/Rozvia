import { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import toast from 'react-hot-toast';
import { Plus, X, Wrench, Sparkles } from 'lucide-react';
import { profileService } from '../../../services/profileService';
import { taxonomyService } from '../../../services/taxonomyService';
import { getErrorMessage } from '../../../utils/axiosInstance';
import { addSkillSchema } from '../../../utils/schemas';
import Card from '../../../components/ui/Card';
import Button from '../../../components/ui/Button';
import Modal from '../../../components/ui/Modal';
import Select from '../../../components/ui/Select';
import Input from '../../../components/ui/Input';
import Badge from '../../../components/ui/Badge';
import EmptyState from '../../../components/ui/EmptyState';
import { SKILL_LEVEL_OPTIONS, SKILL_LEVEL_LABELS } from '../../../utils/constants';
import SkillExtractionPanel, { skillExtractionFrom, toastSkillExtraction } from '../../../components/SkillExtractionPanel';
import SkillTestModal from '../../../components/SkillTestModal';
import { ShieldCheck } from 'lucide-react';

export default function SkillsTab({ profile, onRefresh }) {
  const [modalOpen, setModalOpen] = useState(false);
  const [catalog, setCatalog] = useState([]);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [extracting, setExtracting] = useState(false);
  const [extraction, setExtraction] = useState(null);
  const [verifySkill, setVerifySkill] = useState(null);

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm({ resolver: zodResolver(addSkillSchema), defaultValues: { level: 'INTERMEDIATE' } });

  useEffect(() => {
    taxonomyService
      .getSkills()
      .then((data) => setCatalog(data.skills))
      .catch(() => {});
  }, []);

  const alreadyAddedIds = new Set((profile.skills || []).map((s) => s.skill.id));
  const availableOptions = catalog
    .filter((s) => !alreadyAddedIds.has(s.id))
    .map((s) => ({ value: s.id, label: s.name }));

  const openAdd = () => {
    reset({ skillId: '', level: 'INTERMEDIATE', yearsUsed: '' });
    setModalOpen(true);
  };

  const onSubmit = async (data) => {
    setIsSubmitting(true);
    try {
      await profileService.addSkill({
        ...data,
        yearsUsed: data.yearsUsed === '' ? undefined : Number(data.yearsUsed),
      });
      const addedName = catalog.find((c) => c.id === data.skillId)?.name;
      toast.success('Skill added. Verify it with a short test to earn a Verified badge.');
      setModalOpen(false);
      onRefresh();
      if (addedName) setVerifySkill(addedName);
    } catch (err) {
      toast.error(getErrorMessage(err, 'Could not add this skill.'));
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleExtractSkills = async () => {
    setExtracting(true);
    try {
      const data = await profileService.extractSkillsFromResume();
      const result = skillExtractionFrom(data);
      setExtraction(result);
      toastSkillExtraction(result);
      onRefresh();
    } catch (err) {
      toast.error(getErrorMessage(err, 'Could not extract skills from your resume. Upload a resume first.'));
    } finally {
      setExtracting(false);
    }
  };

  const handleRemove = async (id) => {
    try {
      await profileService.removeSkill(id);
      toast.success('Skill removed.');
      onRefresh();
    } catch (err) {
      toast.error(getErrorMessage(err));
    }
  };

  return (
    <Card animate={false}>
      <div className="flex items-center justify-between mb-4">
        <h2 className="font-semibold text-ink-900">Skills</h2>
        <div className="flex flex-wrap gap-2">
          <Button size="sm" variant="secondary" icon={Sparkles} isLoading={extracting} onClick={handleExtractSkills}>
            Extract skills from my resume
          </Button>
          <Button size="sm" icon={Plus} onClick={openAdd}>
            Add skill
          </Button>
        </div>
      </div>

      {extraction && (
        <div className="mb-4">
          <SkillExtractionPanel extraction={extraction} />
        </div>
      )}

      {profile.skills?.length === 0 ? (
        <EmptyState icon={Wrench} title="No skills added yet" description="Skills are the biggest driver of your AI match score. Upload a resume and we will extract your skills automatically, or add them manually." />
      ) : (
        <div className="flex flex-wrap gap-2">
          {profile.skills.map((us) => (
            <span key={us.id} className="inline-flex items-center gap-1.5 rounded-full border border-cream-300 bg-cream-50 px-2.5 py-1 text-xs text-ink-800">
              {us.skill.name}
              <span className="text-ink-400">· {SKILL_LEVEL_LABELS[us.level]}</span>
              {us.verifiedScore != null ? (
                <span className="inline-flex items-center gap-0.5 rounded-full bg-brand-600 px-1.5 py-0.5 text-[10px] font-semibold text-white"><ShieldCheck className="w-3 h-3" /> Verified · {us.verifiedLevel} · {us.verifiedScore}%</span>
              ) : (
                <>
                  <span className="rounded-full bg-ink-100 px-1.5 py-0.5 text-[10px] font-medium text-ink-500">Unverified</span>
                  <button onClick={() => setVerifySkill(us.skill.name)} className="rounded-full bg-accent-500 px-2 py-0.5 text-[10px] font-semibold text-white hover:bg-accent-600">Verify</button>
                </>
              )}
              <button onClick={() => handleRemove(us.id)} className="rounded-full p-0.5 hover:bg-cream-200"><X className="w-3 h-3" /></button>
            </span>
          ))}
        </div>
      )}

      <SkillTestModal skillName={verifySkill} isOpen={!!verifySkill} onClose={() => setVerifySkill(null)} onDone={onRefresh} />
      <Modal isOpen={modalOpen} onClose={() => setModalOpen(false)} title="Add a skill">
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
          <Select label="Skill" options={availableOptions} error={errors.skillId?.message} {...register('skillId')} />
          <Select label="Proficiency" options={SKILL_LEVEL_OPTIONS} error={errors.level?.message} {...register('level')} />
          <Input label="Years used (optional)" type="number" error={errors.yearsUsed?.message} {...register('yearsUsed')} />
          <Button type="submit" className="w-full" isLoading={isSubmitting}>
            Add skill
          </Button>
        </form>
      </Modal>
    </Card>
  );
}
