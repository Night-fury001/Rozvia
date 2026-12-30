import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { Home, RotateCcw, ServerCrash } from 'lucide-react';
import Button from '../../components/ui/Button';

export default function ServerErrorPage() {
  return (
    <div className="flex min-h-[calc(100vh-73px)] items-center justify-center px-6 py-16">
      <motion.div
        initial={{ opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.4 }}
        className="max-w-md text-center"
      >
        <div className="mx-auto mb-5 flex h-16 w-16 items-center justify-center rounded-3xl bg-rust-50 text-rust-500">
          <ServerCrash className="h-8 w-8" />
        </div>
        <p className="text-xs font-semibold uppercase tracking-[0.18em] text-rust-500">500 · Server error</p>
        <h1 className="mt-2 font-display text-3xl font-bold text-ink-900">Something broke on our side</h1>
        <p className="mt-2 text-sm leading-relaxed text-ink-500">
          This is not your fault. Your account and applications are safe — please try again in a moment.
          If it keeps happening, tell us what you were doing and we will look into it.
        </p>
        <div className="mt-6 flex flex-wrap justify-center gap-3">
          <Button icon={RotateCcw} onClick={() => window.location.reload()}>
            Retry
          </Button>
          <Link to="/">
            <Button variant="secondary" icon={Home}>Back home</Button>
          </Link>
        </div>
        <p className="mt-6 text-sm text-ink-500">
          Still stuck?{' '}
          <Link to="/contact?subject=Bug%20report" className="font-medium text-brand-600 hover:underline">
            Report the problem
          </Link>
        </p>
      </motion.div>
    </div>
  );
}
