import { useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import clsx from 'clsx';
import { User, FileText, GraduationCap, Briefcase, FolderGit2, Award, Wrench, MapPin } from 'lucide-react';
import { profileService } from '../../services/profileService';
import { getErrorMessage } from '../../utils/axiosInstance';
import { SkeletonCard } from '../../components/ui/Skeleton';
import Avatar from '../../components/ui/Avatar';
import Badge from '../../components/ui/Badge';
import BasicsTab from './profile/BasicsTab';
import ResumeTab from './profile/ResumeTab';
import EducationTab from './profile/EducationTab';
import ExperienceTab from './profile/ExperienceTab';
import ProjectsTab from './profile/ProjectsTab';
import CertificationsTab from './profile/CertificationsTab';
import SkillsTab from './profile/SkillsTab';
import AchievementsTab from './profile/AchievementsTab';
import { Trophy } from 'lucide-react';

const TABS = [
  { key: 'basics', label: 'Basics', icon: User, Component: BasicsTab },
  { key: 'resume', label: 'Resume & photo', icon: FileText, Component: ResumeTab },
  { key: 'education', label: 'Education', icon: GraduationCap, Component: EducationTab },
  { key: 'experience', label: 'Experience', icon: Briefcase, Component: ExperienceTab },
  { key: 'projects', label: 'Projects', icon: FolderGit2, Component: ProjectsTab },
  { key: 'certifications', label: 'Certifications', icon: Award, Component: CertificationsTab },
  { key: 'skills', label: 'Skills', icon: Wrench, Component: SkillsTab },
  { key: 'achievements', label: 'Achievements', icon: Trophy, Component: AchievementsTab },
];

export default function ProfilePage() {
  const [profile, setProfile] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [activeTab, setActiveTab] = useState('basics');

  const fetchProfile = async () => {
    try {
      const data = await profileService.getProfile();
      setProfile(data.profile);
    } catch (err) {
      toast.error(getErrorMessage(err, 'Could not load your profile.'));
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchProfile();
  }, []);

  if (isLoading) return <SkeletonCard />;
  if (!profile) return null;

  const ActiveComponent = TABS.find((t) => t.key === activeTab).Component;

  const locationLabel =
    typeof profile.location === 'string'
      ? profile.location
      : profile.location
        ? [profile.location.city, profile.location.state, profile.location.country].filter(Boolean).join(', ')
        : '';

  return (
    <div className="space-y-5">
      {/* Cover + avatar profile header card */}
      <header className="surface overflow-hidden rounded-2xl">
        <div className="h-20 bg-gradient-to-r from-brand-800 via-brand-600 to-brand-500 sm:h-24" aria-hidden="true" />
        <div className="px-5 pb-5 sm:px-7">
          <div className="-mt-12 mb-3">
            <Avatar src={profile.avatarUrl} name={profile.fullName} size="xl" className="ring-4 ring-white" />
          </div>
          <h1 className="text-2xl font-bold leading-tight text-ink-900">{profile.fullName || 'Your profile'}</h1>
          {profile.headline && <p className="mt-1 text-[15px] text-ink-700">{profile.headline}</p>}
          <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1.5 text-sm text-ink-500">
            {locationLabel && (
              <span className="inline-flex items-center gap-1">
                <MapPin className="h-4 w-4" />
                {locationLabel}
              </span>
            )}
            {typeof profile.yearsExperience === 'number' && profile.yearsExperience > 0 && (
              <span>
                {profile.yearsExperience} year{profile.yearsExperience === 1 ? '' : 's'} of experience
              </span>
            )}
            {profile.openToRemote && <Badge variant="brand">Open to remote</Badge>}
          </div>
          <p className="mt-3 text-sm text-ink-500">
            A complete, specific profile is what our AI uses to find you better matches.
          </p>
        </div>
      </header>

      {/* Section tabs */}
      <div className="surface flex gap-2 overflow-x-auto rounded-2xl p-2" role="tablist" aria-label="Profile sections">
        {TABS.map((tab) => (
          <button
            key={tab.key}
            role="tab"
            aria-selected={activeTab === tab.key}
            onClick={() => setActiveTab(tab.key)}
            className={clsx(
              'inline-flex shrink-0 items-center gap-1.5 rounded-full border px-4 py-1.5 text-sm font-medium transition-colors focus-ring',
              activeTab === tab.key
                ? 'border-brand-600 bg-brand-600 text-white'
                : 'border-transparent bg-[#fffaf0] text-ink-600 hover:bg-cream-50 hover:text-ink-900'
            )}
          >
            <tab.icon className="h-3.5 w-3.5" />
            {tab.label}
          </button>
        ))}
      </div>

      {/* Active section card (tabs render their own surface cards) */}
      <div className="[&_.surface]:rounded-2xl">
        <ActiveComponent profile={profile} onRefresh={fetchProfile} />
      </div>
    </div>
  );
}
