// SoftBit Optimizer — preload bridge (contextIsolation safe)
const { contextBridge, ipcRenderer } = require("electron");

const api = {
  isElectron: true,

  scanTweaks: specs => ipcRenderer.invoke('tweaks:scan', specs),
  onTweaksChanged: cb => { const listener=()=>cb();ipcRenderer.on('tweaks:changed',listener);return ()=>ipcRenderer.removeListener('tweaks:changed',listener); },
  gameProfiles: () => ipcRenderer.invoke('profiles:status'),
  saveGameProfiles: rows => ipcRenderer.invoke('profiles:save',rows),
  importPresentMon: () => ipcRenderer.invoke('presentmon:import'),
  capturePresentMon: payload => ipcRenderer.invoke('presentmon:capture',payload),
  listRecovery: () => ipcRenderer.invoke('recovery:list'),
  restoreFiles: () => ipcRenderer.invoke('recovery:files'),
  openStore: name => ipcRenderer.invoke('recovery:store',name),
  openDiagnostics: () => ipcRenderer.invoke('diagnostics:open'),
  updateStatus: () => ipcRenderer.invoke('updates:status'),
  checkUpdates: () => ipcRenderer.invoke('updates:check'),
  downloadUpdate: () => ipcRenderer.invoke('updates:download'),
  installUpdate: () => ipcRenderer.invoke('updates:install'),
  // system stats (real OS data)
  getStats: () => ipcRenderer.invoke("sys:stats"),

  // processes
  listProcesses: () => ipcRenderer.invoke("proc:list"),
  killProcess: (pid) => ipcRenderer.invoke("proc:kill", pid),

  // startup apps
  listStartup: () => ipcRenderer.invoke("startup:list"),
  disableStartup: (item) => ipcRenderer.invoke("startup:disable", item),
  enableStartup: (item) => ipcRenderer.invoke("startup:enable", item),

  // services
  listServices: () => ipcRenderer.invoke("service:list"),

  // run powershell: { script, admin } — streams "run:output" events
  runScript: (payload) => ipcRenderer.invoke("run:script", payload),
  onRunOutput: (cb) => {
    const listener = (_e, chunk) => cb(chunk);
    ipcRenderer.on("run:output", listener);
    return () => ipcRenderer.removeListener("run:output", listener);
  },

  // winget installs (frame generation tools)
  wingetInstall: (id) => ipcRenderer.invoke("winget:install", id),

  openExternal: (url) => ipcRenderer.invoke("shell:openExternal", url),
  appInfo: () => ipcRenderer.invoke("app:info"),

  // license lease (account sign-in, machine binding)
  license: {
    device: () => ipcRenderer.invoke("license:device"),
    read: () => ipcRenderer.invoke("license:read"),
    write: (payload) => ipcRenderer.invoke("license:write", payload),
    clear: () => ipcRenderer.invoke("license:clear"),
  },

  // frameless window controls
  winControl: (action) => ipcRenderer.invoke("win:control", action),
  winIsMaximized: () => ipcRenderer.invoke("win:isMaximized"),
  onMaximized: (cb) => {
    const listener = (_e, v) => cb(v);
    ipcRenderer.on("win:maximized", listener);
    return () => ipcRenderer.removeListener("win:maximized", listener);
  },
};

contextBridge.exposeInMainWorld("pcOptimizer", api);
