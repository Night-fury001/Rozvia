import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { Home, RotateCcw, Wrench } from 'lucide-react';
import Button from '../../components/ui/Button';

export default function MaintenancePage() {
  return (
    <div className="flex min-h-[calc(100vh-73px)] items-center justify-center px-6 py-16">
      <motion.div
        initial={{ opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.4 }}
        className="max-w-md text-center"
      >
        <div className="mx-auto mb-5 flex h-16 w-16 items-center justify-center rounded-3xl bg-amber-50 text-amber-600">
          <Wrench className="h-8 w-8" />
        </div>
        <p className="text-xs font-semibold uppercase tracking-[0.18em] text-rust-500">Scheduled maintenance</p>
        <h1 className="mt-2 font-display text-3xl font-bold text-ink-900">We&apos;ll be right back</h1>
        <p className="mt-2 text-sm leading-relaxed text-ink-500">
          TalentMatch AI is briefly offline while we make improvements. Your account, profile, and
          applications are safe. Please check back shortly — no action is needed from you.
        </p>
        <div className="mt-6 flex flex-wrap justify-center gap-3">
          <Button icon={RotateCcw} onClick={() => window.location.reload()}>
            Check again
          </Button>
          <Link to="/">
            <Button variant="secondary" icon={Home}>Back home</Button>
          </Link>
        </div>
        <p className="mt-6 text-sm text-ink-500">
          Urgent question?{' '}
          <Link to="/contact" className="font-medium text-brand-600 hover:underline">
            Contact us
          </Link>
        </p>
      </motion.div>
    </div>
  );
}
