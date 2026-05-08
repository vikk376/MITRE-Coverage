// =========================================================================
// MITRE ATT&CK — Type definitions + tactic metadata
// -------------------------------------------------------------------------
// This file does NOT contain the dataset itself — the actual MITRE ATT&CK
// content (15 tactics, 222 techniques, 475 sub-techniques as of v19,
// Nov 2025) is fetched in real time at runtime by `services/stixLoader.ts`
// from the official MITRE GitHub STIX 2.1 bundle:
//
//     https://github.com/mitre-attack/attack-stix-data
//
// What lives here:
//   1. The TypeScript interfaces every other module imports.
//   2. Per-tactic visual metadata (color / glow / icon / order) — info that
//      is NOT in the STIX bundle and needs to be supplied by the front-end.
//
// This is the architecture the user explicitly asked for: REAL, real-time
// MITRE mapping straight from the source of truth.
//
// MITRE ATT&CK® is a registered trademark of The MITRE Corporation.
// =========================================================================

// ---------- Sub-technique ------------------------------------------------
export interface SubTechnique {
  /** ATT&CK ID, e.g. 'T1059.001'. */
  id: string;
  /** STIX 2.1 object id, e.g. 'attack-pattern--…'. */
  stixId: string;
  name: string;
  description: string;
  platforms: string[];
  url: string;
}

// ---------- Technique ----------------------------------------------------
export interface Technique {
  /** ATT&CK ID, e.g. 'T1003'. */
  id: string;
  /** STIX 2.1 object id. */
  stixId: string;
  name: string;
  description: string;
  /** Tactic short-ids this technique belongs to (e.g. ['credential-access']). */
  tactics: string[];
  platforms: string[];
  dataSources: string[];
  /** MITRE-supplied detection guidance (markdown-ish prose). */
  detection: string;
  /** Sub-technique ATT&CK IDs ('T1003.001', …). */
  subTechniqueIds: string[];
  /** Fully resolved sub-technique objects. */
  subTechniques: SubTechnique[];
  /** Threat-actor names (intrusion-sets) observed using this technique. */
  threatActors: string[];
  /** Software (malware + tools) names that implement this technique. */
  malware: string[];
  /** CVE identifiers referenced by this technique. */
  cves: string[];
  /** Mitigation names that apply to this technique. */
  mitigations: string[];
  /** Heuristic severity derived from prevalence of actors / malware / CVEs. */
  severity: 'low' | 'medium' | 'high' | 'critical';
  /** Canonical ATT&CK URL. */
  url: string;
  /** Technique version reported by MITRE. */
  version?: string;
  /** Marked deprecated in upstream STIX. */
  deprecated: boolean;
}

// ---------- Tactic -------------------------------------------------------
export interface Tactic {
  stixId: string;
  /** Short id used in `kill_chain_phases.phase_name`, e.g. 'credential-access'. */
  shortId: string;
  name: string;
  description: string;
  /** Position in the kill chain (1 = first). Sourced from TACTIC_METADATA. */
  order: number;
  /** Front-end accent color. */
  color: string;
  /** Front-end glow color (used for shaders / box-shadow). */
  glow: string;
  /** lucide-react icon name. */
  icon: string;
  url: string;
}

// ---------- Threat actor (intrusion-set) ---------------------------------
export interface ThreatActor {
  stixId: string;
  /** ATT&CK ID, e.g. 'G0007'. */
  id: string;
  name: string;
  aliases: string[];
  description: string;
  /** Technique IDs this actor uses. */
  techniqueIds: string[];
  url: string;
}

// ---------- Software (malware + tools) -----------------------------------
export interface Software {
  stixId: string;
  /** ATT&CK ID, e.g. 'S0002'. */
  id: string;
  name: string;
  type: 'malware' | 'tool';
  description: string;
  platforms: string[];
  techniqueIds: string[];
  url: string;
}

// ---------- Mitigation ---------------------------------------------------
export interface Mitigation {
  stixId: string;
  /** ATT&CK ID, e.g. 'M1042'. */
  id: string;
  name: string;
  description: string;
  techniqueIds: string[];
  url: string;
}

// ---------- AttackBundle (full enterprise dataset) ----------------------
export interface AttackBundle {
  /** ATT&CK content version, e.g. '2.1'. */
  version: string;
  /** Upstream collection 'modified' timestamp (ISO-8601). */
  modified: string;
  tactics: Tactic[];
  techniques: Technique[];
  threatActors: ThreatActor[];
  software: Software[];
  mitigations: Mitigation[];
  stats: {
    tactics: number;
    techniques: number;
    subTechniques: number;
    threatActors: number;
    malware: number;
    tools: number;
    mitigations: number;
    critical: number;
  };
}

// =========================================================================
// Per-tactic visual metadata
// -------------------------------------------------------------------------
// As of MITRE ATT&CK v19 (Nov 2025), Enterprise has 15 tactics — the
// "Defense Evasion" tactic was split into two: "Stealth" (TA0005) and
// "Defense Impairment" (TA0112). Both new short-names and the legacy
// `defense-evasion` are mapped below so older STIX bundles continue to
// render correctly.
//
// Source: https://attack.mitre.org/tactics/enterprise/
// =========================================================================

export interface TacticMeta {
  order: number;
  color: string;
  glow: string;
  icon: string;
}

export const TACTIC_METADATA: Record<string, TacticMeta> = {
  'reconnaissance':       { order: 1,  color: '#06b6d4', glow: '#22d3ee', icon: 'Eye' },
  'resource-development': { order: 2,  color: '#0ea5e9', glow: '#38bdf8', icon: 'Boxes' },
  'initial-access':       { order: 3,  color: '#3b82f6', glow: '#60a5fa', icon: 'DoorOpen' },
  'execution':            { order: 4,  color: '#6366f1', glow: '#818cf8', icon: 'Terminal' },
  'persistence':          { order: 5,  color: '#8b5cf6', glow: '#a78bfa', icon: 'Anchor' },
  'privilege-escalation': { order: 6,  color: '#a855f7', glow: '#c084fc', icon: 'TrendingUp' },
  // v19 split — both new tactics:
  'stealth':              { order: 7,  color: '#c026d3', glow: '#e879f9', icon: 'EyeOff' },
  'defense-impairment':   { order: 8,  color: '#d946ef', glow: '#e879f9', icon: 'ShieldOff' },
  // Legacy pre-v19 short id (still appears in older bundles cached locally):
  'defense-evasion':      { order: 7,  color: '#c026d3', glow: '#e879f9', icon: 'Shield' },
  'credential-access':    { order: 9,  color: '#ec4899', glow: '#f472b6', icon: 'Key' },
  'discovery':            { order: 10, color: '#f43f5e', glow: '#fb7185', icon: 'Search' },
  'lateral-movement':     { order: 11, color: '#f97316', glow: '#fb923c', icon: 'Network' },
  'collection':           { order: 12, color: '#eab308', glow: '#facc15', icon: 'Archive' },
  'command-and-control':  { order: 13, color: '#84cc16', glow: '#a3e635', icon: 'Radio' },
  'exfiltration':         { order: 14, color: '#10b981', glow: '#34d399', icon: 'Upload' },
  'impact':               { order: 15, color: '#ef4444', glow: '#f87171', icon: 'Skull' },
};

export const DEFAULT_TACTIC_META: TacticMeta = {
  order: 99,
  color: '#64748b',
  glow: '#94a3b8',
  icon: 'Circle',
};
