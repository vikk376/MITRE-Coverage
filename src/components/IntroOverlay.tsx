import { motion, AnimatePresence } from 'framer-motion';
import { useState, useEffect } from 'react';
import { ChevronRight } from 'lucide-react';

export default function IntroOverlay() {
  const [visible, setVisible] = useState(true);
  const [phase, setPhase] = useState(0);

  useEffect(() => {
    const seen = sessionStorage.getItem('intro-seen');
    if (seen) {
      setVisible(false);
      return;
    }
    const t1 = setTimeout(() => setPhase(1), 800);
    const t2 = setTimeout(() => setPhase(2), 1600);
    const t3 = setTimeout(() => setPhase(3), 2400);
    return () => {
      clearTimeout(t1);
      clearTimeout(t2);
      clearTimeout(t3);
    };
  }, []);

  const dismiss = () => {
    sessionStorage.setItem('intro-seen', '1');
    setVisible(false);
  };

  return (
    <AnimatePresence>
      {visible && (
        <motion.div
          initial={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.6 }}
          className="fixed inset-0 z-50 flex items-center justify-center pointer-events-auto"
          style={{ background: 'radial-gradient(circle at center, rgba(2,6,23,0.7) 0%, rgba(2,6,23,0.95) 70%)' }}
        >
          <div className="text-center px-6 max-w-3xl">
            <motion.div
              initial={{ opacity: 0, scale: 0.85 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ duration: 0.7, ease: 'easeOut' }}
              className="font-orbitron text-[10px] tracking-[0.6em] text-purple-400 mb-3"
            >
              CYBER THREAT INTELLIGENCE PLATFORM
            </motion.div>

            <motion.h1
              initial={{ y: 30, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              transition={{ duration: 0.8, delay: 0.2 }}
              className="font-orbitron text-5xl md:text-7xl font-black tracking-wider neon-text mb-3"
              style={{ filter: 'drop-shadow(0 0 30px rgba(0, 240, 255, 0.4))' }}
            >
              MITRE ATT&CK
            </motion.h1>

            <motion.div
              initial={{ y: 20, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              transition={{ duration: 0.8, delay: 0.4 }}
              className="font-orbitron text-2xl md:text-4xl tracking-[0.3em] neon-text-purple mb-8"
            >
              SOLAR SYSTEM
            </motion.div>

            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ duration: 0.6, delay: 0.7 }}
              className="space-y-1.5 mb-10 font-mono text-[11px] text-slate-400"
            >
              <BootLine done={phase >= 1}>INITIALIZING THREAT GRAPH ENGINE</BootLine>
              <BootLine done={phase >= 2}>LOADING MITRE TACTICS · TECHNIQUES · SUB-TECHNIQUES</BootLine>
              <BootLine done={phase >= 3}>GEMINI AI THREAT INTELLIGENCE READY</BootLine>
            </motion.div>

            <motion.button
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: phase >= 3 ? 1 : 0, y: phase >= 3 ? 0 : 10 }}
              transition={{ duration: 0.5 }}
              onClick={dismiss}
              className="inline-flex items-center gap-2 px-7 py-3 font-orbitron text-xs font-bold tracking-[0.3em] text-cyan-300 border-2 border-cyan-400 rounded hover:bg-cyan-400/10 hover:shadow-[0_0_30px_rgba(0,240,255,0.6)] transition-all"
            >
              ENTER THE GALAXY
              <ChevronRight className="w-4 h-4" />
            </motion.button>

            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: phase >= 3 ? 0.5 : 0 }}
              transition={{ delay: 0.5 }}
              className="font-mono text-[9px] text-slate-500 mt-6 tracking-widest"
            >
              CLICK TACTICS TO ZOOM · DRAG TO ROTATE · SCROLL TO ZOOM
            </motion.div>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

function BootLine({ done, children }: { done: boolean; children: React.ReactNode }) {
  return (
    <div className="flex items-center justify-center gap-3">
      <span className={`text-[10px] ${done ? 'text-green-400' : 'text-slate-600'}`}>
        {done ? '[ OK ]' : '[ ... ]'}
      </span>
      <span className={done ? 'text-slate-300' : 'text-slate-600'}>{children}</span>
    </div>
  );
}
