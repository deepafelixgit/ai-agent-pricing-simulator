import { motion } from 'framer-motion';
import { Ticker } from './Ticker';

const ease = [0.2, 0.8, 0.2, 1] as const;

export function HookScene() {
  return (
    <motion.div className="absolute inset-0 flex flex-col justify-center" style={{ padding: '0 9vw' }}
      initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0, y: '-8vh', transition: { duration: 0.5, ease } }}>
      <motion.div className="eyebrow" initial={{ opacity: 0, x: -20 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: 0.2, duration: 0.6 }}>
        Vector Build · Core plan · per user
      </motion.div>
      <div className="serif" style={{ fontSize: '17vmin', lineHeight: 1, marginTop: '2vmin', overflow: 'hidden' }}>
        <motion.div initial={{ y: '110%' }} animate={{ y: 0 }} transition={{ delay: 0.35, duration: 0.9, ease }}>$20 a month.</motion.div>
      </div>
      <motion.div className="serif" style={{ fontSize: '8vmin', fontStyle: 'italic', color: 'var(--ember)', marginTop: '1vmin' }}
        initial={{ opacity: 0, y: 30 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 1.6, duration: 0.8, ease }}>
        So what does it cost you?
      </motion.div>
      <motion.div style={{ height: 3, background: 'var(--ink)', transformOrigin: 'left', marginTop: '4vmin', width: '82vw' }}
        initial={{ scaleX: 0 }} animate={{ scaleX: 1 }} transition={{ delay: 2.3, duration: 1.1, ease }} />
      <motion.div className="flex gap-[6vw]" style={{ marginTop: '2.5vmin', fontSize: '4.4vmin' }}
        initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 2.6 }}>
        <div><div className="eyebrow">credit / task</div><Ticker to={1.1} delay={2.7} /></div>
        <div><div className="eyebrow">COGS / task</div><span style={{ color: 'var(--ember)' }}><Ticker to={0.904} decimals={3} delay={3.0} /></span></div>
        <div><div className="eyebrow">cost-to-credit</div><Ticker to={82.2} prefix="" suffix="%" decimals={1} delay={3.3} /></div>
      </motion.div>
    </motion.div>
  );
}
