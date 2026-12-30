import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { ChevronDown, Search, X } from 'lucide-react';
import { publicService } from '../../services/publicService';
import EmptyState from '../../components/ui/EmptyState';
import Button from '../../components/ui/Button';
import { SkeletonCard } from '../../components/ui/Skeleton';
import { PageHero, PageBody, toParagraphs } from './_shared';

const FALLBACK_FAQS = [
  {
    question: 'Is TalentMatch AI free for job seekers?',
    answer:
      'Yes. Creating a profile, uploading your resume, seeing match scores, applying to jobs, and tracking applications are all free. We never ask job seekers for payment or card details.',
  },
  {
    question: 'How does the match score work?',
    answer:
      'Each open role is scored against the skills on your profile. The score reflects how many of the skills the role asks for you already have, so adding your real skills (and keeping them current) makes the scores more accurate. A score is guidance, not a gate — you can apply to any open role.',
  },
  {
    question: 'How do I apply for a job?',
    answer:
      'Create a free account, complete your profile, then open any job listing and choose Apply. You can add a short cover letter, and your saved resume is attached automatically. Track the status of every application from your dashboard.',
  },
  {
    question: 'What do application statuses mean?',
    answer:
      'Pending review means the employer has your application. Shortlisted and Interviewing mean you are moving forward. Offer extended means the employer wants to hire you, and Not selected means they chose another candidate this time. Withdrawn is set by you if you no longer want to be considered.',
  },
  {
    question: 'I am an employer. How do I post a job?',
    answer:
      'Register as a recruiter, add your company, and wait for our admin team to verify it. Verification keeps the portal trustworthy for candidates. Once verified, you can post roles, review applicants in the pipeline, and schedule interviews.',
  },
  {
    question: 'Why does my company need admin verification?',
    answer:
      'Verification confirms a company is a real employer before its jobs go public. It protects job seekers from fake listings and protects your brand from impersonators. You will be able to post as soon as verification is complete.',
  },
  {
    question: 'Are the salary figures on the Salaries page guaranteed?',
    answer:
      'No. They are aggregated from salary ranges employers chose to disclose on open listings, grouped by category. They are a useful negotiation reference, but the actual offer for any role is between you and the employer.',
  },
  {
    question: 'How do I report a suspicious job or company?',
    answer:
      'Use the contact page with the subject “Report a job or company” and include the listing name or link. Our admin team reviews reports and removes listings that break the rules. Never pay anyone who claims a fee is required to apply or be hired.',
  },
  {
    question: 'Can I sign in with Google?',
    answer:
      'Yes, if Google sign-in is enabled on your account you can use the “Continue with Google” button on the login and register pages, then choose whether you are joining as a job seeker or a recruiter.',
  },
  {
    question: 'How do I reset my password?',
    answer:
      'Choose “Forgot password” on the login page and we will email you a reset link. If the email does not arrive within a few minutes, check your spam folder before requesting another.',
  },
];

/**
 * Turn CMS body text into Q&A pairs when it follows a simple pattern:
 * paragraphs ending in "?" are questions, following paragraphs are answers.
 * Returns null when the body does not look like Q&A.
 */
function parseFaqBody(body) {
  const paragraphs = toParagraphs(body);
  const pairs = [];
  let current = null;
  for (const paragraph of paragraphs) {
    const cleaned = paragraph.replace(/^(Q[:.)]\s*)/i, '').trim();
    if (cleaned.endsWith('?') && cleaned.length < 240) {
      if (current) pairs.push(current);
      current = { question: cleaned, answer: '' };
    } else if (current) {
      const answer = paragraph.replace(/^(A[:.)]\s*)/i, '').trim();
      current.answer = current.answer ? `${current.answer}\n\n${answer}` : answer;
    }
  }
  if (current) pairs.push(current);
  const usable = pairs.filter((p) => p.question && p.answer);
  return usable.length >= 2 ? usable : null;
}

export default function FaqPage() {
  const [faqs, setFaqs] = useState(null); // null = loading
  const [rawBody, setRawBody] = useState(null);
  const [search, setSearch] = useState('');
  const [openIndex, setOpenIndex] = useState(0);

  useEffect(() => {
    let cancelled = false;
    publicService
      .getContent('faq')
      .then((data) => {
        if (cancelled) return;
        const body = data?.content?.body;
        const parsed = body ? parseFaqBody(body) : null;
        if (parsed) {
          setFaqs(parsed);
        } else if (body) {
          // CMS content exists but is not Q&A shaped — show it verbatim.
          setRawBody(toParagraphs(body));
          setFaqs([]);
        } else {
          setFaqs(FALLBACK_FAQS);
        }
      })
      .catch(() => {
        if (!cancelled) setFaqs(FALLBACK_FAQS);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const visible = useMemo(() => {
    if (!faqs) return [];
    const term = search.trim().toLowerCase();
    if (!term) return faqs;
    return faqs.filter(
      (f) => f.question.toLowerCase().includes(term) || f.answer.toLowerCase().includes(term)
    );
  }, [faqs, search]);

  return (
    <>
      <PageHero
        eyebrow="Help centre"
        title="Frequently asked questions"
        subtitle="Match scores, applications, employer verification, and account basics — answered."
      >
        <div className="relative mt-6 max-w-xl">
          <Search className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-400" />
          <input
            type="search"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setOpenIndex(0);
            }}
            placeholder="Search questions…"
            aria-label="Search frequently asked questions"
            className="w-full rounded-2xl border border-ink-200 bg-white py-3 pl-11 pr-11 text-sm text-ink-900 shadow-soft placeholder:text-ink-400 focus-ring hover:border-ink-300"
          />
          {search && (
            <button
              type="button"
              onClick={() => setSearch('')}
              aria-label="Clear search"
              className="absolute right-3 top-1/2 -translate-y-1/2 rounded-full p-1 text-ink-400 hover:bg-ink-100 hover:text-ink-700"
            >
              <X className="h-4 w-4" />
            </button>
          )}
        </div>
      </PageHero>

      <PageBody className="max-w-3xl">
        {faqs === null ? (
          <div className="space-y-4" aria-busy="true">
            <SkeletonCard />
            <SkeletonCard />
          </div>
        ) : rawBody ? (
          <section className="surface p-6 sm:p-8">
            {rawBody.map((paragraph) => (
              <p key={paragraph.slice(0, 48)} className="mb-4 text-sm leading-relaxed text-ink-600 last:mb-0">
                {paragraph}
              </p>
            ))}
          </section>
        ) : visible.length === 0 ? (
          <div className="surface">
            <EmptyState
              icon={Search}
              title={`No answers match “${search.trim()}”`}
              description="Try different words, or send us your question directly."
              action={
                <div className="flex flex-wrap justify-center gap-3">
                  <Button variant="secondary" onClick={() => setSearch('')}>Clear search</Button>
                  <Link to="/contact">
                    <Button>Contact us</Button>
                  </Link>
                </div>
              }
            />
          </div>
        ) : (
          <div className="space-y-3">
            {visible.map((faq, i) => {
              const open = openIndex === i;
              return (
                <section key={faq.question} className="surface overflow-hidden">
                  <button
                    type="button"
                    onClick={() => setOpenIndex(open ? -1 : i)}
                    aria-expanded={open}
                    className="flex w-full items-center justify-between gap-4 px-6 py-4 text-left focus-ring"
                  >
                    <span className="font-medium text-ink-900">{faq.question}</span>
                    <ChevronDown
                      className={`h-5 w-5 shrink-0 text-ink-400 transition-transform ${open ? 'rotate-180' : ''}`}
                    />
                  </button>
                  {open && (
                    <div className="border-t border-ink-50 px-6 py-4">
                      {toParagraphs(faq.answer).map((paragraph) => (
                        <p key={paragraph.slice(0, 48)} className="mb-3 text-sm leading-relaxed text-ink-600 last:mb-0">
                          {paragraph}
                        </p>
                      ))}
                    </div>
                  )}
                </section>
              );
            })}
          </div>
        )}

        <p className="mt-8 text-center text-sm text-ink-500">
          Still stuck?{' '}
          <Link to="/contact" className="font-medium text-brand-600 hover:underline">
            Send us a message
          </Link>{' '}
          and we will reply by email.
        </p>
      </PageBody>
    </>
  );
}
