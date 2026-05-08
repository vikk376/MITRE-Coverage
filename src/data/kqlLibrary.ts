/**
 * Curated KQL Library for MITRE ATT&CK Techniques
 * ------------------------------------------------
 * MITRE ATT&CK does not ship KQL queries. This file maps technique IDs to
 * production-ready Microsoft Sentinel / Defender XDR detections written
 * against real schemas (DeviceProcessEvents, SigninLogs, IdentityLogonEvents,
 * EmailEvents, etc.). When a technique has no curated KQL, the AI service
 * falls back to dynamic Gemini generation.
 *
 * Schema references:
 *   https://learn.microsoft.com/en-us/azure/sentinel/data-source-schema-reference
 *   https://learn.microsoft.com/en-us/defender-xdr/advanced-hunting-schema-tables
 */

export interface KQLPack {
  /** Short, fast threshold-based detection */
  basic?: string;
  /** Multi-condition detection with joins/correlation */
  advanced?: string;
  /** Cross-table correlation across multiple log sources */
  correlation?: string;
  /** Threat-hunting query — broader signal, returns suspicious patterns to triage */
  hunting?: string;
  /** UEBA / behavioral baseline detection */
  ueba?: string;
}

export const KQL_LIBRARY: Record<string, KQLPack> = {
  // ===================================================================
  // T1566 — Phishing
  // ===================================================================
  'T1566': {
    basic: `// T1566 — Suspicious external email with attachments
EmailEvents
| where TimeGenerated > ago(24h)
| where EmailDirection == "Inbound"
| where AttachmentCount > 0
| where SenderFromDomain !endswith "yourcorp.com"
| join kind=inner EmailAttachmentInfo on NetworkMessageId
| where FileType in ("exe","scr","bat","ps1","js","vbs","hta","lnk","iso","img")
| project TimeGenerated, SenderFromAddress, RecipientEmailAddress, Subject, FileName, FileType, SHA256
| order by TimeGenerated desc`,
    advanced: `// T1566 — Phishing with click + execution
EmailUrlInfo
| join kind=inner (
    UrlClickEvents
    | where TimeGenerated > ago(7d)
    | where ActionType == "ClickAllowed"
  ) on Url
| join kind=inner (
    DeviceProcessEvents
    | where ProcessCommandLine has_any ("powershell","cmd","wscript","mshta","rundll32")
    | where InitiatingProcessFileName in~ ("outlook.exe","msedge.exe","chrome.exe","firefox.exe")
  ) on $left.AccountUpn == $right.AccountName
| project TimeGenerated, AccountUpn, Url, ProcessCommandLine, DeviceName
| order by TimeGenerated desc`,
    hunting: `// Phishing hunt — homoglyph + lookalike domains
EmailEvents
| where TimeGenerated > ago(30d)
| where EmailDirection == "Inbound"
| extend SenderDomain = tolower(SenderFromDomain)
| where SenderDomain matches regex @"(yourc[o0]rp|y0urcorp|yourcorpp|yourcrop|yur-corp)"
   or (SenderDomain has "yourcorp" and SenderDomain != "yourcorp.com")
| summarize Hits=count(), Recipients=dcount(RecipientEmailAddress), Subjects=make_set(Subject, 10) by SenderDomain
| where Hits > 2
| order by Hits desc`,
  },

  // ===================================================================
  // T1059 — Command and Scripting Interpreter
  // ===================================================================
  'T1059': {
    basic: `// T1059 — Suspicious PowerShell with encoded commands
DeviceProcessEvents
| where TimeGenerated > ago(24h)
| where FileName =~ "powershell.exe" or FileName =~ "pwsh.exe"
| where ProcessCommandLine has_any ("-enc","-EncodedCommand","-e ","FromBase64String","IEX","Invoke-Expression","DownloadString","DownloadFile")
| project TimeGenerated, DeviceName, AccountName, ProcessCommandLine, InitiatingProcessFileName, InitiatingProcessCommandLine
| order by TimeGenerated desc`,
    correlation: `// T1059 — Correlated execution with C2 callout
let suspExec = DeviceProcessEvents
  | where TimeGenerated > ago(24h)
  | where FileName in~ ("powershell.exe","pwsh.exe","cmd.exe","wscript.exe","cscript.exe","mshta.exe")
  | where ProcessCommandLine has_any ("DownloadString","Invoke-WebRequest","-enc","FromBase64");
let netConn = DeviceNetworkEvents
  | where TimeGenerated > ago(24h)
  | where RemoteIPType == "Public"
  | where ActionType == "ConnectionSuccess";
suspExec
| join kind=inner netConn on DeviceId, $left.ProcessId == $right.InitiatingProcessId
| project TimeGenerated, DeviceName, AccountName, ProcessCommandLine, RemoteIP, RemoteUrl, RemotePort
| order by TimeGenerated desc`,
    hunting: `// Hunt — long-lived PowerShell with download + execute pattern
DeviceProcessEvents
| where TimeGenerated > ago(7d)
| where FileName =~ "powershell.exe"
| where ProcessCommandLine matches regex @"(?i)(DownloadString|Invoke-WebRequest|wget|curl).*(IEX|Invoke-Expression|-Command|& \\(\\[scriptblock\\])"
| extend CmdLength = strlen(ProcessCommandLine)
| where CmdLength > 200
| summarize Count=count(), Sample=any(ProcessCommandLine) by DeviceName, AccountName, bin(TimeGenerated, 1h)
| order by Count desc`,
  },

  // ===================================================================
  // T1059.001 — PowerShell
  // ===================================================================
  'T1059.001': {
    basic: `// T1059.001 — PowerShell script-block logging anomalies
SecurityEvent
| where TimeGenerated > ago(24h)
| where EventID == 4104  // Script block logging
| where ScriptBlockText has_any ("Invoke-Mimikatz","Invoke-Empire","Invoke-PSInject","DownloadString","FromBase64String","System.Reflection.Assembly]::Load")
| project TimeGenerated, Computer, Account, ScriptBlockText
| order by TimeGenerated desc`,
    ueba: `// T1059.001 — User behavioral baseline for PowerShell
let baseline = DeviceProcessEvents
  | where TimeGenerated between (ago(30d) .. ago(1d))
  | where FileName =~ "powershell.exe"
  | summarize BaselineDaily = count() / 30.0 by AccountName;
DeviceProcessEvents
| where TimeGenerated > ago(24h)
| where FileName =~ "powershell.exe"
| summarize TodayCount = count() by AccountName
| join kind=inner baseline on AccountName
| extend AnomalyScore = TodayCount / max_of(BaselineDaily, 1.0)
| where AnomalyScore > 5.0 and TodayCount > 10
| order by AnomalyScore desc`,
  },

  // ===================================================================
  // T1078 — Valid Accounts
  // ===================================================================
  'T1078': {
    basic: `// T1078 — Sign-in from new country for VIP / privileged accounts
SigninLogs
| where TimeGenerated > ago(24h)
| where ResultType == 0
| extend Country = tostring(LocationDetails.countryOrRegion)
| join kind=leftanti (
    SigninLogs
    | where TimeGenerated between (ago(90d) .. ago(24h))
    | extend Country = tostring(LocationDetails.countryOrRegion)
    | distinct UserPrincipalName, Country
  ) on UserPrincipalName, Country
| project TimeGenerated, UserPrincipalName, Country, IPAddress, AppDisplayName, UserAgent
| order by TimeGenerated desc`,
    correlation: `// T1078 — Impossible travel detection
SigninLogs
| where TimeGenerated > ago(24h)
| where ResultType == 0
| extend Lat = todouble(LocationDetails.geoCoordinates.latitude),
         Lon = todouble(LocationDetails.geoCoordinates.longitude)
| where isnotempty(Lat) and isnotempty(Lon)
| sort by UserPrincipalName asc, TimeGenerated asc
| extend PrevTime = prev(TimeGenerated, 1),
         PrevLat = prev(Lat, 1), PrevLon = prev(Lon, 1),
         PrevUser = prev(UserPrincipalName, 1)
| where UserPrincipalName == PrevUser
| extend HoursDelta = datetime_diff('minute', TimeGenerated, PrevTime) / 60.0
| extend DistKm = geo_distance_2points(PrevLon, PrevLat, Lon, Lat) / 1000.0
| where HoursDelta > 0 and HoursDelta < 12
| extend SpeedKmH = DistKm / HoursDelta
| where SpeedKmH > 800  // faster than commercial flight
| project TimeGenerated, UserPrincipalName, PrevTime, DistKm, HoursDelta, SpeedKmH, IPAddress
| order by SpeedKmH desc`,
  },

  // ===================================================================
  // T1003 — OS Credential Dumping
  // ===================================================================
  'T1003': {
    basic: `// T1003 — LSASS memory access by suspicious process
DeviceEvents
| where TimeGenerated > ago(24h)
| where ActionType == "OpenProcessApiCall"
| where InitiatingProcessFileName !in~ ("MsMpEng.exe","WmiPrvSE.exe","csrss.exe","lsass.exe","wininit.exe","services.exe")
| extend TargetProc = tostring(parse_json(AdditionalFields).TargetImageFileName)
| where TargetProc has "lsass.exe"
| project TimeGenerated, DeviceName, InitiatingProcessFileName, InitiatingProcessCommandLine, AccountName, AdditionalFields
| order by TimeGenerated desc`,
  },

  // ===================================================================
  // T1003.001 — LSASS Memory
  // ===================================================================
  'T1003.001': {
    basic: `// T1003.001 — Mimikatz / dumpert / procdump signatures on LSASS
DeviceProcessEvents
| where TimeGenerated > ago(24h)
| where ProcessCommandLine has_any ("sekurlsa","lsadump","procdump -ma lsass","comsvcs.dll, MiniDump","rundll32.exe comsvcs.dll")
   or FileName in~ ("mimikatz.exe","procdump.exe","procdump64.exe","dumpert.exe")
| project TimeGenerated, DeviceName, AccountName, FileName, ProcessCommandLine, InitiatingProcessFileName
| order by TimeGenerated desc`,
  },

  // ===================================================================
  // T1003.006 — DCSync
  // ===================================================================
  'T1003.006': {
    basic: `// T1003.006 — DCSync detection (4662 + replication GUIDs)
SecurityEvent
| where TimeGenerated > ago(24h)
| where EventID == 4662
| where Properties has_any (
    "{1131f6aa-9c07-11d1-f79f-00c04fc2dcd2}", // DS-Replication-Get-Changes
    "{1131f6ad-9c07-11d1-f79f-00c04fc2dcd2}", // DS-Replication-Get-Changes-All
    "{89e95b76-444d-4c62-991a-0facbeda640c}"  // DS-Replication-Get-Changes-In-Filtered-Set
  )
| where AccountName !endswith "$"  // exclude DC computer accounts
| where SubjectUserName !in~ ("MSOL_*","AAD_*")
| project TimeGenerated, Computer, SubjectUserName, ObjectName, AccessMask, IpAddress
| order by TimeGenerated desc`,
  },

  // ===================================================================
  // T1110 — Brute Force
  // ===================================================================
  'T1110': {
    basic: `// T1110 — Authentication brute force from a single source
SigninLogs
| where TimeGenerated > ago(1h)
| where ResultType in ("50126","50053","50058","50055")  // bad pwd / locked / expired
| summarize FailedAttempts=count(), DistinctUsers=dcount(UserPrincipalName), Users=make_set(UserPrincipalName, 25)
    by IPAddress, bin(TimeGenerated, 5m)
| where FailedAttempts > 25 or DistinctUsers > 10
| order by FailedAttempts desc`,
    advanced: `// T1110.003 — Password spray (low&slow against many users)
SigninLogs
| where TimeGenerated > ago(24h)
| where ResultType == "50126"
| summarize FailedUsers=dcount(UserPrincipalName), Attempts=count(), Sample=make_set(UserPrincipalName, 30)
    by IPAddress, bin(TimeGenerated, 30m)
| where FailedUsers >= 10 and Attempts < FailedUsers * 3  // < 3 attempts per user => spray
| order by FailedUsers desc`,
  },

  // ===================================================================
  // T1486 — Data Encrypted for Impact (Ransomware)
  // ===================================================================
  'T1486': {
    basic: `// T1486 — Ransomware-style mass file rename
DeviceFileEvents
| where TimeGenerated > ago(1h)
| where ActionType in ("FileRenamed","FileModified","FileCreated")
| extend NewExtension = tolower(extract(@"\\.([^\\.]+)$", 1, FileName))
| where NewExtension in~ ("locked","crypt","encrypted","enc","lockbit","conti","blackcat","play","akira","clop")
| summarize FilesAffected=count(), FoldersTouched=dcount(FolderPath), Sample=make_set(FileName, 5)
    by DeviceName, InitiatingProcessFileName, InitiatingProcessAccountName, bin(TimeGenerated, 5m)
| where FilesAffected > 50
| order by FilesAffected desc`,
    correlation: `// T1486 — Ransomware multi-stage chain
let shadowDelete = DeviceProcessEvents
  | where TimeGenerated > ago(2h)
  | where ProcessCommandLine has_any ("vssadmin delete","wmic shadowcopy delete","wbadmin delete catalog","bcdedit /set { default } recoveryenabled No","bcdedit /set {default} bootstatuspolicy ignoreallfailures")
  | project TimeGenerated, DeviceName, AccountName, vssCmd=ProcessCommandLine;
let svcStop = DeviceProcessEvents
  | where TimeGenerated > ago(2h)
  | where ProcessCommandLine has_any ("net stop","sc stop","taskkill /im")
  | where ProcessCommandLine has_any ("sql","exchange","backup","veeam","sophos","symantec","msmpeng");
let mass = DeviceFileEvents
  | where TimeGenerated > ago(2h)
  | summarize Count=count() by DeviceName, InitiatingProcessFileName, bin(TimeGenerated, 10m)
  | where Count > 200;
shadowDelete
| join kind=inner svcStop on DeviceName
| join kind=inner mass on DeviceName
| project DeviceName, AccountName, vssCmd, MassFileOps=Count
| distinct DeviceName, AccountName, vssCmd, MassFileOps`,
  },

  // ===================================================================
  // T1021 — Remote Services
  // ===================================================================
  'T1021': {
    basic: `// T1021 — Anomalous lateral RDP / SMB / WinRM
DeviceLogonEvents
| where TimeGenerated > ago(24h)
| where LogonType in (3, 10)  // Network or RemoteInteractive
| where ActionType == "LogonSuccess"
| where AccountName !endswith "$"
| summarize TargetDevices=dcount(DeviceName), Targets=make_set(DeviceName, 20), Logons=count()
    by AccountName, RemoteIP, bin(TimeGenerated, 1h)
| where TargetDevices >= 3
| order by TargetDevices desc`,
  },

  // ===================================================================
  // T1190 — Exploit Public-Facing Application
  // ===================================================================
  'T1190': {
    basic: `// T1190 — Web shell drop / suspicious child of w3wp
DeviceProcessEvents
| where TimeGenerated > ago(24h)
| where InitiatingProcessFileName in~ ("w3wp.exe","httpd.exe","tomcat.exe","java.exe","node.exe","php-cgi.exe")
| where FileName in~ ("cmd.exe","powershell.exe","pwsh.exe","sh","bash","whoami.exe","net.exe","ipconfig.exe","systeminfo.exe","wget","curl.exe")
| project TimeGenerated, DeviceName, InitiatingProcessFileName, FileName, ProcessCommandLine, AccountName
| order by TimeGenerated desc`,
  },

  // ===================================================================
  // T1547 — Boot or Logon Autostart Execution
  // ===================================================================
  'T1547': {
    basic: `// T1547 — Run / RunOnce key persistence
DeviceRegistryEvents
| where TimeGenerated > ago(24h)
| where ActionType in ("RegistryValueSet","RegistryKeyCreated")
| where RegistryKey has_any (
    @"\\Run", @"\\RunOnce", @"\\RunServices",
    @"\\Winlogon\\Userinit", @"\\Winlogon\\Shell",
    @"\\Image File Execution Options"
  )
| where InitiatingProcessFileName !in~ ("msiexec.exe","trustedinstaller.exe","wuauclt.exe","explorer.exe")
| project TimeGenerated, DeviceName, AccountName, RegistryKey, RegistryValueName, RegistryValueData, InitiatingProcessFileName, InitiatingProcessCommandLine
| order by TimeGenerated desc`,
  },

  // ===================================================================
  // T1027 — Obfuscated Files or Information
  // ===================================================================
  'T1027': {
    hunting: `// T1027 — High-entropy / heavily obfuscated command lines
DeviceProcessEvents
| where TimeGenerated > ago(7d)
| where FileName in~ ("powershell.exe","cmd.exe","wscript.exe","cscript.exe")
| extend CmdLen = strlen(ProcessCommandLine)
| extend Base64Likely = ProcessCommandLine matches regex @"[A-Za-z0-9+/]{50,}={0,2}"
| where CmdLen > 500 or Base64Likely
| extend Sample = substring(ProcessCommandLine, 0, 200)
| summarize Hits=count(), Sample=any(Sample) by DeviceName, AccountName, FileName, bin(TimeGenerated, 1d)
| order by Hits desc`,
  },

  // ===================================================================
  // T1071 — Application Layer Protocol (C2)
  // ===================================================================
  'T1071': {
    basic: `// T1071 — Beaconing detection (low jitter)
DeviceNetworkEvents
| where TimeGenerated > ago(24h)
| where RemoteIPType == "Public"
| where ActionType == "ConnectionSuccess"
| summarize Conns=count(), TimeArr=make_list(TimeGenerated) by DeviceName, RemoteIP, RemotePort, InitiatingProcessFileName
| where Conns >= 30
| extend Deltas = array_iff(array_length(TimeArr) > 1, range(1, array_length(TimeArr)-1), dynamic([]))
| mv-expand Idx = Deltas to typeof(int)
| extend Delta = datetime_diff('second', todatetime(TimeArr[Idx]), todatetime(TimeArr[Idx-1]))
| summarize Mean=avg(Delta), Stdev=stdev(Delta), Conns=any(Conns) by DeviceName, RemoteIP, RemotePort, InitiatingProcessFileName
| extend Jitter = Stdev / max_of(Mean, 1.0)
| where Jitter < 0.2 and Mean > 30  // < 20% jitter, intervals > 30s
| order by Conns desc`,
  },

  // ===================================================================
  // T1041 — Exfiltration Over C2 Channel
  // ===================================================================
  'T1041': {
    basic: `// T1041 — Large outbound transfer to non-corporate destination
DeviceNetworkEvents
| where TimeGenerated > ago(24h)
| where RemoteIPType == "Public"
| where ActionType == "ConnectionSuccess"
| where isnotempty(RemoteIP)
| summarize TotalBytes=sum(InitiatingProcessTotalBytesSent) by DeviceName, RemoteIP, RemoteUrl, InitiatingProcessFileName, AccountName
| where TotalBytes > 100 * 1024 * 1024  // > 100 MB
| order by TotalBytes desc`,
  },

  // ===================================================================
  // T1053 — Scheduled Task / Job
  // ===================================================================
  'T1053': {
    basic: `// T1053 — Scheduled task created via schtasks
DeviceProcessEvents
| where TimeGenerated > ago(24h)
| where FileName =~ "schtasks.exe"
| where ProcessCommandLine has_any ("/create","/Create","-Create")
| where ProcessCommandLine has_any ("powershell","cmd","wscript","mshta","rundll32","\\Temp\\","\\AppData\\","\\Public\\")
| project TimeGenerated, DeviceName, AccountName, ProcessCommandLine, InitiatingProcessFileName
| order by TimeGenerated desc`,
  },

  // ===================================================================
  // T1068 — Exploitation for Privilege Escalation
  // ===================================================================
  'T1068': {
    basic: `// T1068 — Process integrity-level elevation
DeviceProcessEvents
| where TimeGenerated > ago(24h)
| where ProcessIntegrityLevel in ("System","High")
| where InitiatingProcessIntegrityLevel in ("Low","Medium")
| where InitiatingProcessFileName !in~ ("explorer.exe","consent.exe","userinit.exe","services.exe")
| project TimeGenerated, DeviceName, AccountName, FileName, ProcessCommandLine, InitiatingProcessFileName, InitiatingProcessIntegrityLevel, ProcessIntegrityLevel
| order by TimeGenerated desc`,
  },

  // ===================================================================
  // T1087 — Account Discovery
  // ===================================================================
  'T1087': {
    basic: `// T1087 — Reconnaissance: account enumeration
DeviceProcessEvents
| where TimeGenerated > ago(24h)
| where ProcessCommandLine has_any (
    "net user","net group","net localgroup",
    "dsquery user","dsget user",
    "Get-ADUser","Get-ADGroup","Get-LocalUser","whoami /all","quser",
    "wmic useraccount","wmic group"
  )
| summarize Hits=count(), Sample=make_set(ProcessCommandLine, 5) by DeviceName, AccountName, bin(TimeGenerated, 30m)
| where Hits >= 3
| order by Hits desc`,
  },

  // ===================================================================
  // T1105 — Ingress Tool Transfer
  // ===================================================================
  'T1105': {
    basic: `// T1105 — File downloaded via LOLBin
DeviceProcessEvents
| where TimeGenerated > ago(24h)
| where (FileName =~ "certutil.exe" and ProcessCommandLine has_any ("-urlcache","-decode","-decodehex","-split","-f"))
   or (FileName =~ "bitsadmin.exe" and ProcessCommandLine has "/transfer")
   or (FileName =~ "powershell.exe" and ProcessCommandLine has_any ("Invoke-WebRequest","DownloadFile","DownloadString","Start-BitsTransfer"))
   or (FileName =~ "curl.exe" and ProcessCommandLine has "-o ")
| project TimeGenerated, DeviceName, AccountName, FileName, ProcessCommandLine, InitiatingProcessFileName
| order by TimeGenerated desc`,
  },

  // ===================================================================
  // T1070 — Indicator Removal
  // ===================================================================
  'T1070': {
    basic: `// T1070 — Event log clearing or shadow copy deletion
DeviceProcessEvents
| where TimeGenerated > ago(24h)
| where ProcessCommandLine has_any (
    "wevtutil cl","wevtutil clear-log","Clear-EventLog","Remove-EventLog",
    "vssadmin delete shadows","wmic shadowcopy delete",
    "fsutil usn deletejournal"
  )
| project TimeGenerated, DeviceName, AccountName, ProcessCommandLine, InitiatingProcessFileName
| order by TimeGenerated desc`,
  },

  // ===================================================================
  // T1005 — Data from Local System
  // ===================================================================
  'T1005': {
    basic: `// T1005 — Mass file read by non-standard process (collection)
DeviceFileEvents
| where TimeGenerated > ago(2h)
| where ActionType == "FileCreated" or ActionType == "FileModified"
| where FolderPath has_any (@"\\Documents\\", @"\\Desktop\\", @"\\Downloads\\")
| where FileName endswith ".zip" or FileName endswith ".rar" or FileName endswith ".7z"
| where InitiatingProcessFileName !in~ ("explorer.exe","7zfm.exe","winrar.exe","outlook.exe")
| project TimeGenerated, DeviceName, AccountName, FileName, FolderPath, InitiatingProcessFileName, InitiatingProcessCommandLine
| order by TimeGenerated desc`,
  },

  // ===================================================================
  // T1592 — Gather Victim Host Information (Recon)
  // ===================================================================
  'T1592': {
    hunting: `// T1592 — External recon hitting your perimeter
W3CIISLog
| where TimeGenerated > ago(7d)
| where csUserAgent has_any ("masscan","nmap","sqlmap","nikto","wpscan","gobuster","feroxbuster","ffuf","dirb","whatweb")
   or scStatus in (404, 403)
| summarize Hits=count(), Paths=dcount(csUriStem), UserAgents=make_set(csUserAgent, 5)
    by cIp, bin(TimeGenerated, 1h)
| where Hits > 100 or Paths > 50
| order by Hits desc`,
  },
};

/** Get the curated KQL pack for a technique ID, or null if none exists. */
export function getKQLPack(techniqueId: string): KQLPack | null {
  // Try exact match first, then parent technique (e.g. T1003.001 → T1003).
  if (KQL_LIBRARY[techniqueId]) return KQL_LIBRARY[techniqueId];
  const dot = techniqueId.indexOf('.');
  if (dot > 0) {
    const parent = techniqueId.slice(0, dot);
    return KQL_LIBRARY[parent] ?? null;
  }
  return null;
}

/** Set of all technique IDs that have curated KQL coverage. */
export const COVERED_TECHNIQUE_IDS = new Set(Object.keys(KQL_LIBRARY));
