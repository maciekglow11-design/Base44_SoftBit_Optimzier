// Launcher: runs Electron with a clean environment.
// Electron-based hosts (VS Code, Windsurf, Devin) set ELECTRON_RUN_AS_NODE=1,
// which makes the binary behave as plain Node — we strip it here.
const { spawn } = require("child_process");
const electronPath = require("electron");

const env = { ...process.env };
delete env.ELECTRON_RUN_AS_NODE;

const child = spawn(electronPath, ["."].concat(process.argv.slice(2)), {
  stdio: "inherit",
  env,
  cwd: require("path").join(__dirname, ".."),
});

child.on("close", (code) => process.exit(code ?? 0));
child.on("error", (err) => {
  console.error("Failed to launch Electron:", err.message);
  process.exit(1);
});
