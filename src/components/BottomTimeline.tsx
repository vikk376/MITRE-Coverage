import { motion, AnimatePresence } from 'framer-motion';
import { ChevronRight, RotateCcw, Layers, Activity, Target } from 'lucide-react';
import {
  useStore,
  selectTactics,
  getTechniquesByTacticShortId,
} from '../store/useStore';
import type { Technique, SubTechnique } from '../data/mitre';

/**
 * Three-level drill-down kill-chain bar:
 *
 *   Level 1  (no tactic selected)        → all 15 tactics
 *   Level 2  (tactic selected)           → all techniques inside that tactic
 *   Level 3  (technique with sub-techs)  → all sub-techniques of that technique
 *
 * Breadcrumb across the top + a RESET button always returns to Level 1.
 */
export default function BottomTimeline() {
  const tactics = useStore(selectTactics);
  const bundle = useStore((s) => s.bundle);

  const selectedTactic = useStore((s) => s.selectedTactic);
  const selectedTechnique = useStore((s) => s.selectedTechnique);
  const selectedSubTechnique = useStore((s) => s.selectedSubTechnique);

  const setSelectedTactic = useStore((s) => s.setSelectedTactic);
  const setSelectedTechnique = useStore((s) => s.setSelectedTechnique);
  const setSelectedSubTechnique = useStore((s) => s.setSelectedSubTechnique);

  const stats = useStore((s) => s.bundle?.stats);

  // ---------- Bundle still streaming ----------
  if (tactics.length === 0) {
    return (
      <motion.div
        initial={{ y: 50, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        transition={{ duration: 0.5, delay: 0.3 }}
        className="absolute bottom-4 left-[320px] right-[20px] z-20 glass rounded-lg px-4 py-3 overflow-hidden"
      >
        <div className="flex items-center gap-3">
          <span className="dot-loader" />
          <span className="font-orbitron text-[10px] tracking-[0.2em] text-slate-400">
            STREAMING MITRE ATT&CK BUNDLE FROM SOURCE…
          </span>
        </div>
      </motion.div>
    );
  }

  // ---------- Determine current level ----------
  type Level = 'tactics' | 'techniques' | 'subtechniques';
  let level: Level = 'tactics';
  if (selectedTactic) level = 'techniques';
  if (selectedTechnique && selectedTechnique.subTechniques.length > 0) {
    level = 'subtechniques';
  }

  // Sub-tech list also opens when there are no sub-techniques — but in that
  // case we keep level=techniques so the bar just stays on the technique row.
  // (User still gets the right-panel intel.)

  const techniquesInTactic =
    selectedTactic && bundle
      ? getTechniquesByTacticShortId(bundle, selectedTactic.shortId)
      : [];

  // ---------- Reset handler ----------
  const reset = () => {
    setSelectedSubTechnique(null);
    setSelectedTechnique(null);
    setSelectedTactic(null);
  };

  const goBackToTactics = () => {
    setSelectedSubTechnique(null);
    setSelectedTechnique(null);
    setSelectedTactic(null);
  };

  const goBackToTechniques = () => {
    setSelectedSubTechnique(null);
    setSelectedTechnique(null);
  };

  return (
    <motion.div
      initial={{ y: 50, opacity: 0 }}
      animate={{ y: 0, opacity: 1 }}
      transition={{ duration: 0.5, delay: 0.3 }}
      className="absolute bottom-4 left-[320px] right-[20px] z-20 glass rounded-lg px-3 py-2 overflow-hidden"
    >
      {/* ===== Breadcrumb + reset ===== */}
      <div className="flex items-center justify-between mb-1.5 gap-3">
        <Breadcrumb
          level={level}
          tacticName={selectedTactic?.name}
          tacticGlow={selectedTactic?.glow}
          techniqueId={selectedTechnique?.id}
          techniqueName={selectedTechnique?.name}
          subId={selectedSubTechnique?.id}
          onJumpToTactics={goBackToTactics}
          onJumpToTechniques={goBackToTechniques}
        />

        <div className="flex items-center gap-2 shrink-0">
          <span className="font-mono text-[9px] text-slate-500 hidden md:inline">
            {level === 'tactics' && (
              <>
                {stats?.tactics ?? tactics.length} tactics ·{' '}
                {stats?.techniques ?? 0} tech · {stats?.subTechniques ?? 0} sub
              </>
            )}
            {level === 'techniques' && (
              <>{techniquesInTactic.length} techniques in tactic</>
            )}
            {level === 'subtechniques' && (
              <>
                {selectedTechnique?.subTechniques.length ?? 0} sub-techniques of{' '}
                {selectedTechnique?.id}
              </>
            )}
          </span>
          {(selectedTactic || selectedTechnique || selectedSubTechnique) && (
            <button
              onClick={reset}
              title="Reset to all tactics"
              className="flex items-center gap-1.5 px-2 py-1 rounded border border-cyan-500/40 hover:border-cyan-400 hover:bg-cyan-500/10 transition-all group"
            >
              <RotateCcw className="w-3 h-3 text-cyan-400 group-hover:rotate-[-90deg] transition-transform" />
              <span className="font-orbitron text-[9px] tracking-[0.15em] text-cyan-300 uppercase">
                Reset
              </span>
            </button>
          )}
        </div>
      </div>

      {/* ===== Drill-down content ===== */}
      <AnimatePresence mode="wait">
        {level === 'tactics' && (
          <motion.div
            key="tactics"
            initial={{ opacity: 0, x: -20 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: 20 }}
            transition={{ duration: 0.25 }}
            className="flex items-stretch gap-1 overflow-x-auto no-scrollbar"
          >
            {tactics.map((tactic, i) => {
              const count = getTechniquesByTacticShortId(bundle, tactic.shortId).length;
              const intensity = Math.min(count / 30, 1);
              return (
                <motion.button
                  key={tactic.stixId}
                  whileHover={{ y: -3, scale: 1.03 }}
                  onClick={() =>
                    setSelectedTactic(
                      selectedTactic?.shortId === tactic.shortId ? null : tactic
                    )
                  }
                  className={`relative flex-1 min-w-[88px] p-1.5 rounded text-left transition-all border ${
                    selectedTactic?.shortId === tactic.shortId
                      ? 'border-cyan-400'
                      : 'border-slate-800 hover:border-cyan-500/40'
                  }`}
                  style={{
                    background:
                      selectedTactic?.shortId === tactic.shortId
                        ? `linear-gradient(135deg, ${tactic.color}30, transparent)`
                        : `linear-gradient(135deg, ${tactic.color}${Math.floor(
                            intensity * 30
                          )
                            .toString(16)
                            .padStart(2, '0')}, transparent)`,
                    boxShadow:
                      selectedTactic?.shortId === tactic.shortId
                        ? `0 0 12px ${tactic.glow}80`
                        : 'none',
                  }}
                >
                  <div className="font-orbitron text-[8px] tracking-[0.15em] text-slate-500 mb-0.5">
                    {String(i + 1).padStart(2, '0')}
                  </div>
                  <div
                    className="font-rajdhani text-[10.5px] font-bold leading-tight truncate"
                    style={{ color: tactic.glow }}
                  >
                    {tactic.name}
                  </div>
                  <div className="font-mono text-[9px] text-slate-400 mt-0.5">
                    {count} techniques
                  </div>
                  <div
                    className="absolute bottom-0 left-0 h-[2px] rounded-b"
                    style={{
                      width: `${intensity * 100}%`,
                      background: `linear-gradient(90deg, ${tactic.color}, ${tactic.glow})`,
                      boxShadow: `0 0 6px ${tactic.glow}`,
                    }}
                  />
                </motion.button>
              );
            })}
          </motion.div>
        )}

        {level === 'techniques' && selectedTactic && (
          <motion.div
            key={`techs-${selectedTactic.shortId}`}
            initial={{ opacity: 0, x: 20 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -20 }}
            transition={{ duration: 0.25 }}
            className="flex items-stretch gap-1 overflow-x-auto no-scrollbar"
          >
            {techniquesInTactic.map((tech) => (
              <TechniqueChip
                key={tech.id}
                technique={tech}
                tacticGlow={selectedTactic.glow}
                tacticColor={selectedTactic.color}
                isSelected={selectedTechnique?.id === tech.id}
                onClick={() =>
                  setSelectedTechnique(
                    selectedTechnique?.id === tech.id ? null : tech
                  )
                }
              />
            ))}
            {techniquesInTactic.length === 0 && (
              <div className="text-[10px] text-slate-500 px-2 py-1.5">
                No techniques mapped to this tactic.
              </div>
            )}
          </motion.div>
        )}

        {level === 'subtechniques' && selectedTechnique && (
          <motion.div
            key={`subs-${selectedTechnique.id}`}
            initial={{ opacity: 0, x: 20 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -20 }}
            transition={{ duration: 0.25 }}
            className="flex items-stretch gap-1 overflow-x-auto no-scrollbar"
          >
            {selectedTechnique.subTechniques.map((sub) => (
              <SubTechniqueChip
                key={sub.id}
                sub={sub}
                parentSeverity={selectedTechnique.severity}
                tacticGlow={selectedTactic?.glow ?? '#a855f7'}
                isSelected={selectedSubTechnique?.id === sub.id}
                onClick={() => setSelectedSubTechnique(sub)}
              />
            ))}
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  );
}

// ============================================================================
// Breadcrumb
// ============================================================================
function Breadcrumb({
  level,
  tacticName,
  tacticGlow,
  techniqueId,
  techniqueName,
  subId,
  onJumpToTactics,
  onJumpToTechniques,
}: {
  level: 'tactics' | 'techniques' | 'subtechniques';
  tacticName?: string;
  tacticGlow?: string;
  techniqueId?: string;
  techniqueName?: string;
  subId?: string;
  onJumpToTactics: () => void;
  onJumpToTechniques: () => void;
}) {
  return (
    <div className="flex items-center gap-1.5 min-w-0 flex-1">
      <button
        onClick={onJumpToTactics}
        disabled={level === 'tactics'}
        className={`flex items-center gap-1 font-orbitron text-[10px] tracking-[0.2em] uppercase transition-colors ${
          level === 'tactics'
            ? 'text-cyan-400 cursor-default'
            : 'text-slate-400 hover:text-cyan-300 cursor-pointer'
        }`}
      >
        <Layers className="w-3 h-3" />
        <span>Kill Chain</span>
      </button>

      {level !== 'tactics' && tacticName && (
        <>
          <ChevronRight className="w-3 h-3 text-slate-600 shrink-0" />
          <button
            onClick={onJumpToTechniques}
            disabled={level === 'techniques'}
            title={tacticName}
            className={`flex items-center gap-1 font-orbitron text-[10px] tracking-[0.2em] uppercase transition-colors min-w-0 truncate ${
              level === 'techniques'
                ? 'cursor-default'
                : 'hover:opacity-80 cursor-pointer'
            }`}
            style={{ color: level === 'techniques' ? tacticGlow : '#94a3b8' }}
          >
            <Activity className="w-3 h-3 shrink-0" />
            <span className="truncate">{tacticName}</span>
          </button>
        </>
      )}

      {level === 'subtechniques' && techniqueId && (
        <>
          <ChevronRight className="w-3 h-3 text-slate-600 shrink-0" />
          <div
            className="flex items-center gap-1 font-orbitron text-[10px] tracking-[0.15em] text-pink-300 min-w-0 truncate"
            title={`${techniqueId} · ${techniqueName ?? ''}`}
          >
            <Target className="w-3 h-3 shrink-0" />
            <span className="font-mono">{techniqueId}</span>
            {subId && (
              <span className="text-slate-500 font-mono ml-1">
                · {subId}
              </span>
            )}
          </div>
        </>
      )}
    </div>
  );
}

// ============================================================================
// Technique chip (Level 2)
// ============================================================================
function TechniqueChip({
  technique,
  tacticGlow,
  tacticColor,
  isSelected,
  onClick,
}: {
  technique: Technique;
  tacticGlow: string;
  tacticColor: string;
  isSelected: boolean;
  onClick: () => void;
}) {
  const sevColor = severityColor(technique.severity);
  const subCount = technique.subTechniques.length;

  return (
    <motion.button
      whileHover={{ y: -3, scale: 1.04 }}
      onClick={onClick}
      title={`${technique.id} · ${technique.name}`}
      className={`relative flex-shrink-0 w-[150px] p-1.5 rounded text-left border transition-all ${
        isSelected
          ? 'border-pink-400'
          : 'border-slate-800 hover:border-cyan-400/60'
      }`}
      style={{
        background: isSelected
          ? `linear-gradient(135deg, ${tacticGlow}30, ${tacticColor}10)`
          : `linear-gradient(135deg, ${tacticColor}18, transparent)`,
        boxShadow: isSelected ? `0 0 12px ${tacticGlow}70` : 'none',
      }}
    >
      <div className="flex items-center justify-between gap-1 mb-0.5">
        <span className="font-mono text-[9px] text-cyan-300">{technique.id}</span>
        <span
          className="px-1 rounded text-[8px] font-orbitron tracking-wider uppercase"
          style={{
            background: `${sevColor}25`,
            color: sevColor,
            border: `1px solid ${sevColor}50`,
          }}
        >
          {technique.severity[0]}
        </span>
      </div>
      <div
        className="font-rajdhani text-[10.5px] font-semibold leading-tight line-clamp-2"
        style={{ color: tacticGlow }}
      >
        {technique.name}
      </div>
      {subCount > 0 && (
        <div className="font-mono text-[8.5px] text-slate-400 mt-0.5">
          {subCount} sub ▸
        </div>
      )}
      <div
        className="absolute bottom-0 left-0 right-0 h-[2px] rounded-b"
        style={{
          background: `linear-gradient(90deg, ${sevColor}, ${tacticGlow})`,
          boxShadow: `0 0 4px ${sevColor}`,
        }}
      />
    </motion.button>
  );
}

// ============================================================================
// Sub-technique chip (Level 3)
// ============================================================================
function SubTechniqueChip({
  sub,
  parentSeverity,
  tacticGlow,
  isSelected,
  onClick,
}: {
  sub: SubTechnique;
  parentSeverity: 'low' | 'medium' | 'high' | 'critical';
  tacticGlow: string;
  isSelected: boolean;
  onClick: () => void;
}) {
  const sevColor = severityColor(parentSeverity);

  return (
    <motion.button
      whileHover={{ y: -3, scale: 1.04 }}
      onClick={onClick}
      title={`${sub.id} · ${sub.name}`}
      className={`relative flex-shrink-0 w-[160px] p-1.5 rounded text-left transition-all border ${
        isSelected
          ? 'border-pink-400 bg-pink-500/10'
          : 'border-slate-800 hover:border-pink-400/60'
      }`}
      style={{
        boxShadow: isSelected ? `0 0 12px ${tacticGlow}60` : 'none',
        background: isSelected
          ? `linear-gradient(135deg, ${tacticGlow}25, transparent)`
          : `linear-gradient(135deg, ${tacticGlow}10, transparent)`,
      }}
    >
      <div className="flex items-center justify-between gap-1 mb-0.5">
        <span className="font-mono text-[9px] text-pink-300">{sub.id}</span>
        <span
          className="px-1 rounded text-[8px] font-orbitron tracking-wider uppercase"
          style={{
            background: `${sevColor}25`,
            color: sevColor,
            border: `1px solid ${sevColor}50`,
          }}
        >
          SUB
        </span>
      </div>
      <div
        className="font-rajdhani text-[10.5px] font-semibold leading-tight line-clamp-2"
        style={{ color: tacticGlow }}
      >
        {sub.name}
      </div>
      <div
        className="absolute bottom-0 left-0 right-0 h-[2px] rounded-b"
        style={{
          background: `linear-gradient(90deg, ${sevColor}, ${tacticGlow})`,
          boxShadow: `0 0 4px ${tacticGlow}`,
        }}
      />
    </motion.button>
  );
}

// ============================================================================
// Helpers
// ============================================================================
function severityColor(sev: 'low' | 'medium' | 'high' | 'critical'): string {
  switch (sev) {
    case 'critical':
      return '#ef4444';
    case 'high':
      return '#f59e0b';
    case 'medium':
      return '#22d3ee';
    default:
      return '#10b981';
  }
}
