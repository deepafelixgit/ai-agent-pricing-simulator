import { motion } from 'framer-motion';

const ease = [0.2, 0.8, 0.2, 1] as const;

export function FinaleScene() {
  return (
    <motion.div className="absolute inset-0 flex flex-col justify-center" style={{ background: 'var(--ink)', color: 'var(--paper)', padding: '0 9vw', transformOrigin: 'center' }}
      initial={{ scaleY: 0.02 }} animate={{ scaleY: 1 }} transition={{ duration: 0.6, ease }}
      exit={{ opacity: 0, transition: { duration: 0.4 } }}>
      <motion.div className="eyebrow" style={{ color: 'rgba(247,244,236,.6)' }} initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.5 }}>
        Vector Build · AI Agent Pricing Simulator
      </motion.div>
      <div className="serif" style={{ fontSize: '13vmin', lineHeight: 1, marginTop: '2vmin', overflow: 'hidden' }}>
        <motion.div initial={{ y: '110%' }} animate={{ y: 0 }} transition={{ delay: 0.6, duration: 0.9, ease }}>Price it before</motion.div>
      </div>
      <div className="serif" style={{ fontSize: '13vmin', lineHeight: 1, overflow: 'hidden', fontStyle: 'italic', color: 'var(--ember)' }}>
        <motion.div initial={{ y: '110%' }} animate={{ y: 0 }} transition={{ delay: 0.8, duration: 0.9, ease }}>you ship it.</motion.div>
      </div>
      <motion.div className="mono flex gap-[3vw]" style={{ fontSize: '2.4vmin', marginTop: '5vmin', color: 'rgba(247,244,236,.85)' }}
        initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 1.5, duration: 0.5 }}>
        <span>Scenarios</span><span>·</span><span>Sensitivity</span><span>·</span><span>AI memo, every number verified</span>
      </motion.div>
      <motion.div style={{ position: 'absolute', bottom: '6vh', left: '9vw', fontSize: '1.8vmin', color: 'rgba(247,244,236,.55)' }}
        initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 1.9 }}>
        Illustrative model with fictional data. Not any company's actual financials.
      </motion.div>
    </motion.div>
  );
}
