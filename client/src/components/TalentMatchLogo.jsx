export default function TalentMatchLogo({ className = 'h-8 w-8' }) {
  return (
    <svg className={className} viewBox="0 0 40 40" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
      <rect width="40" height="40" rx="8" fill="#0b5cad"/>
      <ellipse cx="22" cy="16" rx="9" ry="6" transform="rotate(-30 22 16)" fill="#ffffff" opacity="0.95"/>
      <ellipse cx="18" cy="24" rx="9" ry="6" transform="rotate(-30 18 24)" fill="#a8cbee" opacity="0.9"/>
      <circle cx="20" cy="20" r="2.5" fill="#cf7f45"/>
    </svg>
  );
}
