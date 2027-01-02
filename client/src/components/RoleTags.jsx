import clsx from 'clsx';

export const ADMIN_TAG_LABELS = {
  JOB_REVIEW: 'Job Reviewer',
  COMPANY_VERIFY: 'Company Verifier',
  SUPPORT: 'Support',
  USER_MANAGE: 'User Manager',
  REPORTS: 'Reports Moderator',
  CONTENT: 'Content Manager',
  ACHIEVEMENT_VERIFY: 'Achievement Verifier',
  GENERAL_ADMIN: 'General Admin',
};

export function roleTagsOf(user) {
  if (!user) return [];
  if (user.isSuperAdmin) return ['Super Admin'];
  if (user.role === 'CLIENT') return ['Job Seeker'];
  if (user.role === 'RECRUITER') return ['Recruiter'];
  if (user.role === 'ADMIN') {
    let perms = user.adminPermissions?.length ? user.adminPermissions : null;
    if (!perms) {
      if (user.adminLevel === 'MODERATOR') perms = ['JOB_REVIEW', 'COMPANY_VERIFY', 'REPORTS'];
      else if (user.adminLevel === 'SUPPORT') perms = ['SUPPORT'];
      else perms = ['GENERAL_ADMIN'];
    }
    const tags = perms.map((p) => ADMIN_TAG_LABELS[p]).filter(Boolean);
    return tags.length ? tags : ['Admin'];
  }
  return [user.role];
}

export default function RoleTags({ user, className, small = false }) {
  const tags = roleTagsOf(user);
  if (!tags.length) return null;
  return (
    <span className={clsx('inline-flex max-w-full flex-wrap items-center gap-1', className)}>
      {tags.map((t) => (
        <span key={t} className={clsx(
          'inline-flex max-w-full items-center truncate whitespace-nowrap rounded-full bg-ink-100 font-semibold uppercase tracking-wide text-ink-600',
          small ? 'px-2 py-0.5 text-[9px]' : 'px-2.5 py-1 text-[10px]'
        )}>{t}</span>
      ))}
    </span>
  );
}
