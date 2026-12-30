import { motion } from 'framer-motion';
import { Briefcase, ShieldCheck, Sparkles } from 'lucide-react';
import RozviaLogo from '../TalentMatchLogo';

const HIGHLIGHTS = [
  { icon: Sparkles, title: 'Human & AI synergy', text: 'See how well a role fits your skills before you apply.' },
  { icon: Briefcase, title: 'Match insights & collaboration', text: 'One account for job search, hiring and applications.' },
  { icon: ShieldCheck, title: 'Natural & warm experience', text: 'Continue with Google or your email and password.' },
];

/**
 * Shared premium layout for the login and signup pages.
 * Mobile-first single card; on large screens a teal brand panel sits
 * beside the form. Purely presentational — auth logic stays in pages.
 */
export default function AuthShell({ eyebrow, title, subtitle, children, footer }) {
  return (
    <div className="relative overflow-hidden bg-cream-50 px-4 py-8 sm:py-12">
      <div aria-hidden="true" className="pointer-events-none absolute -left-24 -top-24 h-72 w-72 rounded-full bg-peach-100/70 blur-3xl" />
      <div aria-hidden="true" className="pointer-events-none absolute -bottom-32 -right-24 h-80 w-80 rounded-full bg-rust-50 blur-3xl" />

      <motion.div
        initial={{ opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
        className="relative mx-auto grid w-full max-w-md overflow-hidden rounded-[28px] border border-ink-200/80 bg-[#fffaf0] shadow-soft lg:max-w-4xl lg:grid-cols-[1fr_460px]"
      >
        {/* Brand panel — large screens only */}
        <aside className="relative hidden flex-col justify-between overflow-hidden bg-gradient-to-br from-peach-100 via-cream-100 to-brand-100 p-10 text-ink-900 lg:flex">
          <div aria-hidden="true" className="pointer-events-none absolute -right-16 -top-16 h-56 w-56 rounded-full bg-rust-400/20 blur-2xl" />
          <div aria-hidden="true" className="pointer-events-none absolute -bottom-20 -left-10 h-64 w-64 rounded-full bg-[#fffaf0]/10 blur-3xl" />
          <div className="relative">
            <div className="flex items-center gap-3">
              <span className="rounded-[14px] bg-[#fffaf0] p-1.5 shadow-soft">
                <RozviaLogo className="h-10 w-10" />
              </span>
              <span className="text-xl font-bold tracking-tight">Rozvia</span>
            </div>
            <h2 className="mt-12 font-display text-4xl font-semibold leading-tight text-ink-800">
              Human connections, powered by intelligent insights.
            </h2>
            <p className="mt-3 max-w-sm text-sm leading-relaxed text-ink-500">
              Rozvia connects candidates and employers with clear match scores,
              simple applications and a hiring pipeline that stays organised.
            </p>
          </div>
          <ul className="relative mt-12 space-y-5">
            {HIGHLIGHTS.map(({ icon: Icon, title: itemTitle, text }) => (
              <li key={itemTitle} className="flex gap-3.5">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#fffaf0] ring-1 ring-ink-200">
                  <Icon className="h-5 w-5 text-brand-700" aria-hidden="true" />
                </span>
                <span>
                  <span className="block text-sm font-semibold">{itemTitle}</span>
                  <span className="mt-0.5 block text-sm leading-relaxed text-ink-500">{text}</span>
                </span>
              </li>
            ))}
          </ul>
          <div aria-hidden="true" className="relative mt-10 flex items-center">
            {['AR','SK','MP','JT'].map((ini,i)=>(
              <span key={ini} className={`flex h-11 w-11 items-center justify-center rounded-full text-xs font-bold ring-4 ring-cream-100 ${i%2?'bg-rust-200 text-rust-600':'bg-brand-200 text-brand-800'} ${i?'-ml-3':''}`}>{ini}</span>
            ))}
            <span className="ml-3 h-px flex-1 bg-ink-300/60" />
            <span className="ml-3 rounded-full bg-brand-100 px-3 py-1 text-xs font-semibold text-brand-700">AI match</span>
          </div>
        </aside>

        {/* Form column */}
        <div className="px-5 py-7 sm:px-8 sm:py-9">
          <div className="flex items-center gap-2.5 lg:hidden">
            <RozviaLogo className="h-10 w-10" />
            <span className="text-lg font-bold tracking-tight text-ink-900">Rozvia</span>
          </div>

          {eyebrow && (
            <p className="mt-6 text-xs font-bold uppercase tracking-[0.14em] text-rust-500 lg:mt-0">
              {eyebrow}
            </p>
          )}
          <h1 className="mt-2 text-[28px] font-bold leading-tight tracking-tight text-ink-900">
            {title}
          </h1>
          {subtitle && <p className="mt-1.5 text-sm leading-relaxed text-ink-500">{subtitle}</p>}

          <p className="mt-4 font-display text-lg leading-snug text-ink-700 lg:hidden">Human connections, powered by intelligent insights.</p>
          <div className="mt-6">{children}</div>

          {footer && <div className="mt-6 border-t border-ink-100 pt-5">{footer}</div>}
        </div>
      </motion.div>
    </div>
  );
}
