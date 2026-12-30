import { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import toast from 'react-hot-toast';
import { CheckCircle2, HelpCircle, Mail, Send } from 'lucide-react';
import { publicService } from '../../services/publicService';
import { getErrorMessage, getFieldErrors } from '../../utils/axiosInstance';
import { useAuth } from '../../context/AuthContext';
import Button from '../../components/ui/Button';
import Input from '../../components/ui/Input';
import Select from '../../components/ui/Select';
import TextArea from '../../components/ui/TextArea';
import { PageHero, PageBody } from './_shared';

const SUBJECT_OPTIONS = [
  { value: 'General question', label: 'General question' },
  { value: 'Account help', label: 'Account help' },
  { value: 'Employer / hiring', label: 'Employer / hiring' },
  { value: 'Report a job or company', label: 'Report a job or company' },
  { value: 'Pricing question', label: 'Pricing question' },
  { value: 'Bug report', label: 'Bug report' },
  { value: 'Other', label: 'Other' },
];

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function validate(values) {
  const errors = {};
  if (values.name.trim().length < 2) errors.name = 'Please enter your name.';
  if (!EMAIL_RE.test(values.email.trim())) errors.email = 'Please enter a valid email address.';
  if (!values.subject.trim()) errors.subject = 'Please choose a subject.';
  if (values.message.trim().length < 10) errors.message = 'Please write at least 10 characters so we can help.';
  if (values.message.length > 5000) errors.message = 'Please keep your message under 5,000 characters.';
  return errors;
}

export default function ContactPage() {
  const { user } = useAuth();
  const [searchParams] = useSearchParams();
  const presetSubject = searchParams.get('subject') || '';

  const [values, setValues] = useState({
    name: user?.fullName || user?.name || '',
    email: user?.email || '',
    subject: SUBJECT_OPTIONS.some((o) => o.value === presetSubject) ? presetSubject : '',
    website_hp: '',
    message: presetSubject && !SUBJECT_OPTIONS.some((o) => o.value === presetSubject)
      ? `Regarding: ${presetSubject}\n\n`
      : '',
  });
  const [errors, setErrors] = useState({});
  const [isSending, setIsSending] = useState(false);
  const [sent, setSent] = useState(false);

  const setField = (field) => (e) => {
    setValues((v) => ({ ...v, [field]: e.target.value }));
    setErrors((prev) => ({ ...prev, [field]: undefined }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    const validation = validate(values);
    setErrors(validation);
    if (Object.keys(validation).length > 0) return;

    setIsSending(true);
    try {
      await publicService.sendContactMessage({
        name: values.name.trim(),
        email: values.email.trim(),
        subject: values.subject.trim(),
        message: values.message.trim(),
        website_hp: values.website_hp,
      });
      setSent(true);
      toast.success('Message sent. We will get back to you by email.');
    } catch (err) {
      const fieldErrors = getFieldErrors(err);
      if (Object.keys(fieldErrors).length > 0) setErrors(fieldErrors);
      toast.error(getErrorMessage(err, 'We could not send your message. Please try again.'));
    } finally {
      setIsSending(false);
    }
  };

  const sendAnother = () => {
    setValues((v) => ({ ...v, subject: '', message: '' }));
    setErrors({});
    setSent(false);
  };

  return (
    <>
      <PageHero
        eyebrow="Contact"
        title="Talk to the Rozvia team"
        subtitle="Questions about your account, hiring, pricing, or a listing that looks wrong — send us a message and we will reply by email."
      />

      <PageBody>
        <div className="grid gap-6 lg:grid-cols-[1fr_320px]">
          <section className="surface p-6 sm:p-8">
            {sent ? (
              <div className="flex flex-col items-center py-10 text-center" role="status">
                <span className="flex h-16 w-16 items-center justify-center rounded-3xl bg-brand-50 text-brand-500">
                  <CheckCircle2 className="h-8 w-8" />
                </span>
                <h2 className="mt-4 font-display text-2xl font-bold text-ink-900">Message sent</h2>
                <p className="mt-2 max-w-sm text-sm leading-relaxed text-ink-500">
                  Thanks, {values.name.trim().split(' ')[0] || 'there'}. We have your message about
                  “{values.subject}” and will reply to {values.email.trim()}.
                </p>
                <div className="mt-6 flex flex-wrap justify-center gap-3">
                  <Button variant="secondary" onClick={sendAnother}>Send another message</Button>
                  <Link to="/jobs">
                    <Button variant="ghost">Browse jobs</Button>
                  </Link>
                </div>
              </div>
            ) : (
              <form onSubmit={handleSubmit} noValidate className="space-y-4">
                <input type="text" name="website_hp" value={values.website_hp} onChange={setField('website_hp')} tabIndex={-1} autoComplete="off" aria-hidden="true" className="hidden" />
                <div className="grid gap-4 sm:grid-cols-2">
                  <Input
                    id="contact-name"
                    name="name"
                    label="Your name"
                    autoComplete="name"
                    placeholder="e.g. Priya Sharma"
                    value={values.name}
                    onChange={setField('name')}
                    error={errors.name}
                  />
                  <Input
                    id="contact-email"
                    name="email"
                    type="email"
                    label="Email address"
                    autoComplete="email"
                    placeholder="you@example.com"
                    value={values.email}
                    onChange={setField('email')}
                    error={errors.email}
                    hint="We only use this to reply to you."
                  />
                </div>
                <Select
                  id="contact-subject"
                  name="subject"
                  label="Subject"
                  placeholder="What is this about?"
                  options={SUBJECT_OPTIONS}
                  value={values.subject}
                  onChange={setField('subject')}
                  error={errors.subject}
                />
                <TextArea
                  id="contact-message"
                  name="message"
                  label="Message"
                  rows={7}
                  placeholder="Tell us what you need help with. If it is about a job or company, include its name or link."
                  value={values.message}
                  onChange={setField('message')}
                  error={errors.message}
                  hint={`${values.message.length}/5,000 characters`}
                />
                <Button type="submit" icon={Send} isLoading={isSending} className="w-full sm:w-auto">
                  {isSending ? 'Sending…' : 'Send message'}
                </Button>
              </form>
            )}
          </section>

          <aside className="space-y-4">
            <section className="surface p-6">
              <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-brand-50 text-brand-600">
                <HelpCircle className="h-5 w-5" />
              </span>
              <h2 className="mt-3 font-semibold text-ink-900">Check the FAQ first</h2>
              <p className="mt-1.5 text-sm leading-relaxed text-ink-500">
                Match scores, employer verification, pricing, and account basics are answered there.
              </p>
              <Link to="/faq" className="mt-3 inline-block text-sm font-medium text-brand-600 hover:underline">
                Read the FAQ →
              </Link>
            </section>
            <section className="surface p-6">
              <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-rust-50 text-rust-500">
                <Mail className="h-5 w-5" />
              </span>
              <h2 className="mt-3 font-semibold text-ink-900">Reporting something?</h2>
              <p className="mt-1.5 text-sm leading-relaxed text-ink-500">
                Choose “Report a job or company” as the subject and include the listing name. Our admin
                team reviews reports and can remove listings that break the rules.
              </p>
            </section>
          </aside>
        </div>
      </PageBody>
    </>
  );
}
