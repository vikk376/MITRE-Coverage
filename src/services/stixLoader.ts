/**
 * MITRE ATT&CK STIX Loader
 * -------------------------
 * Fetches the official MITRE ATT&CK Enterprise STIX 2.1 bundle from
 * mitre-attack/attack-stix-data on GitHub and parses it into the typed
 * structures defined in src/data/mitre.ts.
 *
 * Caching strategy:
 *   1. On first load, fetch the bundle (~50 MB) from GitHub raw.
 *   2. Persist parsed result + raw version metadata in IndexedDB.
 *   3. On subsequent loads, hit IndexedDB first; in the background,
 *      check the upstream `modified` timestamp via the lightweight
 *      collection-index.json. Refresh only when MITRE publishes a new
 *      release.
 *
 * Why client-side and not bundled?
 *   - 50 MB JSON would balloon the bundle and stale instantly.
 *   - Browsers are not subject to the dev-environment network allowlist.
 *   - This is what the user explicitly asked for: real-time MITRE mapping.
 *
 * Source of truth:
 *   https://github.com/mitre-attack/attack-stix-data
 */

import {
  AttackBundle,
  Tactic,
  Technique,
  SubTechnique,
  ThreatActor,
  Software,
  Mitigation,
  TACTIC_METADATA,
  DEFAULT_TACTIC_META,
} from '../data/mitre';

// ============================================================================
// Configuration
// ============================================================================

const GITHUB_RAW_BASE =
  'https://raw.githubusercontent.com/mitre-attack/attack-stix-data/master';

const ENTERPRISE_BUNDLE_URL = `${GITHUB_RAW_BASE}/enterprise-attack/enterprise-attack.json`;
const COLLECTION_INDEX_URL = `${GITHUB_RAW_BASE}/index.json`;

// CDN fallback for users behind GitHub blocks (jsDelivr mirrors public GH repos).
const JSDELIVR_BUNDLE_URL =
  'https://cdn.jsdelivr.net/gh/mitre-attack/attack-stix-data@master/enterprise-attack/enterprise-attack.json';

const ENTERPRISE_COLLECTION_ID =
  'x-mitre-collection--1f5f1533-f617-4ca8-9ab4-6a02367fa019';

const IDB_NAME = 'mitre-attck-cache';
const IDB_VERSION = 1;
const IDB_STORE = 'bundles';
const IDB_KEY = 'enterprise-current';

// ============================================================================
// STIX object shape (loose — STIX is large; we only type what we read)
// ============================================================================

interface StixExternalRef {
  source_name: string;
  external_id?: string;
  url?: string;
  description?: string;
}

interface StixKillChainPhase {
  kill_chain_name: string;
  phase_name: string;
}

interface StixObject {
  id: string;
  type: string;
  name?: string;
  description?: string;
  aliases?: string[];
  external_references?: StixExternalRef[];
  kill_chain_phases?: StixKillChainPhase[];
  x_mitre_shortname?: string;
  x_mitre_platforms?: string[];
  x_mitre_data_sources?: string[];
  x_mitre_detection?: string;
  x_mitre_is_subtechnique?: boolean;
  x_mitre_deprecated?: boolean;
  x_mitre_version?: string;
  x_mitre_domains?: string[];
  revoked?: boolean;
  modified?: string;
  source_ref?: string;
  target_ref?: string;
  relationship_type?: string;
  labels?: string[];
}

interface StixBundle {
  type: 'bundle';
  id: string;
  spec_version?: string;
  objects: StixObject[];
}

// ============================================================================
// IndexedDB helpers
// ============================================================================

function openDB(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(IDB_NAME, IDB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(IDB_STORE)) {
        db.createObjectStore(IDB_STORE);
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

interface CachedEntry {
  bundle: AttackBundle;
  fetchedAt: string;
  upstreamModified: string;
}

async function idbGet(): Promise<CachedEntry | null> {
  try {
    const db = await openDB();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(IDB_STORE, 'readonly');
      const req = tx.objectStore(IDB_STORE).get(IDB_KEY);
      req.onsuccess = () => resolve((req.result as CachedEntry) ?? null);
      req.onerror = () => reject(req.error);
    });
  } catch {
    return null;
  }
}

async function idbPut(entry: CachedEntry): Promise<void> {
  try {
    const db = await openDB();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(IDB_STORE, 'readwrite');
      tx.objectStore(IDB_STORE).put(entry, IDB_KEY);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch {
    /* non-fatal — cache miss is acceptable */
  }
}

async function idbClear(): Promise<void> {
  try {
    const db = await openDB();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(IDB_STORE, 'readwrite');
      tx.objectStore(IDB_STORE).delete(IDB_KEY);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch {
    /* ignore */
  }
}

// ============================================================================
// Network fetch (with progress + CDN fallback)
// ============================================================================

export interface LoadProgress {
  phase: 'init' | 'downloading' | 'parsing' | 'mapping' | 'caching' | 'done' | 'error';
  loaded?: number;
  total?: number;
  message: string;
}

type ProgressCb = (p: LoadProgress) => void;

async function fetchBundleWithProgress(
  url: string,
  onProgress: ProgressCb
): Promise<StixBundle> {
  const res = await fetch(url, { mode: 'cors' });
  if (!res.ok) throw new Error(`HTTP ${res.status} fetching ${url}`);

  const total = Number(res.headers.get('Content-Length')) || 0;
  if (!res.body) {
    // Fallback if streaming unavailable
    onProgress({ phase: 'downloading', loaded: 0, total, message: 'Downloading…' });
    const json = await res.json();
    return json as StixBundle;
  }

  const reader = res.body.getReader();
  const chunks: Uint8Array[] = [];
  let loaded = 0;
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    chunks.push(value);
    loaded += value.length;
    onProgress({
      phase: 'downloading',
      loaded,
      total,
      message: `Downloading MITRE ATT&CK bundle… ${(loaded / 1024 / 1024).toFixed(1)} MB`,
    });
  }

  onProgress({ phase: 'parsing', loaded, total, message: 'Parsing STIX 2.1 bundle…' });
  const blob = new Blob(chunks as BlobPart[]);
  const text = await blob.text();
  return JSON.parse(text) as StixBundle;
}

async function fetchUpstreamModified(): Promise<string | null> {
  try {
    const res = await fetch(COLLECTION_INDEX_URL, { mode: 'cors' });
    if (!res.ok) return null;
    const idx = (await res.json()) as {
      collections: Array<{
        id: string;
        versions: Array<{ version: string; url: string; modified: string }>;
      }>;
    };
    const enterprise = idx.collections.find((c) => c.id === ENTERPRISE_COLLECTION_ID);
    if (!enterprise || !enterprise.versions.length) return null;
    // Versions array is sorted newest-first by MITRE.
    return enterprise.versions[0].modified;
  } catch {
    return null;
  }
}

// ============================================================================
// STIX → AttackBundle parser
// ============================================================================

/** Strip ATT&CK markdown citations like (Citation: Foo 2021) */
function cleanText(s: string | undefined): string {
  if (!s) return '';
  return s
    .replace(/\(Citation:[^)]*\)/g, '')
    .replace(/\[([^\]]+)\]\(https?:\/\/[^)]+\)/g, '$1')
    .replace(/\s+/g, ' ')
    .trim();
}

function getAttackId(obj: StixObject): string | null {
  const ref = obj.external_references?.find((r) => r.source_name === 'mitre-attack');
  return ref?.external_id ?? null;
}

function getAttackUrl(obj: StixObject): string {
  const ref = obj.external_references?.find((r) => r.source_name === 'mitre-attack');
  return ref?.url ?? 'https://attack.mitre.org/';
}

function getCves(obj: StixObject): string[] {
  if (!obj.external_references) return [];
  const cves = new Set<string>();
  for (const ref of obj.external_references) {
    if (ref.source_name?.toLowerCase() === 'cve' && ref.external_id) {
      cves.add(ref.external_id);
    }
    // CVEs sometimes appear in description text
    if (ref.description) {
      const matches = ref.description.match(/CVE-\d{4}-\d{4,7}/gi);
      if (matches) matches.forEach((m) => cves.add(m.toUpperCase()));
    }
  }
  return Array.from(cves);
}

function isEnterprise(obj: StixObject): boolean {
  // Enterprise objects either have x_mitre_domains containing enterprise-attack
  // or kill_chain_name == "mitre-attack".
  if (obj.x_mitre_domains?.includes('enterprise-attack')) return true;
  if (obj.kill_chain_phases?.some((p) => p.kill_chain_name === 'mitre-attack')) return true;
  return false;
}

function deriveSeverity(t: {
  threatActors: string[];
  malware: string[];
  cves: string[];
  platforms: string[];
}): 'low' | 'medium' | 'high' | 'critical' {
  const score =
    t.threatActors.length * 1.5 +
    t.malware.length * 1.0 +
    t.cves.length * 2.0 +
    Math.min(t.platforms.length, 5) * 0.5;
  if (score >= 30) return 'critical';
  if (score >= 15) return 'high';
  if (score >= 6) return 'medium';
  return 'low';
}

/**
 * Parse a STIX bundle into our typed AttackBundle.
 * This is pure (no I/O), so it can be unit-tested.
 */
export function parseStixBundle(
  stix: StixBundle,
  onProgress?: ProgressCb
): AttackBundle {
  onProgress?.({ phase: 'mapping', message: 'Indexing STIX objects…' });

  // 1. Bucket objects by type (filter to enterprise + non-revoked + non-deprecated).
  const tacticsRaw: StixObject[] = [];
  const attackPatterns: StixObject[] = [];
  const intrusionSets: StixObject[] = [];
  const malware: StixObject[] = [];
  const tools: StixObject[] = [];
  const mitigations: StixObject[] = [];
  const relationships: StixObject[] = [];

  for (const obj of stix.objects) {
    if (obj.revoked) continue;
    if (obj.x_mitre_deprecated) continue;
    switch (obj.type) {
      case 'x-mitre-tactic':
        tacticsRaw.push(obj);
        break;
      case 'attack-pattern':
        if (isEnterprise(obj)) attackPatterns.push(obj);
        break;
      case 'intrusion-set':
        intrusionSets.push(obj);
        break;
      case 'malware':
        if (!obj.x_mitre_domains || obj.x_mitre_domains.includes('enterprise-attack')) {
          malware.push(obj);
        }
        break;
      case 'tool':
        if (!obj.x_mitre_domains || obj.x_mitre_domains.includes('enterprise-attack')) {
          tools.push(obj);
        }
        break;
      case 'course-of-action':
        if (!obj.x_mitre_domains || obj.x_mitre_domains.includes('enterprise-attack')) {
          mitigations.push(obj);
        }
        break;
      case 'relationship':
        relationships.push(obj);
        break;
    }
  }

  // 2. Build STIX-id lookup tables (we need names when we resolve relationships).
  const byStixId = new Map<string, StixObject>();
  [
    ...tacticsRaw,
    ...attackPatterns,
    ...intrusionSets,
    ...malware,
    ...tools,
    ...mitigations,
  ].forEach((o) => byStixId.set(o.id, o));

  // 3. Tactics
  onProgress?.({ phase: 'mapping', message: 'Mapping tactics…' });
  const tactics: Tactic[] = tacticsRaw
    .map((t) => {
      const shortId = t.x_mitre_shortname ?? '';
      const meta = TACTIC_METADATA[shortId] ?? DEFAULT_TACTIC_META;
      return {
        stixId: t.id,
        shortId,
        name: t.name ?? shortId,
        description: cleanText(t.description),
        order: meta.order,
        color: meta.color,
        glow: meta.glow,
        icon: meta.icon,
        url: getAttackUrl(t),
      };
    })
    .sort((a, b) => a.order - b.order);

  // 4. First-pass technique map (sub-techniques attach in pass 2).
  onProgress?.({ phase: 'mapping', message: 'Mapping techniques and sub-techniques…' });

  const techMap = new Map<string, Technique>();
  const subTechMap = new Map<string, SubTechnique>();
  // Map technique-stix-id → parent T-id (used to attach sub-techniques later).

  for (const ap of attackPatterns) {
    const id = getAttackId(ap);
    if (!id) continue;

    const tacticShortIds =
      ap.kill_chain_phases
        ?.filter((p) => p.kill_chain_name === 'mitre-attack')
        .map((p) => p.phase_name) ?? [];

    if (ap.x_mitre_is_subtechnique) {
      const sub: SubTechnique = {
        id,
        stixId: ap.id,
        name: ap.name ?? id,
        description: cleanText(ap.description),
        platforms: ap.x_mitre_platforms ?? [],
        url: getAttackUrl(ap),
      };
      subTechMap.set(id, sub);
    } else {
      const tech: Technique = {
        id,
        stixId: ap.id,
        name: ap.name ?? id,
        description: cleanText(ap.description),
        tactics: tacticShortIds,
        platforms: ap.x_mitre_platforms ?? [],
        dataSources: ap.x_mitre_data_sources ?? [],
        detection: cleanText(ap.x_mitre_detection),
        subTechniqueIds: [],
        subTechniques: [],
        threatActors: [],
        malware: [],
        cves: getCves(ap),
        mitigations: [],
        severity: 'low', // computed at the end
        url: getAttackUrl(ap),
        version: ap.x_mitre_version,
        deprecated: ap.x_mitre_deprecated ?? false,
      };
      techMap.set(id, tech);
    }
  }

  // 5. Attach sub-techniques to parents (T1003.001 → T1003).
  for (const [subId, sub] of subTechMap) {
    const dot = subId.indexOf('.');
    if (dot < 0) continue;
    const parentId = subId.slice(0, dot);
    const parent = techMap.get(parentId);
    if (!parent) continue;
    parent.subTechniqueIds.push(subId);
    parent.subTechniques.push(sub);
  }
  // Stable sort sub-techniques by id.
  for (const tech of techMap.values()) {
    tech.subTechniques.sort((a, b) => a.id.localeCompare(b.id));
    tech.subTechniqueIds.sort();
  }

  // 6. Resolve relationships:
  //    - intrusion-set --uses--> attack-pattern   (threat actor uses technique)
  //    - malware/tool  --uses--> attack-pattern   (software implements technique)
  //    - course-of-action --mitigates--> attack-pattern (mitigation)
  onProgress?.({ phase: 'mapping', message: 'Resolving threat-actor relationships…' });

  // We index relationships by target_ref for O(1) lookup later.
  const usesByTarget = new Map<string, StixObject[]>(); // target_ref → relationships of type 'uses'
  const mitigatesByTarget = new Map<string, StixObject[]>();

  for (const rel of relationships) {
    if (!rel.target_ref) continue;
    if (rel.relationship_type === 'uses') {
      const arr = usesByTarget.get(rel.target_ref);
      if (arr) arr.push(rel);
      else usesByTarget.set(rel.target_ref, [rel]);
    } else if (rel.relationship_type === 'mitigates') {
      const arr = mitigatesByTarget.get(rel.target_ref);
      if (arr) arr.push(rel);
      else mitigatesByTarget.set(rel.target_ref, [rel]);
    }
  }

  // Helper: collect threat-actor / software / mitigation names for a given technique stixId.
  const enrichTechnique = (tech: Technique) => {
    // Look at relationships against the technique itself AND each sub-technique.
    const targetIds = [tech.stixId, ...tech.subTechniques.map((s) => s.stixId)];

    const actorSet = new Set<string>();
    const malwareSet = new Set<string>();
    const mitigationSet = new Set<string>();

    for (const tid of targetIds) {
      const usesRels = usesByTarget.get(tid) ?? [];
      for (const rel of usesRels) {
        const src = rel.source_ref ? byStixId.get(rel.source_ref) : undefined;
        if (!src || !src.name) continue;
        if (src.type === 'intrusion-set') actorSet.add(src.name);
        else if (src.type === 'malware' || src.type === 'tool') malwareSet.add(src.name);
      }
      const mitRels = mitigatesByTarget.get(tid) ?? [];
      for (const rel of mitRels) {
        const src = rel.source_ref ? byStixId.get(rel.source_ref) : undefined;
        if (src && src.type === 'course-of-action' && src.name) mitigationSet.add(src.name);
      }
    }

    tech.threatActors = Array.from(actorSet).sort();
    tech.malware = Array.from(malwareSet).sort();
    tech.mitigations = Array.from(mitigationSet).sort();
    tech.severity = deriveSeverity(tech);
  };

  for (const tech of techMap.values()) enrichTechnique(tech);

  // 7. Build threat-actor / software / mitigation lists with their technique mappings.
  const buildTechniqueLookup = () => {
    // For each source-ref, what attack-pattern stixIds does it use?
    const lookup = new Map<string, Set<string>>();
    for (const rel of relationships) {
      if (rel.relationship_type !== 'uses' || !rel.source_ref || !rel.target_ref) continue;
      const target = byStixId.get(rel.target_ref);
      if (!target || target.type !== 'attack-pattern') continue;
      const tid = getAttackId(target);
      if (!tid) continue;
      const set = lookup.get(rel.source_ref);
      if (set) set.add(tid);
      else lookup.set(rel.source_ref, new Set([tid]));
    }
    return lookup;
  };
  const sourceUsesIds = buildTechniqueLookup();

  const buildMitigationLookup = () => {
    const lookup = new Map<string, Set<string>>();
    for (const rel of relationships) {
      if (rel.relationship_type !== 'mitigates' || !rel.source_ref || !rel.target_ref) continue;
      const target = byStixId.get(rel.target_ref);
      if (!target || target.type !== 'attack-pattern') continue;
      const tid = getAttackId(target);
      if (!tid) continue;
      const set = lookup.get(rel.source_ref);
      if (set) set.add(tid);
      else lookup.set(rel.source_ref, new Set([tid]));
    }
    return lookup;
  };
  const sourceMitigatesIds = buildMitigationLookup();

  const threatActors: ThreatActor[] = intrusionSets
    .filter((g) => getAttackId(g))
    .map((g) => ({
      stixId: g.id,
      id: getAttackId(g)!,
      name: g.name ?? '',
      aliases: g.aliases ?? [],
      description: cleanText(g.description),
      techniqueIds: Array.from(sourceUsesIds.get(g.id) ?? []).sort(),
      url: getAttackUrl(g),
    }))
    .sort((a, b) => a.name.localeCompare(b.name));

  const software: Software[] = [...malware, ...tools]
    .filter((s) => getAttackId(s))
    .map((s) => ({
      stixId: s.id,
      id: getAttackId(s)!,
      name: s.name ?? '',
      type: (s.type === 'malware' ? 'malware' : 'tool') as 'malware' | 'tool',
      description: cleanText(s.description),
      platforms: s.x_mitre_platforms ?? [],
      techniqueIds: Array.from(sourceUsesIds.get(s.id) ?? []).sort(),
      url: getAttackUrl(s),
    }))
    .sort((a, b) => a.name.localeCompare(b.name));

  const mitigationsOut: Mitigation[] = mitigations
    .filter((m) => getAttackId(m))
    .map((m) => ({
      stixId: m.id,
      id: getAttackId(m)!,
      name: m.name ?? '',
      description: cleanText(m.description),
      techniqueIds: Array.from(sourceMitigatesIds.get(m.id) ?? []).sort(),
      url: getAttackUrl(m),
    }))
    .sort((a, b) => a.id.localeCompare(b.id));

  // 8. Final stats
  const techniques = Array.from(techMap.values()).sort((a, b) => a.id.localeCompare(b.id));
  const subTotal = techniques.reduce((acc, t) => acc + t.subTechniques.length, 0);
  const criticalCount = techniques.filter((t) => t.severity === 'critical').length;

  // Resolve bundle version from the x-mitre-collection object if present.
  const collection = stix.objects.find((o) => o.type === 'x-mitre-collection');
  const version =
    (collection as { x_mitre_attack_spec_version?: string } | undefined)
      ?.x_mitre_attack_spec_version ?? 'unknown';
  const modified = collection?.modified ?? '';

  return {
    version,
    modified,
    tactics,
    techniques,
    threatActors,
    software,
    mitigations: mitigationsOut,
    stats: {
      tactics: tactics.length,
      techniques: techniques.length,
      subTechniques: subTotal,
      threatActors: threatActors.length,
      malware: software.filter((s) => s.type === 'malware').length,
      tools: software.filter((s) => s.type === 'tool').length,
      mitigations: mitigationsOut.length,
      critical: criticalCount,
    },
  };
}

// ============================================================================
// Public entrypoint
// ============================================================================

let inFlight: Promise<AttackBundle> | null = null;

export async function loadAttackBundle(
  onProgress: ProgressCb = () => {},
  options: { forceRefresh?: boolean } = {}
): Promise<AttackBundle> {
  if (inFlight) return inFlight;

  inFlight = (async () => {
    try {
      onProgress({ phase: 'init', message: 'Checking local cache…' });

      // Step 1: try IndexedDB unless forced refresh.
      const cached = options.forceRefresh ? null : await idbGet();

      // Step 2: ask MITRE what the latest upstream version is (cheap).
      const upstreamModified = await fetchUpstreamModified();

      if (
        cached &&
        upstreamModified &&
        cached.upstreamModified === upstreamModified
      ) {
        onProgress({
          phase: 'done',
          message: `Loaded ${cached.bundle.stats.techniques} techniques from cache (MITRE ${cached.bundle.version})`,
        });
        return cached.bundle;
      }

      // Step 3: download. Try GitHub raw, then jsDelivr fallback.
      let stix: StixBundle;
      try {
        stix = await fetchBundleWithProgress(ENTERPRISE_BUNDLE_URL, onProgress);
      } catch (err) {
        // eslint-disable-next-line no-console
        console.warn('[stixLoader] GitHub raw failed, trying jsDelivr:', err);
        onProgress({
          phase: 'downloading',
          message: 'GitHub unreachable, falling back to jsDelivr…',
        });
        stix = await fetchBundleWithProgress(JSDELIVR_BUNDLE_URL, onProgress);
      }

      // Step 4: parse & cache.
      const bundle = parseStixBundle(stix, onProgress);

      onProgress({ phase: 'caching', message: 'Caching bundle for offline use…' });
      await idbPut({
        bundle,
        fetchedAt: new Date().toISOString(),
        upstreamModified: upstreamModified ?? new Date().toISOString(),
      });

      onProgress({
        phase: 'done',
        message: `Loaded ${bundle.stats.techniques} techniques (MITRE ${bundle.version})`,
      });
      return bundle;
    } catch (err) {
      // If we have a stale cache, return it rather than failing entirely.
      const stale = await idbGet();
      if (stale) {
        onProgress({
          phase: 'done',
          message: `Network error — using cached bundle (${stale.bundle.stats.techniques} techniques)`,
        });
        return stale.bundle;
      }
      onProgress({
        phase: 'error',
        message: err instanceof Error ? err.message : 'Failed to load MITRE ATT&CK data',
      });
      throw err;
    } finally {
      inFlight = null;
    }
  })();

  return inFlight;
}

/** Force a hard refresh next load. */
export async function clearAttackCache(): Promise<void> {
  await idbClear();
}
