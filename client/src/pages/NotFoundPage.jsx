import { Link, useNavigate } from 'react-router-dom';
import { useState } from 'react';
import { motion } from 'framer-motion';
import { Compass } from 'lucide-react';
import Button from '../components/ui/Button';

export default function NotFoundPage() {
  const [query, setQuery] = useState('');
  const navigate = useNavigate();
  return (
    <div className="min-h-[calc(100vh-73px)] flex items-center justify-center px-6">
      <motion.div
        initial={{ opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.4 }}
        className="text-center"
      >
        <div className="mx-auto mb-5 flex h-16 w-16 items-center justify-center rounded-3xl bg-brand-50 text-brand-500">
          <Compass className="w-8 h-8" />
        </div>
        <h1 className="text-3xl font-display font-bold text-ink-900">Lost the trail</h1>
        <p className="mt-2 text-sm text-ink-500">We couldn&apos;t find the page you were looking for.</p>
        <form
          className="mt-6 flex gap-2 justify-center"
          onSubmit={(e) => { e.preventDefault(); navigate(query.trim() ? `/jobs?search=${encodeURIComponent(query.trim())}` : '/jobs'); }}
        >
          <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search jobs instead…"
            className="w-64 rounded-full border border-ink-200 px-4 py-2.5 text-sm outline-none focus:border-brand-500" />
          <Button type="submit">Search</Button>
        </form>
        <Link to="/">
          <Button variant="secondary" className="mt-4">Back home</Button>
        </Link>
      </motion.div>
    </div>
  );
}
