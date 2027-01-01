import { createContext, useContext, useEffect, useMemo, useRef, useState, useCallback } from 'react';

// Real-time rates: open.er-api.com (no key, daily, incl. AED) primary,
// Frankfurter fallback, then cached/static. Rates are per 1 USD.
export const COUNTRIES = [
  ['IN','India','INR'],['US','USA','USD'],['GB','UK','GBP'],['AE','UAE','AED'],
  ['EU','Europe','EUR'],['KW','Kuwait','KWD'],['BH','Bahrain','BHD'],['QA','Qatar','QAR'],
  ['SA','Saudi Arabia','SAR'],['OM','Oman','OMR'],['PK','Pakistan','PKR'],['MM','Myanmar','MMK'],
  ['CN','China','CNY'],['JP','Japan','JPY'],['BD','Bangladesh','BDT'],['NP','Nepal','NPR'],
  ['LK','Sri Lanka','LKR'],['AU','Australia','AUD'],['CA','Canada','CAD'],['SG','Singapore','SGD'],
  ['MY','Malaysia','MYR'],['TH','Thailand','THB'],['ID','Indonesia','IDR'],['PH','Philippines','PHP'],
  ['VN','Vietnam','VND'],['KR','South Korea','KRW'],['NZ','New Zealand','NZD'],['CH','Switzerland','CHF'],
  ['ZA','South Africa','ZAR'],['NG','Nigeria','NGN'],['KE','Kenya','KES'],['EG','Egypt','EGP'],
  ['TR','Turkey','TRY'],['RU','Russia','RUB'],['BR','Brazil','BRL'],['MX','Mexico','MXN'],
  ['AR','Argentina','ARS'],['CL','Chile','CLP'],['CO','Colombia','COP'],['PL','Poland','PLN'],
  ['SE','Sweden','SEK'],['NO','Norway','NOK'],['DK','Denmark','DKK'],['IL','Israel','ILS'],
].map(([code, label, currency]) => {
  let symbol = currency;
  try {
    symbol = new Intl.NumberFormat('en', { style: 'currency', currency })
      .formatToParts(1).find((x) => x.type === 'currency')?.value || currency;
  } catch { /* keep code */ }
  const flag = code === 'EU' ? '🇪🇺' : String.fromCodePoint(...[...code].map((c) => 127397 + c.charCodeAt(0)));
  return { code, label, currency, symbol, flag };
});
const STATIC_RATES = { USD: 1, INR: 93.63, GBP: 0.79, EUR: 0.92, AED: 3.67, KWD: 0.31, BHD: 0.38, QAR: 3.64, SAR: 3.75, OMR: 0.38, PKR: 280, MMK: 2100, CNY: 7.2, JPY: 155, BDT: 120, NPR: 134, LKR: 300, CAD: 1.36, AUD: 1.52, SGD: 1.34 };
const CACHE_KEY = 'rozvia-fx-rates';
const COUNTRY_KEY = 'rozvia-country';

function detectCountry() {
  try {
    const saved = localStorage.getItem(COUNTRY_KEY);
    if (saved && COUNTRIES.some((c) => c.code === saved)) return saved;
    const tz = Intl.DateTimeFormat().resolvedOptions().timeZone || '';
    const locale = navigator.language || '';
    if (tz === 'Asia/Kolkata' || /-IN$/i.test(locale)) return 'IN';
    if (tz === 'Asia/Dubai') return 'AE';
    if (tz.startsWith('Europe/London')) return 'GB';
    if (tz.startsWith('Europe/')) return 'EU';
    if (tz.startsWith('Australia/')) return 'AU';
    if (tz === 'Asia/Singapore') return 'SG';
    if (tz.startsWith('America/Toronto') || /-CA$/i.test(locale)) return 'CA';
    if (tz.startsWith('America/')) return 'US';
  } catch { /* ignore */ }
  return 'IN';
}

const CurrencyContext = createContext(null);

export function CurrencyProvider({ children }) {
  const [country, setCountryState] = useState(detectCountry);
  const [rates, setRates] = useState(STATIC_RATES);
  const [ratesDate, setRatesDate] = useState(null);
  const [ratesSource, setRatesSource] = useState('approx');

  useEffect(() => {
    let cancelled = false;
    try {
      const cached = JSON.parse(localStorage.getItem(CACHE_KEY) || 'null');
      if (cached && Date.now() - cached.at < 6 * 60 * 60 * 1000) {
        setRates(cached.rates); setRatesDate(cached.date); setRatesSource(cached.source);
        return undefined;
      }
    } catch { /* ignore */ }
    (async () => {
      try {
        const r = await fetch('https://open.er-api.com/v6/latest/USD');
        const j = await r.json();
        if (j.result !== 'success' || !j.rates?.INR) throw new Error('bad rates');
        const picked = { ...STATIC_RATES, ...j.rates }; // full 160+ currency table
        const date = (j.time_last_update_utc || '').slice(0, 16);
        if (!cancelled) { setRates(picked); setRatesDate(date); setRatesSource('live'); }
        localStorage.setItem(CACHE_KEY, JSON.stringify({ rates: picked, date, source: 'live', at: Date.now() }));
      } catch {
        try {
          const r = await fetch('https://api.frankfurter.dev/v1/latest?base=USD');
          const j = await r.json();
          const picked = { ...STATIC_RATES, ...j.rates, USD: 1 };
          if (!cancelled) { setRates(picked); setRatesDate(j.date); setRatesSource('live'); }
          localStorage.setItem(CACHE_KEY, JSON.stringify({ rates: picked, date: j.date, source: 'live', at: Date.now() }));
        } catch { /* static fallback stays */ }
      }
    })();
    return () => { cancelled = true; };
  }, []);

  const setCountry = useCallback((code) => {
    setCountryState(code);
    try { localStorage.setItem(COUNTRY_KEY, code); } catch { /* ignore */ }
  }, []);

  const value = useMemo(() => {
    const meta = COUNTRIES.find((c) => c.code === country) || COUNTRIES[0];
    const convert = (amount, from = 'USD') => {
      if (amount == null) return null;
      const fromRate = rates[from] || STATIC_RATES[from] || 1;
      const toRate = rates[meta.currency] || STATIC_RATES[meta.currency] || 1;
      return (amount / fromRate) * toRate;
    };
    const fmt = (amount, from) => {
      const v = convert(amount, from);
      if (v == null) return '';
      if (meta.currency === 'INR' && v >= 100000) return `₹${(v / 100000).toFixed(v >= 1000000 ? 0 : 1)} LPA`;
      return `${meta.symbol}${Math.round(v).toLocaleString(meta.currency === 'INR' ? 'en-IN' : 'en-US')}`;
    };
    const formatSalary = (min, max, currency = 'USD') => {
      if (!min && !max) return 'Not disclosed';
      const approx = currency !== meta.currency ? ' approx' : '';
      if (min && max) return `${fmt(min, currency)} – ${fmt(max, currency)}${approx}`;
      if (min) return `From ${fmt(min, currency)}${approx}`;
      return `Up to ${fmt(max, currency)}${approx}`;
    };
    return { country, setCountry, meta, rates, ratesDate, ratesSource, convert, formatSalary };
  }, [country, rates, ratesDate, ratesSource, setCountry]);

  return <CurrencyContext.Provider value={value}>{children}</CurrencyContext.Provider>;
}

export function useCurrency() {
  const ctx = useContext(CurrencyContext);
  if (!ctx) throw new Error('useCurrency must be used within CurrencyProvider');
  return ctx;
}

export function CurrencySelector({ className = '' }) {
  const { country, setCountry, meta, ratesDate, ratesSource } = useCurrency();
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState('');
  const [pos, setPos] = useState(null);
  const rootRef = useRef(null);
  const btnRef = useRef(null);
  const list = COUNTRIES.filter((c) =>
    `${c.label} ${c.currency} ${c.code}`.toLowerCase().includes(q.toLowerCase()));

  // Position the dropdown with fixed coordinates clamped inside the
  // viewport, so it never opens off-screen on mobile wherever the
  // selector sits (header, jobs filters, job-detail card).
  const toggle = () => {
    if (open) { setOpen(false); return; }
    const r = btnRef.current?.getBoundingClientRect();
    if (r) {
      const width = Math.min(256, window.innerWidth - 32);
      const left = Math.max(16, Math.min(r.left, window.innerWidth - width - 16));
      setPos({ left, top: r.bottom + 6, width });
    }
    setOpen(true);
  };

  useEffect(() => {
    if (!open) return undefined;
    const onDown = (e) => { if (rootRef.current && !rootRef.current.contains(e.target)) setOpen(false); };
    const onKey = (e) => { if (e.key === 'Escape') setOpen(false); };
    const onMove = (e) => { if (!rootRef.current?.contains(e.target)) setOpen(false); };
    document.addEventListener('mousedown', onDown);
    document.addEventListener('touchstart', onDown);
    document.addEventListener('keydown', onKey);
    window.addEventListener('resize', onMove);
    window.addEventListener('scroll', onMove, true);
    return () => {
      document.removeEventListener('mousedown', onDown);
      document.removeEventListener('touchstart', onDown);
      document.removeEventListener('keydown', onKey);
      window.removeEventListener('resize', onMove);
      window.removeEventListener('scroll', onMove, true);
    };
  }, [open]);

  return (
    <span ref={rootRef} className={`relative inline-flex items-center gap-1.5 ${className}`}>
      <button ref={btnRef} type="button" onClick={toggle} aria-label="Country / currency" aria-expanded={open}
        className="rounded-full border border-ink-200 bg-[#fffaf0] px-2.5 py-1.5 text-xs font-semibold text-ink-700">
        {meta.flag} {meta.label} {meta.symbol}
      </button>
      {ratesDate && <span className="hidden xl:inline text-[10px] text-ink-400">rates {ratesSource} · {ratesDate}</span>}
      {open && pos && (
        <span style={{ left: pos.left, top: pos.top, width: pos.width }}
          className="fixed z-[100] block max-w-[calc(100vw-2rem)] rounded-2xl border border-ink-200 bg-[#fffaf0] p-2 shadow-lg">
          <input autoFocus value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search country / currency…"
            className="w-full rounded-xl border border-ink-200 px-3 py-2 text-sm mb-1" />
          <span className="block max-h-64 overflow-y-auto">
            {list.map((c) => (
              <button key={c.code} type="button"
                onClick={() => { setCountry(c.code); setOpen(false); setQ(''); }}
                className={`flex w-full items-center gap-2 rounded-xl px-3 py-2 text-left text-sm hover:bg-ink-100 ${c.code === country ? 'font-bold text-brand-700' : 'text-ink-700'}`}>
                <span>{c.flag}</span><span className="flex-1">{c.label}</span>
                <span className="text-xs text-ink-400">{c.currency} {c.symbol}</span>
              </button>
            ))}
            {!list.length && <span className="block px-3 py-2 text-sm text-ink-400">No match</span>}
          </span>
        </span>
      )}
    </span>
  );
}
