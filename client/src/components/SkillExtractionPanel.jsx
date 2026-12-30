import toast from 'react-hot-toast';
import { Sparkles } from 'lucide-react';
import Badge from './ui/Badge';

/** Pull the skillExtraction summary out of an API response payload. */
export function skillExtractionFrom(data) {
  return data?.skillExtraction || null;
}

/** Toast describing what resume skill extraction did. */
export function toastSkillExtraction(extraction) {
  if (!extraction) return;
  const added = extraction.addedSkills || [];
  if (added.length > 0) {
    const shown = added.slice(0, 6).join(', ');
    const more = added.length > 6 ? ` and ${added.length - 6} more` : '';
    toast.success(`Added ${added.length} skill${added.length === 1 ? '' : 's'} from your resume: ${shown}${more}`);
  } else if (extraction.textExtracted === false) {
    toast.error(extraction.message || 'Could not read text from this resume, so no skills were added.');
  } else if (extraction.message) {
    toast(extraction.message);
  }
}

/** Panel listing the skills newly added from a resume, as chips. */
export default function SkillExtractionPanel({ extraction }) {
  if (!extraction) return null;
  const added = extraction.addedSkills || [];

  return (
    <div className="surface p-5 space-y-3" role="status">
      <div className="flex items-center gap-2">
        <Sparkles className="w-5 h-5 text-forest-600" />
        <h2 className="font-semibold text-ink-900">Skills from your resume</h2>
      </div>
      {added.length > 0 ? (
        <>
          <p className="text-sm text-ink-500">
            We found these skills in your resume and added them to your profile
            {typeof extraction.totalSkills === 'number'
              ? ` — you now have ${extraction.totalSkills} skill${extraction.totalSkills === 1 ? '' : 's'} in total.`
              : '.'}
          </p>
          <div className="flex flex-wrap gap-2">
            {added.map((name) => (
              <Badge key={name} variant="emerald">{name}</Badge>
            ))}
          </div>
        </>
      ) : (
        <p className="text-sm text-ink-500">
          {extraction.message || 'No new skills were added from this resume.'}
        </p>
      )}
    </div>
  );
}
