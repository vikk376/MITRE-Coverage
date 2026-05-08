// Gemini AI Service - Threat Intelligence Engine
// All API keys read from environment variables - never hardcoded

import type { Technique, SubTechnique } from '../data/mitre';

const GEMINI_API_KEY = import.meta.env.VITE_GEMINI_API_KEY || '';
const GEMINI_MODEL = import.meta.env.VITE_GEMINI_MODEL || 'gemini-2.0-flash-exp';
const GEMINI_ENDPOINT = `https://generativelanguage.googleapis.com/v1beta/models/${GEMINI_MODEL}:generateContent`;

export interface AIIntelligence {
  attackerThinking: string;
  detectionEngineering: string;
  importantLogs: string[];
  detectionLogic: string;
  kqlQueries: {
    basic?: string;
    advanced?: string;
    correlation?: string;
    hunting?: string;
    ueba?: string;
  };
  useCases: string[];
  threatIntel: string;
  defensiveRecommendations: string[];
  attackSimulation: string[];
}

export const isApiConfigured = (): boolean => {
  return Boolean(GEMINI_API_KEY) && GEMINI_API_KEY !== 'YOUR_GEMINI_API_KEY_HERE';
};

// Sanitize user input to prevent prompt injection
const sanitize = (input: string): string => {
  return input
    .replace(/[<>]/g, '')
    .replace(/```/g, '')
    .replace(/system:/gi, '')
    .replace(/ignore\s+previous/gi, '')
    .substring(0, 4000);
};

interface GeminiResponse {
  candidates?: Array<{
    content?: {
      parts?: Array<{ text?: string }>;
    };
  }>;
  error?: { message: string };
}

const callGemini = async (prompt: string, expectJson = false): Promise<string> => {
  if (!isApiConfigured()) {
    throw new Error('Gemini API key not configured. Set VITE_GEMINI_API_KEY in .env file.');
  }

  const body = {
    contents: [{ parts: [{ text: sanitize(prompt) }] }],
    generationConfig: {
      temperature: 0.7,
      topK: 40,
      topP: 0.95,
      maxOutputTokens: 4096,
      ...(expectJson ? { responseMimeType: 'application/json' } : {}),
    },
    safetySettings: [
      { category: 'HARM_CATEGORY_HARASSMENT', threshold: 'BLOCK_NONE' },
      { category: 'HARM_CATEGORY_HATE_SPEECH', threshold: 'BLOCK_NONE' },
      { category: 'HARM_CATEGORY_DANGEROUS_CONTENT', threshold: 'BLOCK_NONE' },
    ],
  };

  const res = await fetch(`${GEMINI_ENDPOINT}?key=${encodeURIComponent(GEMINI_API_KEY)}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });

  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`Gemini API error (${res.status}): ${errText.substring(0, 200)}`);
  }

  const data: GeminiResponse = await res.json();
  if (data.error) throw new Error(data.error.message);

  const text = data.candidates?.[0]?.content?.parts?.[0]?.text;
  if (!text) throw new Error('Empty response from Gemini');
  return text;
};

// Generate full AI intelligence analysis for a technique or sub-technique
export const generateThreatIntelligence = async (
  technique: Technique,
  subTechnique?: SubTechnique
): Promise<AIIntelligence> => {
  const target = subTechnique
    ? `${technique.name} (${technique.id}) — Sub-Technique: ${subTechnique.name} (${subTechnique.id})`
    : `${technique.name} (${technique.id})`;

  const prompt = `You are a senior SOC analyst and threat intelligence expert. Analyze the MITRE ATT&CK technique below and respond ONLY with valid JSON matching the schema. Do not wrap in markdown, do not add commentary outside JSON.

TECHNIQUE: ${target}
DESCRIPTION: ${technique.description}
PLATFORMS: ${technique.platforms.join(', ')}
DATA SOURCES: ${technique.dataSources.join(', ')}
${technique.threatActors?.length ? `KNOWN ACTORS: ${technique.threatActors.join(', ')}` : ''}
${technique.malware?.length ? `KNOWN MALWARE: ${technique.malware.join(', ')}` : ''}

Required JSON schema:
{
  "attackerThinking": "string — 3-4 sentences on why attackers use this, what they gain, how they move forward, real-world patterns, APT mapping",
  "detectionEngineering": "string — 3-4 sentences on telemetry strategy, log priorities, correlation approach",
  "importantLogs": ["array of 6-10 specific log sources / event IDs / KQL tables relevant for detection"],
  "detectionLogic": "string — concrete detection ideas, correlations, behavioral analytics, threat chaining (3-4 sentences)",
  "kqlQueries": {
    "basic": "production-ready KQL query for Microsoft Sentinel / Defender XDR — single technique detection",
    "advanced": "advanced KQL with multiple signal correlation",
    "correlation": "KQL joining multiple tables for attack chain detection",
    "hunting": "proactive threat hunting KQL with anomaly logic",
    "ueba": "KQL implementing user/entity behavior baselining"
  },
  "useCases": ["6-8 concrete SOC use cases — detection, alerting, SOAR, IR playbook ideas"],
  "threatIntel": "string — 3-4 sentences on real-world malware, threat actors, CVE mapping, IOC patterns, emerging threats",
  "defensiveRecommendations": ["8-10 specific recommendations: prevention, hardening, monitoring, Zero Trust, EDR, IAM, segmentation"],
  "attackSimulation": ["5-7 red/purple team simulation ideas, Atomic Red Team test numbers, Caldera abilities, adversary emulation references"]
}

All KQL queries must be production-grade, syntactically correct, and use real Sentinel/Defender table names (DeviceProcessEvents, SecurityEvent, SigninLogs, IdentityLogonEvents, EmailEvents, DeviceFileEvents, etc.). Return ONLY the JSON object.`;

  const text = await callGemini(prompt, true);
  // Strip any accidental code fences
  const cleaned = text.replace(/```json\n?/g, '').replace(/```\n?/g, '').trim();
  try {
    return JSON.parse(cleaned) as AIIntelligence;
  } catch (e) {
    // Try to extract JSON from text
    const match = cleaned.match(/\{[\s\S]*\}/);
    if (match) {
      return JSON.parse(match[0]) as AIIntelligence;
    }
    throw new Error('Failed to parse AI response as JSON');
  }
};

// Open chat-style query for the AI Assistant
export const askAIAssistant = async (
  question: string,
  context?: string
): Promise<string> => {
  const prompt = `You are a senior cybersecurity analyst and KQL expert specializing in Microsoft Sentinel, Defender XDR, MITRE ATT&CK, threat hunting, and detection engineering.

${context ? `CURRENT CONTEXT:\n${context}\n\n` : ''}USER QUESTION: ${question}

Respond clearly and concisely. When generating KQL, use real Sentinel/Defender table names and proper syntax. When discussing detections, map to MITRE ATT&CK technique IDs. Use markdown for code blocks (\`\`\`kql ... \`\`\`). Keep responses focused and actionable.`;

  return await callGemini(prompt);
};

// Generate KQL on demand
export const generateKQL = async (
  description: string,
  technique?: Technique
): Promise<string> => {
  const prompt = `Generate a production-grade KQL query for Microsoft Sentinel / Defender XDR.

REQUIREMENT: ${description}
${technique ? `MITRE TECHNIQUE: ${technique.id} - ${technique.name}` : ''}

Output ONLY the KQL query — no commentary, no explanation, no markdown fences. Use realistic table names: DeviceProcessEvents, DeviceNetworkEvents, DeviceFileEvents, DeviceLogonEvents, SecurityEvent, SigninLogs, AuditLogs, EmailEvents, IdentityLogonEvents, IdentityDirectoryEvents, etc.`;

  const result = await callGemini(prompt);
  return result.replace(/```kql\n?/g, '').replace(/```\n?/g, '').trim();
};

// Cache helper to avoid repeated API calls
const cache = new Map<string, { data: AIIntelligence; timestamp: number }>();
const CACHE_TTL = 1000 * 60 * 60; // 1 hour

export const getCachedIntelligence = (key: string): AIIntelligence | null => {
  const entry = cache.get(key);
  if (!entry) return null;
  if (Date.now() - entry.timestamp > CACHE_TTL) {
    cache.delete(key);
    return null;
  }
  return entry.data;
};

export const setCachedIntelligence = (key: string, data: AIIntelligence): void => {
  cache.set(key, { data, timestamp: Date.now() });
};

// Fallback intelligence (when API is not configured)
export const getFallbackIntelligence = (
  technique: Technique,
  subTechnique?: SubTechnique
): AIIntelligence => {
  return {
    attackerThinking: `Attackers leverage ${subTechnique?.name || technique.name} as part of the ${technique.tactics[0] || 'kill-chain'} tactic. ${technique.description} This technique is commonly chained with credential access and lateral movement steps to expand foothold within the environment. Threat actors such as ${technique.threatActors?.length ? technique.threatActors.join(', ') : 'multiple APT groups'} have been observed using this approach against enterprise targets.`,
    detectionEngineering: `Detection requires telemetry from ${technique.dataSources.join(', ')}. Implement layered monitoring across endpoint, identity, and network sources. Correlate process creation events with command-line content, parent-child relationships, and file system changes to surface high-fidelity alerts. Reduce false positives by establishing baselines for legitimate administrative activity.`,
    importantLogs: [
      'DeviceProcessEvents (Defender XDR)',
      'SecurityEvent EventID 4688 (Process Creation)',
      'Sysmon Event ID 1 (Process Create)',
      'Sysmon Event ID 3 (Network Connection)',
      'SigninLogs (Azure AD)',
      'IdentityLogonEvents',
      'DeviceNetworkEvents',
      'DeviceFileEvents',
    ],
    detectionLogic: `Build detections that combine signals: process command-line patterns, parent process anomalies, network beaconing characteristics, and authentication anomalies. Use UEBA to flag deviation from per-user baselines. Chain detections across the kill-chain — for example, suspicious child of Office process, followed by network egress to rare destination, followed by registry persistence write.`,
    kqlQueries: {
      basic: `// Detection for ${technique.id} - ${technique.name}\n// Reference: ${technique.url}\nDeviceProcessEvents\n| where Timestamp > ago(24h)\n| where ProcessCommandLine has_any ("suspicious_indicator_1", "suspicious_indicator_2")\n| project Timestamp, DeviceName, AccountName, FileName, ProcessCommandLine, InitiatingProcessFileName`,
      advanced: `// Advanced behavioural correlation for ${technique.id}\nlet susp = DeviceProcessEvents | where Timestamp > ago(7d);\nlet net  = DeviceNetworkEvents  | where Timestamp > ago(7d);\nsusp\n| join kind=inner net on DeviceId, $left.InitiatingProcessId == $right.InitiatingProcessId\n| project Timestamp, DeviceName, AccountName, ProcessCommandLine, RemoteIP, RemoteUrl`,
      correlation: `// Multi-source correlation for ${technique.id}\nDeviceProcessEvents\n| where Timestamp > ago(1d)\n| join kind=inner (SecurityAlert | where Timestamp > ago(1d)) on $left.DeviceName == $right.CompromisedEntity\n| project Timestamp, DeviceName, AlertName, ProcessCommandLine`,
      hunting: `// 30-day hunt for ${technique.id}\nDeviceProcessEvents\n| where Timestamp > ago(30d)\n| summarize Count=count(), Hosts=dcount(DeviceId) by AccountName, FileName, bin(Timestamp,1d)\n| where Count > 5 or Hosts > 3\n| sort by Count desc`,
      ueba: `// UEBA baseline deviation for ${technique.id}\nlet baseline = DeviceProcessEvents | where Timestamp between (ago(30d) .. ago(1d)) | summarize avg=avg(toreal(1)), stdev=stdev(toreal(1)) by AccountName;\nDeviceProcessEvents\n| where Timestamp > ago(1d)\n| summarize today=count() by AccountName\n| join kind=inner baseline on AccountName\n| where today > avg + 3 * stdev`,
    },
    useCases: [
      `Real-time alert when ${technique.name} indicators are observed on production servers`,
      'Threat hunting query scheduled daily to surface anomalous patterns',
      'SOAR playbook for automatic host isolation on critical asset detections',
      'Weekly hunt review for analyst-driven validation',
      'Integration with TI feeds for IOC enrichment',
      'Risk scoring contribution to user/device trust score',
    ],
    threatIntel: `${technique.threatActors?.length ? `Known threat actors: ${technique.threatActors.join(', ')}. ` : ''}${technique.malware?.length ? `Associated malware: ${technique.malware.join(', ')}. ` : ''}${technique.cves?.length ? `Related CVEs: ${technique.cves.join(', ')}. ` : ''}This technique continues to evolve with attackers adapting to evade modern EDR and XDR detection. Recent campaigns have shown increased use of obfuscation, signed binaries, and living-off-the-land approaches.`,
    defensiveRecommendations: [
      'Implement application allowlisting (WDAC / AppLocker)',
      'Enable PowerShell script block logging and constrained language mode',
      'Deploy attack surface reduction rules in Microsoft Defender',
      'Apply principle of least privilege; disable local admin rights',
      'Enable MFA on all accounts; require phishing-resistant MFA for privileged users',
      'Network segmentation isolating critical assets',
      'Continuous patching with priority on internet-facing services',
      'Deploy EDR with auto-response capabilities',
      'Implement Zero Trust access architecture',
      'Regular tabletop exercises and red-team validation',
    ],
    attackSimulation: [
      'Atomic Red Team T-tests aligned with this technique',
      'MITRE Caldera adversary emulation plan',
      'Custom Cobalt Strike-style profile execution in lab',
      'Purple team exercise validating detection coverage',
      'Automated breach-and-attack-simulation (BAS) campaign',
    ],
  };
};
