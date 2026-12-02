// Deterministic sample data shared by the screenshot generator and visual review.
import { DEFAULT_SETTINGS, mergeSettings } from '../../src/main/settings.js';
import type { CleanerApi, AppState } from '../../src/shared/types.js';
import type { DiskAnalysisReport, DiskEntry } from '../../src/shared/disk-tools.js';
import type { SystemSnapshot } from '../../src/shared/system-monitor.js';
import { version } from '../../package.json';

const now = new Date('2026-12-02T10:24:00Z');
const GB = 1024 ** 3;
const home = '/Users/demo';
const state: AppState = {
  version,
  settings: { ...DEFAULT_SETTINGS, backupEnabled: true, showActivityMonitorInMenuBar: true, menuBarValue: 'cpu',
    autoClean: { ...DEFAULT_SETTINGS.autoClean, enabled: false } },
  history: [], totalFreed: 0, nextAutoRunAt: null, status: { phase: 'idle' },
  disk: { total: 460 * GB, free: 166 * GB }, fullDiskAccess: true, categories: [], activity: null,
};

const history = Array.from({ length: 240 }, (_, i) => ({
  at: new Date(now.getTime() - (239 - i) * 500).toISOString(),
  cpuPercent: 30 + 12 * Math.sin(i / 24) + 2 * Math.sin(i / 2),
  gpuPercent: 20 + 8 * Math.sin(i / 31),
  memoryPercent: 61 + Math.sin(i / 45),
  networkDown: 50_000 + 450_000 * Math.abs(Math.sin(i / 24)) ** 24,
  networkUp: 8_000,
}));
const last = history[history.length - 1];
const snapshot: SystemSnapshot = {
  sampledAt: now.toISOString(), processesSampledAt: now.toISOString(),
  cpu: { usagePercent: last.cpuPercent, logicalCores: 10, loadAverage: [2.4, 2.1, 1.8] },
  gpuPercent: last.gpuPercent,
  memory: { totalBytes: 16 * GB, usedBytes: 16 * GB * last.memoryPercent / 100,
    freeBytes: 4 * GB, wiredBytes: GB, compressedBytes: 1.2 * GB, cachedBytes: 2.1 * GB,
    swapUsedBytes: 850 * 1024 ** 2, usagePercent: last.memoryPercent },
  disk: { totalBytes: 460 * GB, freeBytes: 166 * GB, usedBytes: 294 * GB },
  network: { receivedBytesPerSecond: last.networkDown, sentBytesPerSecond: last.networkUp, interfaces: ['en0'] },
  battery: { percent: 86, charging: false, powerSource: 'Bateria' },
  processes: [
    { name: 'Safari', pid: 2310, cpuPercent: 24.6, memoryBytes: 1.4 * GB },
    { name: 'Visual Studio Code', pid: 2421, cpuPercent: 12.8, memoryBytes: 0.9 * GB },
    { name: 'WindowServer', pid: 351, cpuPercent: 8.4, memoryBytes: 416 * 1024 ** 2 },
    { name: 'Fotos', pid: 2620, cpuPercent: 3.9, memoryBytes: 372 * 1024 ** 2 },
    { name: 'Finder', pid: 472, cpuPercent: 2.2, memoryBytes: 214 * 1024 ** 2 },
  ].map((process) => ({ ...process, identity: process.pid.toString(16).padStart(64, '0'), user: 'demo' })),
  history, errors: [],
};

function entry(path: string, name: string, bytes: number, kind: DiskEntry['kind'] = 'directory'): DiskEntry {
  return { path: path + '/' + name, name, bytes, kind, files: kind === 'directory' ? 128 : 1,
    status: 'complete', device: 1, inode: bytes, modifiedAt: now.getTime(), owner: 501 };
}
function report(path: string): DiskAnalysisReport {
  const entries = [
    entry(path, 'Projetos', 18.4 * GB), entry(path, 'Vídeos', 9.6 * GB),
    entry(path, 'Documentos', 6.2 * GB), entry(path, 'backup.zip', 3.4 * GB, 'file'),
    entry(path, 'Fotos', 1.9 * GB),
  ];
  return { id: 'demo-report', path, scannedAt: now.toISOString(), files: 1450, elapsedMs: 1400,
    status: 'complete', bytes: entries.reduce((sum, item) => sum + item.bytes, 0), entries,
    largestFiles: [entry(path + '/Vídeos', 'gravação.mov', 4.5 * GB, 'file')], warnings: [] };
}

const idle = () => undefined;
const unsubscribe = () => idle;
const unavailable = async (): Promise<never> => { throw new Error('Ação indisponível nesta demonstração.'); };
const api: CleanerApi = {
  getState: async () => state,
  updateSettings: async (patch) => { state.settings = mergeSettings(state.settings, patch); return state; },
  getSystemSnapshot: async () => snapshot,
  setSystemMonitorVisible: async () => undefined,
  onSystemSnapshot: unsubscribe,
  onStateChanged: unsubscribe,
  onNavigateToActivity: unsubscribe,
  openSystemMonitor: async () => undefined,
  getDiskLocations: async () => [
    { name: 'Pasta pessoal', path: home }, { name: 'Downloads', path: home + '/Downloads' },
    { name: 'Documentos', path: home + '/Documents' },
  ],
  chooseDiskFolder: async () => home + '/Downloads',
  analyzeDisk: async (path) => report(path),
  cancelDiskAnalysis: async () => undefined,
  onDiskAnalysisProgress: unsubscribe,
  getBackupOverview: async () => ({
    token: 'demo-backups', rootPath: home + '/.mac-cleaner-cli/backup',
    sessions: [
      { path: home + '/.mac-cleaner-cli/backup/2026-12-01', date: '2026-12-01T10:24:00Z', size: 1.7 * GB, files: 326, partial: false },
      { path: home + '/.mac-cleaner-cli/backup/2026-11-12', date: '2026-11-12T10:24:00Z', size: 705 * 1024 ** 2, files: 82, partial: false },
    ], warnings: [],
  }),
  previewBackup: async (path) => ({
    path, size: 1.7 * GB, files: 326, conflicts: 1, partial: false, warnings: [],
    items: [{ originalPath: home + '/Documents/relatório.pdf', size: 140 * 1024 ** 2, conflict: true }],
  }),
  listTimeMachineSnapshots: async () => ({ dates: ['2026-12-01-102400'] }),
  getOptimizationTasks: async () => [],
  scanInstalledApps: async () => ({ apps: [], warnings: [] }),
  openFullDiskAccessSettings: async () => undefined,
  revealPath: async () => undefined,
  quit: async () => undefined,
  reviewProcessTermination: unavailable,
  terminateSystemProcess: unavailable,
  cancelProcessTermination: async () => undefined,
  runQuickClean: unavailable, scanDeep: unavailable, cleanDeep: unavailable,
  clearHistory: unavailable, uninstallApplication: unavailable, optimizeSystem: unavailable,
  trashDiskItems: unavailable, clearTimeMachineSnapshots: unavailable,
  trashExpiredBackups: unavailable, restoreBackup: unavailable,
};
(window as Window & { cleaner: CleanerApi }).cleaner = api;
