import { Link } from 'react-router-dom';
import { Check, Info, Sparkles } from 'lucide-react';
import Button from '../../components/ui/Button';
import Badge from '../../components/ui/Badge';
import { PageHero, PageBody } from './_shared';

const TIERS = [
  {
    name: 'Free',
    audience: 'For job seekers and employers getting started',
    price: 'Free',
    priceNote: 'forever — no card required',
    available: true,
    cta: { label: 'Create free account', to: '/register' },
    features: [
      'Job seeker profile with resume upload',
      'AI skill-match scores on every open role',
      'Apply to unlimited open jobs',
      'Saved jobs and application tracking',
      'Employer company profile (after admin verification)',
      'Post jobs and manage applicants in the pipeline',
      'Interview scheduling with candidates',
    ],
  },
  {
    name: 'Featured',
    audience: 'For employers who want their roles seen first',
    price: 'Coming soon',
    priceNote: 'pricing to be announced',
    available: false,
    cta: { label: 'Register your interest', to: '/contact?subject=Featured%20plan' },
    features: [
      'Everything in Free',
      'Featured placement in job search results',
      'Highlighted company profile',
      'Priority listing on category pages',
    ],
  },
  {
    name: 'Pro',
    audience: 'For hiring teams that recruit at volume',
    price: 'Coming soon',
    priceNote: 'pricing to be announced',
    available: false,
    cta: { label: 'Register your interest', to: '/contact?subject=Pro%20plan' },
    features: [
      'Everything in Featured',
      'Advanced candidate search and filters',
      'Team seats for your whole hiring team',
      'Deeper pipeline analytics and reporting',
    ],
  },
];

export default function PricingPage() {
  return (
    <>
      <PageHero
        eyebrow="Pricing"
        title="Start free. Upgrade when it helps."
        subtitle="TalentMatch AI is free for job seekers and employers today. Paid employer plans are on the roadmap — here is exactly where things stand."
      />

      <PageBody>
        <div className="mb-6 flex items-start gap-3 rounded-2xl border border-amber-200 bg-amber-50 px-5 py-4" role="note">
          <Info className="mt-0.5 h-5 w-5 shrink-0 text-amber-600" />
          <p className="text-sm leading-relaxed text-amber-800">
            <strong>No checkout, no payment taken.</strong> Featured and Pro are not purchasable yet, and we
            will never ask for card details on this page. Everything available today is in the Free plan —
            registering your interest simply tells us which paid features to build first.
          </p>
        </div>

        <div className="grid gap-5 lg:grid-cols-3">
          {TIERS.map((tier) => (
            <section
              key={tier.name}
              className={
                tier.available
                  ? 'surface relative flex flex-col border-brand-300 p-6 ring-1 ring-brand-200'
                  : 'surface flex flex-col p-6 opacity-95'
              }
            >
              <div className="flex items-center justify-between gap-2">
                <h2 className="flex items-center gap-2 font-display text-xl font-bold text-ink-900">
                  {tier.name}
                  {!tier.available && <Sparkles className="h-4 w-4 text-rust-400" />}
                </h2>
                <Badge variant={tier.available ? 'brand' : 'amber'}>
                  {tier.available ? 'Available now' : 'Planned'}
                </Badge>
              </div>
              <p className="mt-1 text-sm text-ink-500">{tier.audience}</p>
              <p className="mt-5 font-display text-3xl font-bold text-ink-900">{tier.price}</p>
              <p className="text-xs text-ink-400">{tier.priceNote}</p>

              <ul className="mt-5 flex-1 space-y-2.5">
                {tier.features.map((feature) => (
                  <li key={feature} className="flex items-start gap-2 text-sm text-ink-600">
                    <Check className="mt-0.5 h-4 w-4 shrink-0 text-brand-500" />
                    {feature}
                  </li>
                ))}
              </ul>

              <Link to={tier.cta.to} className="mt-6 block">
                <Button className="w-full" variant={tier.available ? 'primary' : 'secondary'}>
                  {tier.cta.label}
                </Button>
              </Link>
            </section>
          ))}
        </div>

        <div className="mt-10 rounded-3xl bg-forest-700 px-6 py-8 text-center sm:px-10">
          <h2 className="font-display text-2xl font-bold text-white">Looking for your next role?</h2>
          <p className="mx-auto mt-2 max-w-xl text-sm leading-relaxed text-forest-100">
            Job seekers never pay on TalentMatch AI. Create a profile, add your skills, and see a match
            score on every open role.
          </p>
          <div className="mt-5 flex flex-wrap justify-center gap-3">
            <Link to="/register">
              <Button variant="secondary">Create free account</Button>
            </Link>
            <Link to="/jobs">
              <Button variant="ghost" className="text-white hover:bg-white/10">Browse jobs first</Button>
            </Link>
          </div>
        </div>

        <p className="mt-6 text-center text-sm text-ink-500">
          Questions about plans?{' '}
          <Link to="/contact?subject=Pricing%20question" className="font-medium text-brand-600 hover:underline">
            Talk to us
          </Link>{' '}
          or read the{' '}
          <Link to="/faq" className="font-medium text-brand-600 hover:underline">FAQ</Link>.
        </p>
      </PageBody>
    </>
  );
}
