import { motion } from 'framer-motion';
import { Shield, Activity, Cpu, Radio, Network } from 'lucide-react';
import { useStore, selectStats } from '../store/useStore';
import { isApiConfigured } from '../services/gemini';

export default function HUD() {
  const stats = useStore(selectStats);
  const bundleStatus = useStore((s) => s.bundleStatus);
  const mitreVersion = useStore((s) => s.bundle?.version);
  const apiOk = isApiConfigured();

  // While the STIX bundle streams in, render dashes — the real numbers will
  // pop in as soon as parsing completes.
  const tacticsCount = stats?.tactics ?? '—';
  const techniquesCount = stats?.techniques ?? '—';
  const subTechCount = stats?.subTechniques ?? '—';
  const criticalCount = stats?.critical ?? '—';

  return (
    <motion.div
      initial={{ y: -50, opacity: 0 }}
      animate={{ y: 0, opacity: 1 }}
      transition={{ duration: 0.6, ease: 'easeOut' }}
      className="absolute top-0 left-0 right-0 z-30 flex items-center justify-between px-6 py-3 glass border-b border-cyan-500/20"
    >
      {/* Logo */}
      <div className="flex items-center gap-3">
        <div className="relative">
          <Shield className="w-7 h-7 text-cyan-400" />
          <div className="absolute inset-0 blur-md bg-cyan-400 opacity-50 -z-10" />
        </div>
        <div>
          <div className="font-orbitron text-base font-bold tracking-[0.25em] neon-text">
            MITRE ATT&CK
          </div>
          <div className="font-orbitron text-[9px] tracking-[0.4em] text-purple-400/70 -mt-0.5">
            SOLAR SYSTEM {mitreVersion ? `· ATT&CK ${mitreVersion}` : '· LIVE'}
          </div>
        </div>
      </div>

      {/* Center Stats */}
      <div className="hidden md:flex items-center gap-6">
        <Stat icon={<Network className="w-3.5 h-3.5" />}  label="TACTICS"    value={String(tacticsCount)}    color="cyan" />
        <Stat icon={<Activity className="w-3.5 h-3.5" />} label="TECHNIQUES" value={String(techniquesCount)} color="purple" />
        <Stat icon={<Radio className="w-3.5 h-3.5" />}    label="SUB-TECH"   value={String(subTechCount)}    color="pink" />
        <Stat icon={<Cpu className="w-3.5 h-3.5" />}      label="CRITICAL"   value={String(criticalCount)}   color="red" />
      </div>

      {/* MITRE bundle + AI status pills */}
      <div className="flex items-center gap-2">
        <div className="flex items-center gap-2 px-3 py-1.5 rounded glass border border-purple-500/20">
          <span
            className={`w-1.5 h-1.5 rounded-full animate-pulse ${
              bundleStatus === 'ready'
                ? 'bg-green-400'
                : bundleStatus === 'loading'
                  ? 'bg-cyan-400'
                  : bundleStatus === 'error'
                    ? 'bg-red-400'
                    : 'bg-orange-400'
            }`}
          />
          <span className="font-orbitron text-[10px] tracking-wider text-slate-300">
            MITRE {bundleStatus === 'ready' ? 'LIVE' : bundleStatus === 'loading' ? 'SYNC' : bundleStatus === 'error' ? 'ERR' : 'IDLE'}
          </span>
        </div>
        <div className="flex items-center gap-2 px-3 py-1.5 rounded glass border border-cyan-500/20">
          <span
            className={`w-1.5 h-1.5 rounded-full ${apiOk ? 'bg-green-400' : 'bg-orange-400'} animate-pulse`}
          />
          <span className="font-orbitron text-[10px] tracking-wider text-slate-300">
            AI {apiOk ? 'ONLINE' : 'OFFLINE'}
          </span>
        </div>
      </div>
    </motion.div>
  );
}

function Stat({
  icon,
  label,
  value,
  color,
}: {
  icon: React.ReactNode;
  label: string;
  value: string;
  color: 'cyan' | 'purple' | 'pink' | 'red';
}) {
  const colorMap = {
    cyan: 'text-cyan-400 border-cyan-500/30',
    purple: 'text-purple-400 border-purple-500/30',
    pink: 'text-pink-400 border-pink-500/30',
    red: 'text-red-400 border-red-500/30',
  };
  return (
    <div className={`flex items-center gap-2 px-3 py-1 border-l ${colorMap[color]}`}>
      <span className={colorMap[color].split(' ')[0]}>{icon}</span>
      <div className="flex flex-col">
        <span className="font-orbitron text-[8.5px] tracking-[0.2em] text-slate-400">{label}</span>
        <span className={`font-orbitron text-sm font-bold leading-tight ${colorMap[color].split(' ')[0]}`}>
          {value}
        </span>
      </div>
    </div>
  );
}
