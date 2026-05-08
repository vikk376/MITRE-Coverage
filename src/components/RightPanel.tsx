import { motion, AnimatePresence } from 'framer-motion';
import {
  X, Brain, Target, Database, AlertTriangle, ShieldCheck,
  Code, Activity, Zap, Bookmark, BookmarkCheck, Copy, Check,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { useStore } from '../store/useStore';
import {
  generateThreatIntelligence,
  getCachedIntelligence,
  setCachedIntelligence,
  isApiConfigured,
  getFallbackIntelligence,
} from '../services/gemini';

export default function RightPanel() {
  const {
    selectedTechnique,
    selectedSubTechnique,
    rightPanelOpen,
    setRightPanelOpen,
    intel,
    setIntel,
    intelLoading,
    setIntelLoading,
    intelError,
    setIntelError,
    bookmarks,
    toggleBookmark,
  } = useStore();

  useEffect(() => {
    if (!selectedTechnique) {
      setIntel(null);
      return;
    }

    const cacheKey = `${selectedTechnique.id}${selectedSubTechnique ? `/${selectedSubTechnique.id}` : ''}`;
    const cached = getCachedIntelligence(cacheKey);
    if (cached) {
      setIntel(cached);
      return;
    }

    if (!isApiConfigured()) {
      // Use fallback when API is not configured
      const fallback = getFallbackIntelligence(selectedTechnique, selectedSubTechnique || undefined);
      setIntel(fallback);
      setIntelError('AI offline — showing baseline intelligence. Configure VITE_GEMINI_API_KEY in .env for live AI analysis.');
      return;
    }

    setIntelLoading(true);
    setIntelError(null);
    generateThreatIntelligence(selectedTechnique, selectedSubTechnique || undefined)
      .then((data) => {
        setIntel(data);
        setCachedIntelligence(cacheKey, data);
      })
      .catch((err) => {
        console.error(err);
        const fallback = getFallbackIntelligence(selectedTechnique, selectedSubTechnique || undefined);
        setIntel(fallback);
        setIntelError(`AI request failed: ${err.message}. Showing baseline intelligence.`);
      })
      .finally(() => setIntelLoading(false));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedTechnique?.id, selectedSubTechnique?.id]);

  const technique = selectedTechnique;
  const isBookmarked = technique ? bookmarks.includes(technique.id) : false;

  return (
    <AnimatePresence>
      {rightPanelOpen && technique && (
        <motion.aside
          initial={{ x: 50, opacity: 0 }}
          animate={{ x: 0, opacity: 1 }}
          exit={{ x: 50, opacity: 0 }}
          transition={{ duration: 0.4, ease: 'easeOut' }}
          className="absolute top-[68px] right-4 bottom-4 w-[440px] z-20 glass rounded-lg flex flex-col overflow-hidden scan-lines"
        >
          {/* Header */}
          <div className="p-4 border-b border-cyan-500/20 flex items-start justify-between gap-2">
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-2 mb-1">
                <span className={`tag-pill ${
                  technique.severity === 'critical' ? 'tag-red'
                  : technique.severity === 'high' ? 'tag-orange'
                  : technique.severity === 'medium' ? 'tag-cyan' : 'tag-green'
                }`}>
                  {technique.severity}
                </span>
                <span className="font-mono text-xs text-cyan-400">{selectedSubTechnique?.id || technique.id}</span>
              </div>
              <h2 className="font-orbitron text-base font-bold text-slate-100 leading-tight">
                {selectedSubTechnique?.name || technique.name}
              </h2>
              {selectedSubTechnique && (
                <div className="text-[11px] text-slate-400 mt-1">
                  Parent: {technique.id} {technique.name}
                </div>
              )}
            </div>
            <div className="flex items-center gap-1">
              <button
                onClick={() => toggleBookmark(technique.id)}
                className="p-1.5 rounded hover:bg-cyan-500/10 transition-colors"
                title="Bookmark"
              >
                {isBookmarked ? (
                  <BookmarkCheck className="w-4 h-4 text-cyan-400" />
                ) : (
                  <Bookmark className="w-4 h-4 text-slate-400" />
                )}
              </button>
              <button
                onClick={() => setRightPanelOpen(false)}
                className="p-1.5 rounded hover:bg-red-500/10 transition-colors"
              >
                <X className="w-4 h-4 text-slate-400 hover:text-red-400" />
              </button>
            </div>
          </div>

          {/* Body */}
          <div className="flex-1 overflow-y-auto p-4 space-y-5">
            {/* Description */}
            <div>
              <p className="text-xs leading-relaxed text-slate-300">{technique.description}</p>
            </div>

            {/* Meta tags */}
            <div className="flex flex-wrap gap-1.5">
              {technique.platforms.map((p) => (
                <span key={p} className="tag-pill tag-cyan">{p}</span>
              ))}
            </div>

            {(technique.threatActors.length || technique.malware.length || technique.cves.length) && (
              <div className="space-y-2">
                {technique.threatActors.length > 0 && (
                  <TagRow label="THREAT ACTORS" items={technique.threatActors} variant="purple" />
                )}
                {technique.malware.length > 0 && (
                  <TagRow label="MALWARE / TOOLS" items={technique.malware} variant="pink" />
                )}
                {technique.cves.length > 0 && (
                  <TagRow label="CVE" items={technique.cves} variant="red" />
                )}
              </div>
            )}

            {/* Sub-techniques */}
            {technique.subTechniques.length > 0 && !selectedSubTechnique && (
              <SubTechSelector />
            )}

            {/* Loading or error */}
            {intelLoading && (
              <div className="flex flex-col items-center py-6 gap-3">
                <div className="cyber-loader" />
                <div className="font-orbitron text-[10px] tracking-widest text-cyan-400">
                  GEMINI AI ANALYZING<span className="dot-loader inline-flex ml-2"><span/><span/><span/></span>
                </div>
              </div>
            )}

            {intelError && (
              <div className="px-3 py-2 rounded bg-orange-500/10 border border-orange-500/30 text-[11px] text-orange-300">
                {intelError}
              </div>
            )}

            {/* Intel sections */}
            {intel && (
              <>
                <Section title="ATTACKER THINKING" icon={<Brain className="w-3.5 h-3.5" />}>
                  <p className="text-xs leading-relaxed text-slate-300">{intel.attackerThinking}</p>
                </Section>

                <Section title="DETECTION ENGINEERING" icon={<Target className="w-3.5 h-3.5" />}>
                  <p className="text-xs leading-relaxed text-slate-300">{intel.detectionEngineering}</p>
                </Section>

                <Section title="IMPORTANT LOGS" icon={<Database className="w-3.5 h-3.5" />}>
                  <div className="flex flex-wrap gap-1.5">
                    {intel.importantLogs.map((log, i) => (
                      <span key={i} className="tag-pill tag-cyan">{log}</span>
                    ))}
                  </div>
                </Section>

                <Section title="DETECTION LOGIC" icon={<Activity className="w-3.5 h-3.5" />}>
                  <p className="text-xs leading-relaxed text-slate-300">{intel.detectionLogic}</p>
                </Section>

                <Section title="KQL QUERIES" icon={<Code className="w-3.5 h-3.5" />}>
                  <KQLBlocks queries={intel.kqlQueries} />
                </Section>

                <Section title="USE CASES" icon={<Zap className="w-3.5 h-3.5" />}>
                  <ul className="space-y-1.5">
                    {intel.useCases.map((u, i) => (
                      <li key={i} className="text-xs text-slate-300 flex gap-2">
                        <span className="text-cyan-400 mt-0.5">▸</span>
                        <span>{u}</span>
                      </li>
                    ))}
                  </ul>
                </Section>

                <Section title="THREAT INTELLIGENCE" icon={<AlertTriangle className="w-3.5 h-3.5" />}>
                  <p className="text-xs leading-relaxed text-slate-300">{intel.threatIntel}</p>
                </Section>

                <Section title="DEFENSIVE RECOMMENDATIONS" icon={<ShieldCheck className="w-3.5 h-3.5" />}>
                  <ul className="space-y-1.5">
                    {intel.defensiveRecommendations.map((r, i) => (
                      <li key={i} className="text-xs text-slate-300 flex gap-2">
                        <span className="text-green-400 mt-0.5">✓</span>
                        <span>{r}</span>
                      </li>
                    ))}
                  </ul>
                </Section>

                <Section title="ATTACK SIMULATION" icon={<Zap className="w-3.5 h-3.5" />}>
                  <ul className="space-y-1.5">
                    {intel.attackSimulation.map((a, i) => (
                      <li key={i} className="text-xs text-slate-300 flex gap-2">
                        <span className="text-purple-400 mt-0.5">⚡</span>
                        <span>{a}</span>
                      </li>
                    ))}
                  </ul>
                </Section>
              </>
            )}
          </div>
        </motion.aside>
      )}
    </AnimatePresence>
  );
}

function Section({
  title,
  icon,
  children,
}: {
  title: string;
  icon: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <div>
      <div className="panel-header">
        {icon}
        <span>{title}</span>
      </div>
      {children}
    </div>
  );
}

function TagRow({
  label,
  items,
  variant,
}: {
  label: string;
  items: string[];
  variant: 'purple' | 'pink' | 'red';
}) {
  const cls = variant === 'purple' ? 'tag-purple' : variant === 'pink' ? 'tag-pink' : 'tag-red';
  return (
    <div>
      <div className="font-orbitron text-[9px] tracking-[0.2em] text-slate-400 mb-1">{label}</div>
      <div className="flex flex-wrap gap-1">
        {items.map((it) => (
          <span key={it} className={`tag-pill ${cls}`}>{it}</span>
        ))}
      </div>
    </div>
  );
}

function SubTechSelector() {
  const { selectedTechnique, setSelectedSubTechnique } = useStore();
  if (!selectedTechnique?.subTechniques?.length) return null;
  return (
    <Section title="SUB-TECHNIQUES" icon={<Activity className="w-3.5 h-3.5" />}>
      <div className="space-y-1">
        {selectedTechnique.subTechniques.map((st) => (
          <button
            key={st.id}
            onClick={() => setSelectedSubTechnique(st)}
            className="w-full text-left p-2 rounded bg-slate-900/40 border border-purple-500/20 hover:bg-purple-500/10 hover:border-purple-400/50 transition-all"
          >
            <div className="flex items-center justify-between">
              <span className="font-mono text-[10px] text-purple-300">{st.id}</span>
            </div>
            <div className="text-xs text-slate-200 mt-0.5">{st.name}</div>
          </button>
        ))}
      </div>
    </Section>
  );
}

function KQLBlocks({ queries }: { queries: Record<string, string | undefined> }) {
  const [active, setActive] = useState<string>('basic');
  const [copied, setCopied] = useState(false);

  const tabs = ['basic', 'advanced', 'correlation', 'hunting', 'ueba'].filter((k) => queries[k]);
  const current = queries[active];

  if (tabs.length === 0) {
    return <div className="text-xs text-slate-500 italic">No KQL available.</div>;
  }

  const copy = async () => {
    if (!current) return;
    try {
      await navigator.clipboard.writeText(current);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {}
  };

  return (
    <div>
      <div className="flex flex-wrap gap-1 mb-2">
        {tabs.map((tab) => (
          <button
            key={tab}
            onClick={() => setActive(tab)}
            className={`px-2.5 py-1 rounded text-[10px] font-orbitron tracking-wider uppercase transition-all ${
              active === tab
                ? 'bg-cyan-500/20 border border-cyan-400 text-cyan-300'
                : 'bg-slate-800/50 border border-slate-700 text-slate-400 hover:border-cyan-500/40'
            }`}
          >
            {tab}
          </button>
        ))}
      </div>
      <div className="relative">
        <pre className="kql-code">{current}</pre>
        <button
          onClick={copy}
          className="absolute top-2 right-2 p-1 rounded bg-slate-800/80 hover:bg-cyan-500/20 transition-colors"
          title="Copy"
        >
          {copied ? (
            <Check className="w-3 h-3 text-green-400" />
          ) : (
            <Copy className="w-3 h-3 text-slate-400" />
          )}
        </button>
      </div>
    </div>
  );
}
