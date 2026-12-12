import { motion } from 'framer-motion';

const ease = [0.2, 0.8, 0.2, 1] as const;
const ROWS = [
  { n: 'Baseline', v: 39.5 },
  { n: 'Raise Core price 20%', v: 42.5, best: true },
  { n: 'Cut Core credits 25%', v: 39.5 },
  { n: 'Route Simple to cheaper model', v: 41.1 },
  { n: 'Usage grows 50%, no price change', v: 20.0, bad: true },
];

export function ScenariosScene() {
  return (
    <motion.div className="absolute inset-0" style={{ padding: '9vh 9vw' }}
      initial={{ x: '12vw', opacity: 0 }} animate={{ x: 0, opacity: 1 }} transition={{ duration: 0.6, ease }}
      exit={{ scaleY: 0.1, opacity: 0, transition: { duration: 0.5, ease } }}>
      <div className="flex justify-between items-end">
        <div className="serif" style={{ fontSize: '7.4vmin' }}>Test the move <span style={{ fontStyle: 'italic' }}>before</span> you make it.</div>
        <div className="eyebrow">gross margin %</div>
      </div>
      <div style={{ marginTop: '5vh' }}>
        {ROWS.map((r, i) => (
          <motion.div key={r.n} className="grid items-center" style={{ gridTemplateColumns: '32vw 1fr 9vw', borderTop: '1.5px solid var(--rule)', padding: '1.9vh 0' }}
            initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.3 + i * 0.18, duration: 0.45, ease }}>
            <span style={{ fontSize: '2.9vmin', color: r.bad ? 'var(--red)' : 'var(--ink)', fontWeight: r.best || r.bad ? 600 : 400 }}>{r.n}</span>
            <div style={{ height: '3vh' }}>
              <motion.div style={{ height: '100%', width: `${(r.v / 45) * 100}%`, background: r.bad ? 'var(--red)' : r.best ? 'var(--blue)' : 'var(--ink)', transformOrigin: 'left' }}
                initial={{ scaleX: 0 }} animate={r.bad ? { scaleX: [0, 39.5 / 20, 39.5 / 20, 1] } : { scaleX: 1 }}
                transition={r.bad ? { delay: 0.6 + i * 0.18, duration: 2.2, times: [0, 0.3, 0.55, 1], ease: 'easeInOut' } : { delay: 0.6 + i * 0.18, duration: 0.8, ease }} />
            </div>
            <span className="mono text-right" style={{ fontSize: '3.6vmin', color: r.bad ? 'var(--red)' : r.best ? 'var(--blue)' : 'var(--ink)' }}>{r.v.toFixed(1)}%</span>
          </motion.div>
        ))}
      </div>
    </motion.div>
  );
}
