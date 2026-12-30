import { Link } from 'react-router-dom';
import TalentMatchLogo from './TalentMatchLogo';

const COLUMNS = [
  ['Explore', [['Jobs', '/jobs'], ['Companies', '/companies'], ['Categories', '/categories'], ['Salaries', '/salaries']]],
  ['Company', [['About', '/about'], ['Pricing', '/pricing'], ['Contact', '/contact'], ['FAQ', '/faq']]],
  ['Legal', [['Privacy Policy', '/privacy-policy'], ['Terms', '/terms'], ['Cookie Policy', '/cookie-policy']]],
];

export default function Footer() {
  return (
    <footer className="border-t border-ink-200 bg-cream-50">
      <div className="mx-auto max-w-6xl px-4 py-8">
        <div className="grid gap-8 sm:grid-cols-2 md:grid-cols-4">
          <div>
            <Link to="/" className="flex items-center gap-2">
              <TalentMatchLogo className="h-7 w-7" />
              <span className="text-[15px] font-bold tracking-tight text-brand-700">
                TalentMatch <span className="text-ink-900">AI</span>
              </span>
            </Link>
            <p className="mt-2 text-[13px] leading-relaxed text-ink-500">
              Find your next role, faster — with AI-matched jobs and verified companies.
            </p>
          </div>
          {COLUMNS.map(([title, links]) => (
            <div key={title}>
              <p className="text-sm font-semibold text-ink-900">{title}</p>
              <ul className="mt-2.5 space-y-1.5">
                {links.map(([label, to]) => (
                  <li key={to}>
                    <Link to={to} className="text-[13px] text-ink-500 hover:text-brand-700 hover:underline">
                      {label}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
        <p className="mt-8 border-t border-ink-200 pt-4 text-xs text-ink-400">
          © {new Date().getFullYear()} TalentMatch AI. Built with care for job seekers and hiring teams alike.
        </p>
      </div>
    </footer>
  );
}
