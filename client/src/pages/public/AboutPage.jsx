import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Briefcase, Building2, HeartHandshake, SearchCheck, ShieldCheck, Sparkles } from 'lucide-react';
import { publicService } from '../../services/publicService';
import Button from '../../components/ui/Button';
import { SkeletonCard } from '../../components/ui/Skeleton';
import { PageHero, PageBody, toParagraphs } from './_shared';

const FALLBACK_PARAGRAPHS = [
  'Rozvia — from rozgaar (employment) and via (path) — is a job portal built around one idea: a job search should show its working. Instead of sending applications into a black box, job seekers see an honest match score on every open role, based on the skills on their profile and the skills the role actually asks for.',
  'Employers get the other half of the same picture — verified company profiles, a clear applicant pipeline from first application to offer, and interview scheduling in one place. Every company is checked by our admin team before its roles go public, so candidates can trust that the employers they apply to are real.',
  'Whether you are hiring your first teammate or looking for your next step, Rozvia keeps the process transparent: real salary ranges where employers disclose them, clear application statuses, and no fees for job seekers, ever.',
];

const VALUES = [
  {
    icon: SearchCheck,
    title: 'Transparent matching',
    body: 'Match scores explain themselves — you can see which of your skills fit a role and which are missing before you apply.',
  },
  {
    icon: ShieldCheck,
    title: 'Verified employers',
    body: 'Companies are reviewed by our admin team before posting, and suspicious listings can be reported and moderated.',
  },
  {
    icon: HeartHandshake,
    title: 'Free for job seekers',
    body: 'Searching, applying, and tracking applications costs nothing. Employers start free too.',
  },
];

const STEPS = [
  { title: 'Create your profile', body: 'Add your headline, skills, and resume — it takes a few minutes.' },
  { title: 'See your match scores', body: 'Every open role is scored against your skills so you can focus where you fit.' },
  { title: 'Apply and track', body: 'Follow each application from pending review through shortlist, interview, and offer.' },
];

export default function AboutPage() {
  const [paragraphs, setParagraphs] = useState(null); // null = still loading
  const [title, setTitle] = useState(null);

  useEffect(() => {
    let cancelled = false;
    publicService
      .getContent('about')
      .then((data) => {
        if (cancelled) return;
        const body = toParagraphs(data?.content?.body || '');
        setParagraphs(body.length > 0 ? body : FALLBACK_PARAGRAPHS);
        setTitle(data?.content?.title || null);
      })
      .catch(() => {
        if (!cancelled) setParagraphs(FALLBACK_PARAGRAPHS);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  return (
    <>
      <PageHero
        eyebrow="About us"
        title={title || 'Hiring, with the working shown'}
        subtitle="Rozvia connects job seekers and verified employers with skill-based matching you can actually inspect."
      />

      <PageBody>
        {paragraphs === null ? (
          <div aria-busy="true">
            <SkeletonCard />
          </div>
        ) : (
          <section className="surface p-6 sm:p-8">
            {paragraphs.map((paragraph) => (
              <p key={paragraph.slice(0, 48)} className="mb-4 text-sm leading-relaxed text-ink-600 last:mb-0 sm:text-base">
                {paragraph}
              </p>
            ))}
          </section>
        )}

        <div className="mt-6 grid gap-4 sm:grid-cols-3">
          {VALUES.map(({ icon: Icon, title: valueTitle, body }) => (
            <section key={valueTitle} className="surface p-6">
              <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-brand-50 text-brand-600">
                <Icon className="h-5 w-5" />
              </span>
              <h2 className="mt-3 font-semibold text-ink-900">{valueTitle}</h2>
              <p className="mt-1.5 text-sm leading-relaxed text-ink-500">{body}</p>
            </section>
          ))}
        </div>

        <section className="mt-10">
          <h2 className="flex items-center gap-2 font-display text-2xl font-bold text-ink-900">
            <Sparkles className="h-5 w-5 text-rust-400" /> How it works
          </h2>
          <ol className="mt-4 grid gap-4 sm:grid-cols-3">
            {STEPS.map((step, i) => (
              <li key={step.title} className="surface p-6">
                <span className="flex h-9 w-9 items-center justify-center rounded-full bg-rust-50 font-display text-base font-bold text-rust-600">
                  {i + 1}
                </span>
                <h3 className="mt-3 font-semibold text-ink-900">{step.title}</h3>
                <p className="mt-1.5 text-sm leading-relaxed text-ink-500">{step.body}</p>
              </li>
            ))}
          </ol>
        </section>

        <div className="mt-10 rounded-3xl bg-forest-700 px-6 py-8 text-center sm:px-10">
          <h2 className="font-display text-2xl font-bold text-white">Ready to find your match?</h2>
          <p className="mx-auto mt-2 max-w-xl text-sm leading-relaxed text-forest-100">
            Browse open roles and hiring companies, or create a free account to see your personal match scores.
          </p>
          <div className="mt-5 flex flex-wrap justify-center gap-3">
            <Link to="/register">
              <Button variant="secondary">Create free account</Button>
            </Link>
            <Link to="/jobs">
              <Button variant="ghost" className="text-white hover:bg-[#fffaf0]/10" icon={Briefcase}>
                Browse jobs
              </Button>
            </Link>
            <Link to="/companies">
              <Button variant="ghost" className="text-white hover:bg-[#fffaf0]/10" icon={Building2}>
                Explore companies
              </Button>
            </Link>
          </div>
        </div>
      </PageBody>
    </>
  );
}
