import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { publicService } from '../../services/publicService';
import { SkeletonCard } from '../../components/ui/Skeleton';
import { PageHero, PageBody, toParagraphs } from './_shared';

/**
 * Legal pages. Usage:
 *   <LegalPage type="privacy" /> | type="terms" | type="cookies"
 *   <LegalPage title="…" sections={[{ heading, body: string | string[] }]} />
 * Named wrappers PrivacyPolicyPage / TermsPage / CookiePolicyPage are exported
 * for direct route wiring. If an admin has published CMS content under the
 * matching key (privacy / terms / cookies) it takes precedence over the
 * built-in text below.
 */

const CONTENT_KEYS = { privacy: 'privacy', terms: 'terms', cookies: 'cookies' };

const BUILT_IN = {
  privacy: {
    title: 'Privacy Policy',
    intro:
      'This policy explains what personal information TalentMatch AI collects, why we collect it, and the choices you have. It applies to job seekers, recruiters, and visitors of this website.',
    sections: [
      {
        heading: 'Information we collect',
        body: [
          'Account information: your name, email address, password (stored only as a secure hash), and whether you registered as a job seeker or a recruiter. If you sign in with Google, we receive your name, email address, and profile picture from Google.',
          'Profile information you choose to add: headline, skills, education, work experience, projects, certifications, expected salary, notice period, and any resume or avatar file you upload.',
          'Activity information: jobs you view, save, and apply to; applications and their statuses; interviews scheduled through the platform; and messages you send us through the contact form.',
          'Technical information: basic device and browser details and server logs needed to keep the service secure and working.',
        ],
      },
      {
        heading: 'How we use your information',
        body: [
          'To operate your account, show you relevant jobs, and calculate skill-match scores between your profile and open roles.',
          'To let employers you apply to review your application, profile, and resume, and to schedule interviews with you.',
          'To verify employer companies, moderate listings, prevent fraud and abuse, and keep the platform safe.',
          'To send service emails such as email verification, password resets, and application or interview updates. We do not sell your personal information.',
        ],
      },
      {
        heading: 'What employers can see',
        body: 'When you apply to a job, the hiring company can see the profile and resume details relevant to your application. Employers cannot see your password, and your expected salary and notice period are only shared as part of your candidate profile where you have provided them. Do not put information in your profile or resume that you do not want a prospective employer to read.',
      },
      {
        heading: 'Cookies and local storage',
        body: 'We use a small number of cookies and browser storage entries to keep you signed in and remember preferences. See our Cookie Policy for details.',
      },
      {
        heading: 'Data retention and deletion',
        body: 'We keep your information while your account is active and for as long as needed to provide the service, resolve disputes, and meet legal obligations. You can update most profile information at any time from your account. To request deletion of your account and personal data, contact us through the contact page; we may retain limited records where the law requires it.',
      },
      {
        heading: 'Security',
        body: 'Passwords are hashed, access tokens are short-lived, and employer companies are verified before posting. No online service can guarantee perfect security, so use a strong, unique password and tell us immediately if you suspect unauthorised access to your account.',
      },
      {
        heading: 'Your rights',
        body: 'Depending on where you live, you may have rights to access, correct, export, or delete your personal information, and to object to certain processing. Contact us through the contact page to exercise these rights; we will respond within a reasonable time.',
      },
      {
        heading: 'Changes to this policy',
        body: 'We may update this policy as the service evolves. Material changes will be reflected on this page with a revised effective note, and continued use of TalentMatch AI after a change means you accept the updated policy.',
      },
    ],
  },
  terms: {
    title: 'Terms of Service',
    intro:
      'These terms govern your use of TalentMatch AI. By creating an account or using the website, you agree to them. If you do not agree, please do not use the service.',
    sections: [
      {
        heading: 'The service',
        body: 'TalentMatch AI is a job portal that connects job seekers with employers. We provide profiles, job listings, skill-match scores, application tracking, and interview scheduling tools. We are not an employer, recruitment agency, or party to any employment relationship formed through the platform, and we do not guarantee that any application will result in an interview or a job.',
      },
      {
        heading: 'Accounts',
        body: [
          'You must provide accurate information when registering and keep it up to date. One person may not maintain multiple accounts to evade moderation.',
          'You are responsible for activity under your account and for keeping your password confidential. Notify us promptly of any unauthorised use.',
          'You must be old enough to enter a binding agreement in your jurisdiction to use TalentMatch AI.',
        ],
      },
      {
        heading: 'Job seeker responsibilities',
        body: 'Your profile, resume, and applications must be truthful and your own. Do not misrepresent your identity, skills, qualifications, or work history, and do not submit applications on behalf of someone else without their consent. Match scores are guidance based on the skills you list; employers make their own hiring decisions.',
      },
      {
        heading: 'Employer responsibilities',
        body: [
          'Companies must complete admin verification before posting jobs. Job listings must describe real, currently open roles, with accurate titles, locations, and requirements.',
          'Employers must not charge candidates any fee for applying, interviewing, training, or being hired, and must not request bank details, one-time codes, or payment from candidates.',
          'Employers must handle candidate information only for recruitment for the role applied to, comply with applicable employment and anti-discrimination law, and keep application statuses reasonably up to date.',
        ],
      },
      {
        heading: 'Prohibited conduct',
        body: 'You may not post fraudulent, misleading, or discriminatory listings; scrape or bulk-extract data; attempt to access accounts or systems without authorisation; upload malware; harass other users; or use the service for anything unlawful. We may remove content, suspend, or terminate accounts that break these rules, with or without notice where the violation is serious.',
      },
      {
        heading: 'Fees',
        body: 'Job seekers use TalentMatch AI free of charge. Employer plans described as planned or “coming soon” on the pricing page are not yet purchasable, and no payment is taken through this website for them. If paid plans launch, their prices and terms will be published before any charge is made.',
      },
      {
        heading: 'Content and intellectual property',
        body: 'You keep ownership of content you submit, such as your resume and company descriptions, and you grant us a licence to host and display it as needed to operate the service. The TalentMatch AI name, design, and software belong to us and may not be copied or reused without permission.',
      },
      {
        heading: 'Disclaimers and liability',
        body: 'The service is provided “as is”. Listings and salary figures are supplied or derived from employer-provided information and may be incomplete or change without notice. To the extent permitted by law, we are not liable for indirect or consequential losses arising from use of the service, including hiring outcomes.',
      },
      {
        heading: 'Changes and contact',
        body: 'We may update these terms as the service evolves; material changes will be posted on this page. Questions about these terms can be sent through the contact page.',
      },
    ],
  },
  cookies: {
    title: 'Cookie Policy',
    intro:
      'This policy explains the cookies and similar browser storage TalentMatch AI uses, and how you can control them.',
    sections: [
      {
        heading: 'What cookies are',
        body: 'Cookies are small text files stored by your browser. Similar technologies, such as local storage, store small amounts of data on your device. Together they let a website remember you between pages and visits.',
      },
      {
        heading: 'Cookies we use',
        body: [
          'Essential / authentication cookies: keep you signed in securely (including a refresh-token cookie) and protect your session. The service cannot work properly without these.',
          'Preference storage: remembers choices such as your selected role during sign-up so forms behave as you expect.',
          'We do not use advertising cookies, and we do not sell data collected through cookies.',
        ],
      },
      {
        heading: 'Third-party cookies',
        body: 'If you choose “Continue with Google”, Google may set its own cookies during sign-in under Google’s policies. Pages that embed third-party content may also set cookies from those providers.',
      },
      {
        heading: 'Managing cookies',
        body: 'You can block or delete cookies in your browser settings. Blocking essential cookies will sign you out and may prevent parts of TalentMatch AI, such as applying for jobs, from working. Clearing cookies does not delete your account or profile data held on our servers.',
      },
      {
        heading: 'Changes to this policy',
        body: 'We may update this policy when our use of cookies changes. The current version will always be available on this page.',
      },
    ],
  },
};

function normaliseSections(sections) {
  return (sections || []).map((section) => ({
    heading: section.heading,
    paragraphs: Array.isArray(section.body) ? section.body : toParagraphs(section.body || ''),
  }));
}

export default function LegalPage({ type, title, sections }) {
  const builtIn = BUILT_IN[type] || null;
  const [cms, setCms] = useState(undefined); // undefined = loading, null = none

  useEffect(() => {
    if (sections || !type || !CONTENT_KEYS[type]) {
      setCms(null);
      return undefined;
    }
    let cancelled = false;
    publicService
      .getContent(CONTENT_KEYS[type])
      .then((data) => {
        if (!cancelled) setCms(data?.content?.body ? data.content : null);
      })
      .catch(() => {
        if (!cancelled) setCms(null);
      });
    return () => {
      cancelled = true;
    };
  }, [type, sections]);

  const heading = title || cms?.title || builtIn?.title || 'Legal';
  const isLoading = cms === undefined && !sections;

  return (
    <>
      <PageHero eyebrow="Legal" title={heading} subtitle={builtIn?.intro} />
      <PageBody className="max-w-3xl">
        {isLoading ? (
          <div aria-busy="true">
            <SkeletonCard />
          </div>
        ) : cms ? (
          <section className="surface p-6 sm:p-8">
            {toParagraphs(cms.body).map((paragraph) => (
              <p key={paragraph.slice(0, 48)} className="mb-4 text-sm leading-relaxed text-ink-600 last:mb-0">
                {paragraph}
              </p>
            ))}
          </section>
        ) : (
          <div className="space-y-6">
            {normaliseSections(sections || builtIn?.sections).map((section, i) => (
              <section key={section.heading} className="surface p-6 sm:p-8">
                <h2 className="font-display text-lg font-bold text-ink-900">
                  {i + 1}. {section.heading}
                </h2>
                {section.paragraphs.map((paragraph) => (
                  <p key={paragraph.slice(0, 48)} className="mt-3 text-sm leading-relaxed text-ink-600">
                    {paragraph}
                  </p>
                ))}
              </section>
            ))}
          </div>
        )}

        <nav aria-label="Other legal pages" className="mt-8 flex flex-wrap gap-x-5 gap-y-2 text-sm">
          <Link to="/privacy" className="font-medium text-brand-600 hover:underline">Privacy Policy</Link>
          <Link to="/terms" className="font-medium text-brand-600 hover:underline">Terms of Service</Link>
          <Link to="/cookies" className="font-medium text-brand-600 hover:underline">Cookie Policy</Link>
          <Link to="/contact" className="font-medium text-brand-600 hover:underline">Contact us</Link>
        </nav>
      </PageBody>
    </>
  );
}

export function PrivacyPolicyPage() {
  return <LegalPage type="privacy" />;
}

export function TermsPage() {
  return <LegalPage type="terms" />;
}

export function CookiePolicyPage() {
  return <LegalPage type="cookies" />;
}
