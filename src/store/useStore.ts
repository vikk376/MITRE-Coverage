import { create } from 'zustand';
import type {
  AttackBundle,
  Tactic,
  Technique,
  SubTechnique,
  ThreatActor,
  Software,
} from '../data/mitre';
import type { AIIntelligence } from '../services/gemini';
import { loadAttackBundle, type LoadProgress } from '../services/stixLoader';

export type ViewMode = 'solar' | 'heatmap' | 'timeline';
export type Page =
  | 'home'
  | 'tactic'
  | 'technique'
  | 'threat-intel'
  | 'hunting-lab'
  | 'ai-analyst';

interface AppState {
  // ==== Live MITRE ATT&CK bundle ====
  bundle: AttackBundle | null;
  bundleStatus: 'idle' | 'loading' | 'ready' | 'error';
  bundleProgress: LoadProgress;
  bundleError: string | null;
  /** Kick off (or refresh) the STIX load. */
  loadBundle: (force?: boolean) => Promise<void>;

  // ==== Navigation ====
  currentPage: Page;
  setPage: (page: Page) => void;

  // ==== Selection ====
  selectedTactic: Tactic | null;
  selectedTechnique: Technique | null;
  selectedSubTechnique: SubTechnique | null;
  setSelectedTactic: (t: Tactic | null) => void;
  setSelectedTechnique: (t: Technique | null) => void;
  setSelectedSubTechnique: (s: SubTechnique | null) => void;

  // ==== View ====
  viewMode: ViewMode;
  setViewMode: (m: ViewMode) => void;

  // ==== Filters ====
  searchQuery: string;
  setSearchQuery: (q: string) => void;
  severityFilter: string[];
  toggleSeverity: (s: string) => void;
  platformFilter: string[];
  togglePlatform: (p: string) => void;

  // ==== AI Intelligence ====
  intel: AIIntelligence | null;
  setIntel: (i: AIIntelligence | null) => void;
  intelLoading: boolean;
  setIntelLoading: (l: boolean) => void;
  intelError: string | null;
  setIntelError: (e: string | null) => void;

  // ==== Panels ====
  rightPanelOpen: boolean;
  setRightPanelOpen: (o: boolean) => void;
  chatOpen: boolean;
  setChatOpen: (o: boolean) => void;

  // ==== Bookmarks (persisted) ====
  bookmarks: string[];
  toggleBookmark: (id: string) => void;
}

export const useStore = create<AppState>((set, get) => ({
  // ==== Bundle ====
  bundle: null,
  bundleStatus: 'idle',
  bundleProgress: { phase: 'init', message: 'Initializing…' },
  bundleError: null,
  loadBundle: async (force = false) => {
    const current = get().bundleStatus;
    if (current === 'loading') return;
    set({ bundleStatus: 'loading', bundleError: null });
    try {
      const bundle = await loadAttackBundle((p) => set({ bundleProgress: p }), {
        forceRefresh: force,
      });
      set({ bundle, bundleStatus: 'ready' });
    } catch (e) {
      const message = e instanceof Error ? e.message : 'Failed to load MITRE data';
      set({ bundleStatus: 'error', bundleError: message });
    }
  },

  // ==== Navigation ====
  currentPage: 'home',
  setPage: (currentPage) => set({ currentPage }),

  // ==== Selection ====
  selectedTactic: null,
  selectedTechnique: null,
  selectedSubTechnique: null,
  setSelectedTactic: (selectedTactic) =>
    set({
      selectedTactic,
      selectedTechnique: null,
      selectedSubTechnique: null,
      intel: null,
      rightPanelOpen: false,
    }),
  setSelectedTechnique: (selectedTechnique) =>
    set({
      selectedTechnique,
      selectedSubTechnique: null,
      intel: null,
      rightPanelOpen: !!selectedTechnique,
    }),
  setSelectedSubTechnique: (selectedSubTechnique) =>
    set({ selectedSubTechnique, intel: null, rightPanelOpen: true }),

  // ==== View ====
  viewMode: 'solar',
  setViewMode: (viewMode) => set({ viewMode }),

  // ==== Filters ====
  searchQuery: '',
  setSearchQuery: (searchQuery) => set({ searchQuery }),
  severityFilter: [],
  toggleSeverity: (s) =>
    set((state) => ({
      severityFilter: state.severityFilter.includes(s)
        ? state.severityFilter.filter((x) => x !== s)
        : [...state.severityFilter, s],
    })),
  platformFilter: [],
  togglePlatform: (p) =>
    set((state) => ({
      platformFilter: state.platformFilter.includes(p)
        ? state.platformFilter.filter((x) => x !== p)
        : [...state.platformFilter, p],
    })),

  // ==== AI Intelligence ====
  intel: null,
  setIntel: (intel) => set({ intel }),
  intelLoading: false,
  setIntelLoading: (intelLoading) => set({ intelLoading }),
  intelError: null,
  setIntelError: (intelError) => set({ intelError }),

  // ==== Panels ====
  rightPanelOpen: false,
  setRightPanelOpen: (rightPanelOpen) => set({ rightPanelOpen }),
  chatOpen: false,
  setChatOpen: (chatOpen) => set({ chatOpen }),

  // ==== Bookmarks ====
  bookmarks:
    typeof localStorage !== 'undefined'
      ? JSON.parse(localStorage.getItem('mitre-bookmarks') || '[]')
      : [],
  toggleBookmark: (id) =>
    set((state) => {
      const bookmarks = state.bookmarks.includes(id)
        ? state.bookmarks.filter((x) => x !== id)
        : [...state.bookmarks, id];
      if (typeof localStorage !== 'undefined') {
        localStorage.setItem('mitre-bookmarks', JSON.stringify(bookmarks));
      }
      return { bookmarks };
    }),
}));

// ============================================================================
// Selectors / pure helpers (work off bundle state)
// ============================================================================

const EMPTY_TACTICS: Tactic[] = [];
const EMPTY_TECHNIQUES: Technique[] = [];
const EMPTY_THREAT_ACTORS: ThreatActor[] = [];
const EMPTY_SOFTWARE: Software[] = [];

/** All tactics from the loaded bundle, sorted by kill-chain order. */
export const selectTactics = (s: AppState): Tactic[] => s.bundle?.tactics ?? EMPTY_TACTICS;

/** All techniques from the loaded bundle. */
export const selectTechniques = (s: AppState): Technique[] => s.bundle?.techniques ?? EMPTY_TECHNIQUES;

/** All threat actors from the loaded bundle. */
export const selectThreatActors = (s: AppState): ThreatActor[] =>
  s.bundle?.threatActors ?? EMPTY_THREAT_ACTORS;

/** All software (malware + tools) from the loaded bundle. */
export const selectSoftware = (s: AppState): Software[] => s.bundle?.software ?? EMPTY_SOFTWARE;

/** Stats object for HUD. */
export const selectStats = (s: AppState): AttackBundle['stats'] | null =>
  s.bundle?.stats ?? null;

/** Techniques whose primary tactic matches the given tactic short id. */
export function getTechniquesByTacticShortId(
  bundle: AttackBundle | null,
  tacticShortId: string
): Technique[] {
  if (!bundle) return [];
  return bundle.techniques.filter(
    (t) => !t.deprecated && t.tactics.includes(tacticShortId)
  );
}

/** Find a tactic by short id. */
export function getTacticByShortId(
  bundle: AttackBundle | null,
  shortId: string
): Tactic | undefined {
  return bundle?.tactics.find((t) => t.shortId === shortId);
}

/** Find a technique by ATT&CK id. */
export function getTechniqueById(
  bundle: AttackBundle | null,
  id: string
): Technique | undefined {
  return bundle?.techniques.find((t) => t.id === id);
}

/** Free-text search across techniques, threat actors, and software. */
export function searchAll(
  bundle: AttackBundle | null,
  query: string
): Technique[] {
  if (!bundle || !query.trim()) return [];
  const q = query.toLowerCase();
  return bundle.techniques.filter((t) => {
    if (t.id.toLowerCase().includes(q)) return true;
    if (t.name.toLowerCase().includes(q)) return true;
    if (t.description.toLowerCase().includes(q)) return true;
    if (t.threatActors.some((a) => a.toLowerCase().includes(q))) return true;
    if (t.malware.some((m) => m.toLowerCase().includes(q))) return true;
    if (t.cves.some((c) => c.toLowerCase().includes(q))) return true;
    if (t.platforms.some((p) => p.toLowerCase().includes(q))) return true;
    if (t.subTechniques.some((s) => s.id.toLowerCase().includes(q) || s.name.toLowerCase().includes(q)))
      return true;
    return false;
  });
}
