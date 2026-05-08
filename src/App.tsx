import { Suspense, useEffect } from 'react';
import SolarSystem from './three/SolarSystem';
import HUD from './components/HUD';
import LeftPanel from './components/LeftPanel';
import RightPanel from './components/RightPanel';
import BottomTimeline from './components/BottomTimeline';
import AIChatAssistant from './components/AIChatAssistant';
import IntroOverlay from './components/IntroOverlay';
import DashboardWidgets from './components/DashboardWidgets';
import { useStore } from './store/useStore';
import { isApiConfigured } from './services/gemini';

function LoadingFallback() {
  return (
    <div className="absolute inset-0 flex items-center justify-center bg-slate-950">
      <div className="text-center">
        <div className="cyber-loader mx-auto mb-4" />
        <p className="font-orbitron text-cyan-400 tracking-[0.3em] text-sm">
          INITIALIZING THREAT GRAPH ENGINE
        </p>
      </div>
    </div>
  );
}

/**
 * Slim banner that surfaces live STIX-fetch progress (downloading, parsing,
 * mapping, caching). Auto-hides once the bundle is `ready`.
 */
function BundleProgressBanner() {
  const status = useStore((s) => s.bundleStatus);
  const progress = useStore((s) => s.bundleProgress);
  const error = useStore((s) => s.bundleError);

  if (status === 'ready' || status === 'idle') return null;

  const pct =
    progress.loaded && progress.total
      ? Math.min(100, (progress.loaded / progress.total) * 100)
      : null;

  return (
    <div className="absolute top-[64px] left-1/2 -translate-x-1/2 z-40 pointer-events-none">
      <div className="glass rounded-md px-4 py-2 border border-cyan-500/30 min-w-[320px] max-w-[520px]">
        <div className="flex items-center gap-3">
          <span
            className={`w-2 h-2 rounded-full animate-pulse ${
              status === 'error' ? 'bg-red-400' : 'bg-cyan-400'
            }`}
          />
          <span className="font-orbitron text-[10px] tracking-[0.2em] text-cyan-300">
            {status === 'error' ? 'MITRE BUNDLE ERROR' : 'MITRE ATT&CK SYNC'}
          </span>
          {pct !== null && (
            <span className="font-mono text-[10px] text-slate-400 ml-auto">
              {pct.toFixed(0)}%
            </span>
          )}
        </div>
        <div className="mt-1.5 text-[10.5px] text-slate-300 truncate">
          {error || progress.message}
        </div>
        {pct !== null && (
          <div className="mt-1.5 h-[2px] bg-slate-800 rounded overflow-hidden">
            <div
              className="h-full bg-gradient-to-r from-cyan-500 to-purple-500 transition-all duration-200"
              style={{ width: `${pct}%`, boxShadow: '0 0 6px #00f0ff' }}
            />
          </div>
        )}
      </div>
    </div>
  );
}

export default function App() {
  const selectedTactic = useStore((s) => s.selectedTactic);
  const selectedTechnique = useStore((s) => s.selectedTechnique);
  const loadBundle = useStore((s) => s.loadBundle);
  const bundleStatus = useStore((s) => s.bundleStatus);

  // Boot the live MITRE STIX 2.1 fetch on first mount.
  useEffect(() => {
    if (bundleStatus === 'idle') {
      loadBundle().catch(() => {
        /* error surfaces via bundleError state */
      });
    }
    if (!isApiConfigured()) {
      // eslint-disable-next-line no-console
      console.info(
        '%c[MITRE GALAXY] Gemini API key not configured. AI intel will fall back to baseline content.',
        'color:#00f0ff;font-family:monospace'
      );
    }
  }, [bundleStatus, loadBundle]);

  return (
    <div className="relative w-screen h-screen overflow-hidden bg-slate-950 text-slate-100 select-none">
      {/* Animated background gradient */}
      <div className="pointer-events-none absolute inset-0 z-0">
        <div className="absolute inset-0 bg-gradient-to-br from-slate-950 via-slate-900/40 to-slate-950" />
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_center,rgba(168,85,247,0.08)_0%,transparent_60%)]" />
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_top_right,rgba(0,240,255,0.06)_0%,transparent_50%)]" />
        <div className="scan-lines absolute inset-0 opacity-[0.04]" />
      </div>

      {/* 3D Solar System Canvas */}
      <div className="absolute inset-0 z-10">
        <Suspense fallback={<LoadingFallback />}>
          <SolarSystem />
        </Suspense>
      </div>

      {/* HUD overlay */}
      <HUD />

      {/* Bundle streaming banner */}
      <BundleProgressBanner />

      {/* Left navigation */}
      <LeftPanel />

      {/* Right intelligence panel (auto-shows when technique selected) */}
      <RightPanel />

      {/* Dashboard widgets (only when no tactic selected) */}
      {!selectedTactic && !selectedTechnique && <DashboardWidgets />}

      {/* Bottom kill-chain timeline */}
      <BottomTimeline />

      {/* Floating AI chat assistant */}
      <AIChatAssistant />

      {/* Intro overlay (boot sequence) */}
      <IntroOverlay />

      {/* Corner decoration brackets */}
      <div className="pointer-events-none absolute top-2 left-2 z-20 w-6 h-6 border-l-2 border-t-2 border-cyan-400/40" />
      <div className="pointer-events-none absolute top-2 right-2 z-20 w-6 h-6 border-r-2 border-t-2 border-cyan-400/40" />
      <div className="pointer-events-none absolute bottom-2 left-2 z-20 w-6 h-6 border-l-2 border-b-2 border-cyan-400/40" />
      <div className="pointer-events-none absolute bottom-2 right-2 z-20 w-6 h-6 border-r-2 border-b-2 border-cyan-400/40" />
    </div>
  );
}
