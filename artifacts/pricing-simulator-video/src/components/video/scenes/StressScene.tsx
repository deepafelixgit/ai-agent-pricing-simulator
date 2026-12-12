import { motion } from 'framer-motion';
import { Ticker } from './Ticker';

const ease = [0.2, 0.8, 0.2, 1] as const;

export function StressScene() {
  return (
    <motion.div className="absolute inset-0 grid" style={{ gridTemplateColumns: '1fr 1.25fr', padding: '10vh 9vw', columnGap: '5vw' }}
      initial={{ scale: 0.85, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ duration: 0.6, ease }}
      exit={{ x: '-10vw', opacity: 0, transition: { duration: 0.5, ease } }}>
      <div className="flex flex-col justify-center">
        <div className="eyebrow" style={{ color: 'var(--red)' }}>stress test · 5x heavy user</div>
        <div className="serif" style={{ fontSize: '9vmin', lineHeight: 0.98, marginTop: '2vmin' }}>Your best customer<br /><span style={{ fontStyle: 'italic', color: 'var(--red)' }}>costs money.</span></div>
        <motion.div className="mono" style={{ fontSize: '2.3vmin', color: 'var(--ink-soft)', marginTop: '3vmin' }}
          initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 1 }}>
          Core · 80 tasks/mo · 30% buy overage<br />after 2.9% card fees + $2.00 support
        </motion.div>
      </div>
      <div className="flex flex-col justify-center" style={{ fontSize: '6vmin' }}>
        {[
          { l: 'Revenue', v: 38.9, d: 0.5 },
          { l: 'COGS', v: 36.08, d: 1.1, c: 'var(--ember)' },
          { l: 'Gross margin', v: 2.82, d: 1.8 },
        ].map((r) => (
          <motion.div key={r.l} className="flex justify-between items-baseline" style={{ borderBottom: '2px solid var(--rule)', padding: '1.4vh 0', color: r.c }}
            initial={{ opacity: 0, x: 30 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: r.d, duration: 0.5, ease }}>
            <span className="serif" style={{ fontSize: '3.8vmin' }}>{r.l}</span><Ticker to={r.v} delay={r.d} />
          </motion.div>
        ))}
        <motion.div className="flex justify-between items-baseline relative" style={{ padding: '2vh 0', color: 'var(--red)' }}
          initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 2.6 }}>
          <span className="serif" style={{ fontSize: '4.2vmin' }}>Contribution</span>
          <span style={{ fontSize: '11vmin', fontWeight: 600 }}><Ticker from={2.82} to={-0.31} delay={2.7} duration={1.4} /></span>
          <motion.div className="absolute" style={{ left: 0, right: 0, bottom: 0, height: 6, background: 'var(--red)', transformOrigin: 'left' }}
            initial={{ scaleX: 0 }} animate={{ scaleX: 1 }} transition={{ delay: 4.1, duration: 0.6, ease }} />
        </motion.div>
      </div>
    </motion.div>
  );
}
