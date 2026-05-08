import { motion } from 'framer-motion';
import { TrendingUp, AlertTriangle, Lock, Activity } from 'lucide-react';
import {
  useStore,
  selectTactics,
  selectTechniques,
  getTechniquesByTacticShortId,
} from '../store/useStore';

export default function DashboardWidgets() {
  const tactics = useStore(selectTactics);
  const techniques = useStore(selectTechniques);
  const bundle = useStore((s) => s.bundle);
  const selectedTactic = useStore((s) => s.selectedTactic);

  // Show widgets only on home page (when no tactic is selected) AND once data is loaded
  if (selectedTactic) return null;
  if (techniques.length === 0) return null;

  const criticalTechniques = techniques
    .filter((t) => t.severity === 'critical')
    .slice(0, 4);

  const topActors = collectTop(techniques.flatMap((t) => t.threatActors));
  const topMalware = collectTop(techniques.flatMap((t) => t.malware));

  const tacticCounts = tactics
    .map((t) => ({
      name: t.name,
      shortId: t.shortId,
      color: t.color,
      glow: t.glow,
      count: getTechniquesByTacticShortId(bundle, t.shortId).length,
    }))
    .sort((a, b) => b.count - a.count);

  const maxTacticCount = Math.max(1, ...tacticCounts.map((t) => t.count));

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5, delay: 0.6 }}
      className="absolute top-[80px] right-4 w-[280px] z-10 space-y-3 pointer-events-auto"
    >
      <Widget
        title="CRITICAL TECHNIQUES"
        icon={<AlertTriangle className="w-3.5 h-3.5" />}
        variant="red"
      >
        <div className="space-y-1.5">
          {criticalTechniques.length === 0 ? (
            <div className="text-[10px] text-slate-500">None flagged.</div>
          ) : (
            criticalTechniques.map((t) => (
              <div key={t.id} className="flex items-center justify-between text-[11px]">
                <div className="flex items-center gap-2 min-w-0">
                  <span className="font-mono text-red-400">{t.id}</span>
                  <span className="text-slate-300 truncate">{t.name}</span>
                </div>
              </div>
            ))
          )}
        </div>
      </Widget>

      {topActors.length > 0 && (
        <Widget
          title="TOP THREAT ACTORS"
          icon={<Activity className="w-3.5 h-3.5" />}
          variant="purple"
        >
          <div className="space-y-1.5">
            {topActors.slice(0, 5).map(([actor, count]) => (
              <div key={actor} className="flex items-center justify-between text-[11px] gap-2">
                <span className="text-slate-300 truncate flex-1">{actor}</span>
                <div className="flex items-center gap-1.5">
                  <div className="w-12 h-1 bg-slate-800 rounded overflow-hidden">
                    <div
                      className="h-full bg-gradient-to-r from-purple-500 to-pink-500"
                      style={{ width: `${(count / topActors[0][1]) * 100}%` }}
                    />
                  </div>
                  <span className="font-mono text-[10px] text-purple-400 w-5 text-right">
                    {count}
                  </span>
                </div>
              </div>
            ))}
          </div>
        </Widget>
      )}

      {topMalware.length > 0 && (
        <Widget
          title="ACTIVE MALWARE / TOOLS"
          icon={<Lock className="w-3.5 h-3.5" />}
          variant="pink"
        >
          <div className="flex flex-wrap gap-1">
            {topMalware.slice(0, 10).map(([m]) => (
              <span key={m} className="tag-pill tag-pink">
                {m}
              </span>
            ))}
          </div>
        </Widget>
      )}

      <Widget
        title="TACTIC COVERAGE"
        icon={<TrendingUp className="w-3.5 h-3.5" />}
        variant="cyan"
      >
        <div className="space-y-1">
          {tacticCounts.slice(0, 8).map((t) => (
            <div key={t.shortId} className="flex items-center gap-2">
              <div className="text-[10px] text-slate-400 w-[110px] truncate">{t.name}</div>
              <div className="flex-1 h-1 bg-slate-800 rounded overflow-hidden">
                <div
                  className="h-full"
                  style={{
                    width: `${(t.count / maxTacticCount) * 100}%`,
                    background: t.color,
                    boxShadow: `0 0 4px ${t.glow}`,
                  }}
                />
              </div>
              <span className="font-mono text-[10px] text-cyan-400 w-6 text-right">{t.count}</span>
            </div>
          ))}
        </div>
      </Widget>
    </motion.div>
  );
}

function Widget({
  title,
  icon,
  variant,
  children,
}: {
  title: string;
  icon: React.ReactNode;
  variant: 'red' | 'purple' | 'pink' | 'cyan';
  children: React.ReactNode;
}) {
  const colorMap = {
    red: 'text-red-400 border-red-500/25',
    purple: 'text-purple-400 border-purple-500/25',
    pink: 'text-pink-400 border-pink-500/25',
    cyan: 'text-cyan-400 border-cyan-500/25',
  };
  return (
    <div className={`glass rounded-lg p-3 border ${colorMap[variant]}`}>
      <div
        className={`flex items-center gap-1.5 mb-2 font-orbitron text-[10px] tracking-[0.2em] ${
          colorMap[variant].split(' ')[0]
        }`}
      >
        {icon}
        <span>{title}</span>
      </div>
      {children}
    </div>
  );
}

function collectTop(items: string[]): [string, number][] {
  const counts: Record<string, number> = {};
  items.forEach((it) => {
    if (!it) return;
    counts[it] = (counts[it] || 0) + 1;
  });
  return Object.entries(counts).sort((a, b) => b[1] - a[1]);
}
