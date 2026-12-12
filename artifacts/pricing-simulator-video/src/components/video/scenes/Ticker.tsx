import { useEffect, useState } from 'react';
import { animate } from 'framer-motion';

export function Ticker({ to, from = 0, delay = 0, duration = 1.2, decimals = 2, prefix = '$', suffix = '' }: {
  to: number; from?: number; delay?: number; duration?: number; decimals?: number; prefix?: string; suffix?: string;
}) {
  const [v, setV] = useState(from);
  useEffect(() => {
    const c = animate(from, to, { delay, duration, ease: [0.2, 0.8, 0.2, 1], onUpdate: setV });
    return () => c.stop();
  }, [from, to, delay, duration]);
  const sign = v < 0 ? '-' : '';
  return <span className="mono">{sign}{prefix}{Math.abs(v).toFixed(decimals)}{suffix}</span>;
}
