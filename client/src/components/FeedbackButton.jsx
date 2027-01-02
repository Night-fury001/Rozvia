import { useEffect, useRef, useState } from 'react';
import { useLocation } from 'react-router-dom';
import toast from 'react-hot-toast';
import { MessageSquarePlus, X, ImagePlus, Star, Send } from 'lucide-react';
import api, { getErrorMessage } from '../utils/axiosInstance';
import { useAuth } from '../context/AuthContext';

const CATEGORIES = [
  { value: 'BUG', label: 'Bug / problem' },
  { value: 'IDEA', label: 'Idea / suggestion' },
  { value: 'JOB', label: 'Job related' },
  { value: 'OTHER', label: 'Other' },
];

export default function FeedbackButton() {
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [category, setCategory] = useState('OTHER');
  const [rating, setRating] = useState(0);
  const [message, setMessage] = useState('');
  const [image, setImage] = useState(null);
  const [preview, setPreview] = useState('');
  const fileRef = useRef(null);
  const location = useLocation();
  const { user } = useAuth();

  useEffect(() => () => { if (preview) URL.revokeObjectURL(preview); }, [preview]);

  const pickImage = (file) => {
    if (!file) return;
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
      toast.error('Only JPG, PNG or WEBP image allowed.');
      return;
    }
    if (file.size > 3 * 1024 * 1024) {
      toast.error('Image is too big. Max 3 MB.');
      return;
    }
    setImage(file);
    setPreview(URL.createObjectURL(file));
  };

  const submit = async (e) => {
    e.preventDefault();
    if (message.trim().length < 3) { toast.error('Please write your feedback first.'); return; }
    setBusy(true);
    try {
      const fd = new FormData();
      fd.append('message', message.trim());
      fd.append('category', category);
      if (name.trim()) fd.append('name', name.trim());
      if (email.trim()) fd.append('email', email.trim());
      if (rating) fd.append('rating', String(rating));
      fd.append('pageUrl', window.location.href);
      fd.append('website_hp', '');
      if (image) fd.append('image', image);
      await api.post('/public/feedback', fd, { headers: { 'Content-Type': 'multipart/form-data' } });
      toast.success('Thank you! Your feedback is sent.');
      setOpen(false);
      setMessage(''); setImage(null); setPreview(''); setRating(0);
    } catch (err) {
      toast.error(getErrorMessage(err, 'Could not send feedback. Please try again.'));
    } finally { setBusy(false); }
  };

  const inputCls = 'w-full rounded-xl border border-cream-300 bg-white px-3.5 py-2.5 text-sm text-ink-900 outline-none focus:border-brand-600';

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-label="Give feedback"
        className="fixed right-3 bottom-[92px] md:bottom-6 md:right-6 z-40 flex items-center gap-2 rounded-full bg-brand-600 px-4 py-3 text-sm font-semibold text-white shadow-soft hover:bg-brand-700 active:scale-95 transition"
      >
        <MessageSquarePlus className="h-5 w-5" aria-hidden="true" />
        Feedback
      </button>

      {open && (
        <div className="fixed inset-0 z-[90] flex items-end sm:items-center justify-center bg-black/50 p-0 sm:p-4" role="dialog" aria-modal="true" aria-label="Send feedback">
          <form onSubmit={submit} className="w-full max-w-md max-h-[92dvh] overflow-y-auto rounded-t-3xl sm:rounded-3xl bg-[#fffaf0] p-5 shadow-soft">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2 className="text-lg font-display font-bold text-ink-900">Give feedback</h2>
                <p className="text-xs text-ink-500 mt-0.5">Tell us what is good or what is broken. Screenshot also welcome.</p>
              </div>
              <button type="button" onClick={() => setOpen(false)} aria-label="Close" className="rounded-full p-2 text-ink-500 hover:bg-cream-200">
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="mt-4 space-y-3">
              <div className="flex flex-wrap gap-2">
                {CATEGORIES.map((c) => (
                  <button key={c.value} type="button" onClick={() => setCategory(c.value)}
                    className={`rounded-full border px-3 py-1.5 text-xs font-medium ${category === c.value ? 'border-brand-600 bg-brand-600 text-white' : 'border-cream-300 text-ink-700 bg-white'}`}>
                    {c.label}
                  </button>
                ))}
              </div>

              <div className="flex items-center gap-1" aria-label="Rating">
                {[1, 2, 3, 4, 5].map((n) => (
                  <button key={n} type="button" onClick={() => setRating(rating === n ? 0 : n)} aria-label={`${n} star`}>
                    <Star className={`h-7 w-7 ${n <= rating ? 'fill-amber-400 text-amber-400' : 'text-ink-300'}`} />
                  </button>
                ))}
                <span className="ml-2 text-xs text-ink-500">Rating (optional)</span>
              </div>

              <textarea value={message} onChange={(e) => setMessage(e.target.value)} rows={4} maxLength={2000} required
                placeholder="Write your feedback here…" className={inputCls} />

              <input value={name} onChange={(e) => setName(e.target.value)} placeholder="Your name (optional)" className={inputCls} maxLength={100} />
              <input value={email} onChange={(e) => setEmail(e.target.value)} type="email"
                placeholder={user?.email ? `Email (optional) — logged in as ${user.email}` : 'Your email (optional)'} className={inputCls} />

              <input ref={fileRef} type="file" accept="image/jpeg,image/png,image/webp" className="hidden"
                onChange={(e) => pickImage(e.target.files?.[0])} />
              {preview ? (
                <div className="relative">
                  <img src={preview} alt="Feedback screenshot preview" className="max-h-48 w-full rounded-xl object-contain bg-white border border-cream-300" />
                  <button type="button" aria-label="Remove image"
                    onClick={() => { setImage(null); setPreview(''); if (fileRef.current) fileRef.current.value = ''; }}
                    className="absolute right-2 top-2 rounded-full bg-black/60 p-1.5 text-white">
                    <X className="h-4 w-4" />
                  </button>
                  <p className="mt-1 text-xs text-ink-500 truncate">{image?.name}</p>
                </div>
              ) : (
                <button type="button" onClick={() => fileRef.current?.click()}
                  className="flex w-full items-center justify-center gap-2 rounded-xl border border-dashed border-cream-300 bg-white px-3 py-3 text-sm font-medium text-ink-700 hover:border-brand-600">
                  <ImagePlus className="h-5 w-5" /> Add image / screenshot (optional, max 3 MB)
                </button>
              )}

              <button type="submit" disabled={busy}
                className="flex w-full items-center justify-center gap-2 rounded-full bg-brand-600 px-4 py-3 text-sm font-semibold text-white hover:bg-brand-700 disabled:opacity-60">
                <Send className="h-4 w-4" /> {busy ? 'Sending…' : 'Send feedback'}
              </button>
              <p className="text-center text-[11px] text-ink-400">Page: {location.pathname}</p>
            </div>
          </form>
        </div>
      )}
    </>
  );
}
