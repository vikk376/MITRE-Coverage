import { motion } from 'framer-motion';
import {
  Search,
  Eye,
  EyeOff,
  Boxes,
  DoorOpen,
  Terminal,
  Anchor,
  TrendingUp,
  Shield,
  ShieldOff,
  Key,
  Network,
  Archive,
  Radio,
  Upload,
  Skull,
  Filter,
  Circle,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import {
  useStore,
  selectTactics,
  searchAll,
  getTechniquesByTacticShortId,
} from '../store/useStore';
import type { Tactic } from '../data/mitre';

const ICON_MAP: Record<string, React.ComponentType<{ className?: string; style?: React.CSSProperties }>> = {
  Eye,
  EyeOff,
  Boxes,
  DoorOpen,
  Terminal,
  Anchor,
  TrendingUp,
  Shield,
  ShieldOff,
  Key,
  Search,
  Network,
  Archive,
  Radio,
  Upload,
  Skull,
  Circle,
};

export default function LeftPanel() {
  const tactics = useStore(selectTactics);
  const bundle = useStore((s) => s.bundle);
  const selectedTactic = useStore((s) => s.selectedTactic);
  const setSelectedTactic = useStore((s) => s.setSelectedTactic);
  const searchQuery = useStore((s) => s.searchQuery);
  const setSearchQuery = useStore((s) => s.setSearchQuery);
  const setSelectedTechnique = useStore((s) => s.setSelectedTechnique);
  const severityFilter = useStore((s) => s.severityFilter);
  const toggleSeverity = useStore((s) => s.toggleSeverity);

  const [showFilters, setShowFilters] = useState(false);

  const searchResults = useMemo(
    () => (searchQuery ? searchAll(bundle, searchQuery).slice(0, 8) : []),
    [bundle, searchQuery]
  );

  return (
    <motion.aside
      initial={{ x: -50, opacity: 0 }}
      animate={{ x: 0, opacity: 1 }}
      transition={{ duration: 0.5, delay: 0.1 }}
      className="absolute top-[68px] left-4 bottom-4 w-[300px] z-20 glass rounded-lg flex flex-col overflow-hidden"
    >
      {/* Search */}
      <div className="p-4 border-b border-cyan-500/20">
        <div className="relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-cyan-400" />
          <input
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search techniques, actors, CVEs…"
            className="w-full pl-9 pr-3 py-2 bg-slate-900/60 border border-cyan-500/30 rounded text-xs text-slate-200 placeholder-slate-500 focus:outline-none focus:border-cyan-400 font-mono"
          />
        </div>

        <button
          onClick={() => setShowFilters(!showFilters)}
          className="mt-2 flex items-center gap-1.5 text-[10px] font-orbitron tracking-wider text-purple-400 hover:text-purple-300"
        >
          <Filter className="w-3 h-3" />
          {showFilters ? 'HIDE FILTERS' : 'SHOW FILTERS'}
        </button>

        {showFilters && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            className="mt-3 space-y-2"
          >
            <div>
              <div className="text-[9px] font-orbitron tracking-[0.2em] text-slate-400 mb-1">
                SEVERITY
              </div>
              <div className="flex flex-wrap gap-1">
                {['critical', 'high', 'medium', 'low'].map((s) => (
                  <button
                    key={s}
                    onClick={() => toggleSeverity(s)}
                    className={`tag-pill cursor-pointer transition-all ${
                      severityFilter.includes(s)
                        ? s === 'critical'
                          ? 'tag-red'
                          : s === 'high'
                            ? 'tag-orange'
                            : s === 'medium'
                              ? 'tag-cyan'
                              : 'tag-green'
                        : 'bg-slate-800/40 text-slate-500 border border-slate-700'
                    }`}
                  >
                    {s}
                  </button>
                ))}
              </div>
            </div>
          </motion.div>
        )}
      </div>

      {/* Search results */}
      {searchQuery && searchResults.length > 0 && (
        <div className="p-3 border-b border-cyan-500/20 max-h-[260px] overflow-y-auto">
          <div className="font-orbitron text-[10px] tracking-[0.2em] text-purple-400 mb-2">
            RESULTS ({searchResults.length})
          </div>
          {searchResults.map((t) => (
            <button
              key={t.id}
              onClick={() => setSelectedTechnique(t)}
              className="w-full text-left p-2 mb-1 rounded hover:bg-cyan-500/10 transition-colors group"
            >
              <div className="flex items-center justify-between">
                <span className="font-mono text-[10px] text-cyan-300">{t.id}</span>
                <span
                  className={`tag-pill text-[8px] py-0.5 ${
                    t.severity === 'critical'
                      ? 'tag-red'
                      : t.severity === 'high'
                        ? 'tag-orange'
                        : t.severity === 'medium'
                          ? 'tag-cyan'
                          : 'tag-green'
                  }`}
                >
                  {t.severity}
                </span>
              </div>
              <div className="text-xs text-slate-200 group-hover:text-cyan-300 mt-0.5">{t.name}</div>
            </button>
          ))}
        </div>
      )}

      {/* Tactics list */}
      <div className="flex-1 overflow-y-auto p-3">
        <div className="font-orbitron text-[10px] tracking-[0.25em] text-cyan-400 mb-3 px-1 flex items-center justify-between">
          <span>TACTICS</span>
          <span className="text-slate-500">{tactics.length || '—'}</span>
        </div>
        {tactics.length === 0 ? (
          <div className="text-[10px] text-slate-500 text-center py-8">
            <span className="dot-loader" /> Streaming MITRE bundle…
          </div>
        ) : (
          tactics.map((tactic) => (
            <TacticItem
              key={tactic.stixId}
              tactic={tactic}
              count={getTechniquesByTacticShortId(bundle, tactic.shortId).length}
              selected={selectedTactic?.shortId === tactic.shortId}
              onClick={() =>
                setSelectedTactic(
                  selectedTactic?.shortId === tactic.shortId ? null : tactic
                )
              }
            />
          ))
        )}
      </div>
    </motion.aside>
  );
}

function TacticItem({
  tactic,
  count,
  selected,
  onClick,
}: {
  tactic: Tactic;
  count: number;
  selected: boolean;
  onClick: () => void;
}) {
  const Icon = ICON_MAP[tactic.icon] || Circle;

  return (
    <motion.button
      whileHover={{ x: 3 }}
      onClick={onClick}
      className={`w-full text-left p-2 mb-1 rounded transition-all border ${
        selected
          ? 'bg-cyan-500/15 border-cyan-400/60'
          : 'bg-slate-900/30 border-transparent hover:bg-slate-800/40 hover:border-cyan-500/30'
      }`}
      style={selected ? { boxShadow: `0 0 15px ${tactic.glow}40` } : {}}
    >
      <div className="flex items-center gap-2">
        <div
          className="w-7 h-7 rounded flex items-center justify-center"
          style={{
            background: `${tactic.color}25`,
            border: `1px solid ${tactic.color}50`,
            boxShadow: selected ? `0 0 10px ${tactic.glow}80` : 'none',
          }}
        >
          <Icon className="w-3.5 h-3.5" style={{ color: tactic.glow }} />
        </div>
        <div className="flex-1 min-w-0">
          <div className="text-xs font-rajdhani font-semibold text-slate-200 truncate">
            {tactic.name}
          </div>
          <div className="flex items-center gap-1.5 mt-0.5">
            <span className="font-mono text-[9px] text-slate-500">{tactic.shortId}</span>
            <span className="font-mono text-[9px]" style={{ color: tactic.glow }}>
              · {count} tech
            </span>
          </div>
        </div>
      </div>
    </motion.button>
  );
}
