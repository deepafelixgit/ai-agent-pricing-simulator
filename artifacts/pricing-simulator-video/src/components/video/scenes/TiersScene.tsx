import { motion } from 'framer-motion';

const ease = [0.2, 0.8, 0.2, 1] as const;
const TIERS = [
  { name: 'Simple', price: 0.25, cost: 0.14, m: '44%' },
  { name: 'Standard', price: 1.0, cost: 0.72, m: '28%' },
  { name: 'Complex', price: 3.0, cost: 2.8, m: '7%', bad: true },
];

export function TiersScene() {
  return (
    <motion.div className="absolute inset-0" style={{ padding: '9vh 9vw' }}
      initial={{ y: '10vh', opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ duration: 0.6, ease }}
      exit={{ scale: 1.5, opacity: 0, transition: { duration: 0.55, ease: [0.7, 0, 0.8, 0.4] } }}>
      <div className="eyebrow">task effort · credit price vs unit cost</div>
      <div className="serif" style={{ fontSize: '7.4vmin', marginTop: '1vmin' }}>Not every task earns the same.</div>
      <div style={{ marginTop: '6vh' }} className="flex flex-col gap-[5vh]">
        {TIERS.map((t, i) => (
          <motion.div key={t.name} className="grid items-center" style={{ gridTemplateColumns: '18vw 1fr 12vw', columnGap: '2vw' }}
            initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.4 + i * 0.3 }}>
            <div className="serif" style={{ fontSize: '4.6vmin', color: t.bad ? 'var(--red)' : 'var(--ink)' }}>{t.name}</div>
            <div className="flex flex-col gap-[0.8vh]">
              <motion.div className="mono flex items-center" style={{ height: '3.6vh', width: `${(t.price / 3) * 100}%`, minWidth: '9vw', background: 'var(--ink)', color: 'var(--paper)', fontSize: '2vmin', paddingLeft: '1vmin', transformOrigin: 'left' }}
                initial={{ scaleX: 0 }} animate={{ scaleX: 1 }} transition={{ delay: 0.5 + i * 0.3, duration: 0.8, ease }}>credit ${t.price.toFixed(2)}</motion.div>
              <motion.div className="mono flex items-center" style={{ height: '3.6vh', width: `${(t.cost / 3) * 100}%`, minWidth: '9vw', background: 'var(--ember)', color: 'var(--paper)', fontSize: '2vmin', paddingLeft: '1vmin', transformOrigin: 'left' }}
                initial={{ scaleX: 0 }} animate={{ scaleX: 1 }} transition={{ delay: 0.8 + i * 0.3, duration: 0.8, ease }}>cost ${t.cost.toFixed(2)}</motion.div>
            </div>
            <motion.div className="mono text-right" style={{ fontSize: '6vmin', color: t.bad ? 'var(--red)' : 'var(--blue)' }}
              initial={{ scale: 1.6, opacity: 0 }} animate={t.bad ? { scale: [1.6, 1, 1.12, 1], opacity: 1 } : { scale: 1, opacity: 1 }}
              transition={{ delay: 1.6 + i * 0.3, duration: t.bad ? 1.2 : 0.5 }}>{t.m}</motion.div>
          </motion.div>
        ))}
      </div>
    </motion.div>
  );
}
