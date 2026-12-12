import { motion } from 'framer-motion';

const ease = [0.2, 0.8, 0.2, 1] as const;
const PLANS = [
  { name: 'Free', price: 0, credits: 5, share: '75%', h: 0.14 },
  { name: 'Core', price: 20, credits: 25, share: '18%', h: 0.42, hot: true },
  { name: 'Pro', price: 100, credits: 100, share: '6%', h: 0.68 },
  { name: 'Enterprise', price: 400, credits: 350, share: '1%', h: 0.95 },
];

export function PlansScene() {
  return (
    <motion.div className="absolute inset-0" style={{ padding: '8vh 9vw' }}
      initial={{ x: '12vw', opacity: 0 }} animate={{ x: 0, opacity: 1 }} transition={{ duration: 0.7, ease }}
      exit={{ x: '-14vw', opacity: 0, transition: { duration: 0.5, ease } }}>
      <div className="flex items-end justify-between">
        <div className="serif" style={{ fontSize: '8vmin', lineHeight: 1 }}>Four plans. <span style={{ fontStyle: 'italic', color: 'var(--ink-soft)' }}>One credit system.</span></div>
        <div className="eyebrow">1,000,000 users · monthly</div>
      </div>
      <div className="absolute flex items-end gap-[3vw]" style={{ left: '9vw', right: '9vw', bottom: '10vh', top: '27vh' }}>
        {PLANS.map((p, i) => (
          <div key={p.name} className="flex-1 h-full flex flex-col justify-end">
            <motion.div style={{ transformOrigin: 'bottom', height: `${p.h * 100}%`, background: p.hot ? 'var(--ember)' : 'var(--ink)', color: 'var(--paper)', padding: '2vmin', position: 'relative' }}
              initial={{ scaleY: 0 }} animate={{ scaleY: 1 }} transition={{ delay: 0.5 + i * 0.15, duration: 0.9, ease }}>
              <div className="mono" style={{ fontSize: '4.6vmin', fontWeight: 500 }}>${p.price}</div>
              <div className="mono" style={{ fontSize: '1.9vmin', opacity: 0.75 }}>${p.credits} credits</div>
            </motion.div>
            <div style={{ borderTop: '3px solid var(--ink)', paddingTop: '1.2vmin' }} className="flex justify-between">
              <span className="serif" style={{ fontSize: '3.6vmin' }}>{p.name}</span>
              <span className="mono" style={{ fontSize: '2.4vmin', color: 'var(--ink-soft)' }}>{p.share}</span>
            </div>
          </div>
        ))}
      </div>
      <motion.div className="absolute mono" style={{ left: '30vw', top: '33vh', fontSize: '2.6vmin', background: 'var(--paper)', border: '2px solid var(--ember)', padding: '1.2vmin 1.8vmin', color: 'var(--ink)' }}
        initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 2.8, duration: 0.6, ease }}>
        Core break-even: <b style={{ color: 'var(--ember)' }}>22.1 tasks/mo</b>
      </motion.div>
    </motion.div>
  );
}
