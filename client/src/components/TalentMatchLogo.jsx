// Rozvia logo mark: a bold rounded "R" whose leg rises like a path/arrow,
// in deep teal with a coral accent dot. (File name kept from the previous
// brand so no import paths change.)
export default function RozviaLogo({ className = 'h-8 w-8' }) {
  return (
    <svg className={className} viewBox="0 0 40 40" fill="none" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Rozvia logo">
      <rect width="40" height="40" rx="9" fill="#264e2b" />
      <path d="M14.5 30V10.5h6.2a6 6 0 0 1 0 12h-6.2" stroke="#ffffff" strokeWidth="5" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M20 22.5 27.5 30" stroke="#e07f4a" strokeWidth="5" strokeLinecap="round" />
      <circle cx="29.5" cy="10.5" r="2.6" fill="#e07f4a" />
    </svg>
  );
}
