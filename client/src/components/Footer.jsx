import { Link } from 'react-router-dom';

const COLUMNS = [
  ['Explore', [['Jobs', '/jobs'], ['Companies', '/companies'], ['Categories', '/categories'], ['Salaries', '/salaries']]],
  ['Company', [['About', '/about'], ['Pricing', '/pricing'], ['Contact', '/contact'], ['FAQ', '/faq']]],
  ['Legal', [['Privacy Policy', '/privacy-policy'], ['Terms', '/terms'], ['Cookie Policy', '/cookie-policy']]],
];

export default function Footer() {
  return (
    <footer className="border-t border-ink-100 bg-white">
      <div className="mx-auto max-w-7xl px-6 py-10">
        <div className="grid gap-8 sm:grid-cols-2 md:grid-cols-4">
          <div>
            <p className="font-display font-bold text-ink-900">TalentMatch AI</p>
            <p className="mt-2 text-sm text-ink-500">Find your next role, faster — with AI-matched jobs and verified companies.</p>
          </div>
          {COLUMNS.map(([title, links]) => (
            <div key={title}>
              <p className="text-sm font-semibold text-ink-900">{title}</p>
              <ul className="mt-3 space-y-2">
                {links.map(([label, to]) => (
                  <li key={to}><Link to={to} className="text-sm text-ink-500 hover:text-ink-900">{label}</Link></li>
                ))}
              </ul>
            </div>
          ))}
        </div>
        <p className="mt-8 border-t border-ink-100 pt-6 text-xs text-ink-400">© {new Date().getFullYear()} TalentMatch AI. Built with care for job seekers and hiring teams alike.</p>
      </div>
    </footer>
  );
}
