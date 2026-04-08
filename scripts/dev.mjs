import { spawn } from "child_process";
import process from "process";

const isWindows = process.platform === "win32";
const npmCommand = isWindows ? "npm.cmd" : "npm";

function startProcess(label, command, args, options = {}) {
  const child = spawn(command, args, {
    cwd: process.cwd(),
    env: process.env,
    stdio: "inherit",
    shell: false,
    ...options,
  });

  child.on("error", (error) => {
    console.error(`[${label}] Failed to start: ${error.message}`);
  });

  return child;
}

const children = [
  isWindows
    ? startProcess("backend", "cmd.exe", ["/c", process.execPath, "backend/index.js"])
    : startProcess("backend", process.execPath, ["backend/index.js"]),
  isWindows
    ? startProcess("frontend", "cmd.exe", ["/c", npmCommand, "run", "dev:client"])
    : startProcess("frontend", npmCommand, ["run", "dev:client"]),
];

let shuttingDown = false;

function shutdown(code = 0) {
  if (shuttingDown) {
    return;
  }

  shuttingDown = true;

  for (const child of children) {
    if (!child.killed) {
      child.kill("SIGINT");
    }
  }

  setTimeout(() => process.exit(code), 150);
}

for (const child of children) {
  child.on("exit", (code, signal) => {
    if (shuttingDown) {
      return;
    }

    const detail = signal ? `signal ${signal}` : `code ${code ?? 0}`;
    console.error(`[dev] A child process exited with ${detail}. Stopping the other process.`);
    shutdown(code ?? 1);
  });
}

process.on("SIGINT", () => shutdown(0));
process.on("SIGTERM", () => shutdown(0));
