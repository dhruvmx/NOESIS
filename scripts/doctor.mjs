import { access, readdir } from "node:fs/promises";
import { createConnection } from "node:net";

const major = Number(process.versions.node.split(".")[0]);
const port = Number(process.env.NOESIS_PORT || 5185);
const checks = [];
async function exists(path) {
  try {
    await access(path);
    return true;
  } catch {
    return false;
  }
}
checks.push([
  major >= 24,
  `Node ${process.versions.node}`,
  "Install Node.js 24 or newer.",
]);
checks.push([
  await exists("dist/index.html"),
  "Web application build",
  "Run npm ci --ignore-scripts and npm run build.",
]);
checks.push([
  await exists("server-build/api.mjs"),
  "Service build",
  "Run npm ci --ignore-scripts and npm run build.",
]);
const assets = await readdir("dist/assets").catch(() => []);
checks.push([
  assets.some((name) => /^dm-sans-latin-wght-normal-[\w-]+\.woff2$/.test(name)),
  "Reader font",
  "Run npm run build.",
]);
const validPort = Number.isInteger(port) && port >= 1024 && port <= 65535;
checks.push([
  validPort,
  "Local port",
  "Set NOESIS_PORT to a number from 1024 to 65535.",
]);
if (validPort) {
  const listening = await new Promise((resolve) => {
    const socket = createConnection({ host: "127.0.0.1", port });
    socket.setTimeout(1000);
    socket.once("connect", () => {
      socket.destroy();
      resolve(true);
    });
    socket.once("error", () => resolve(false));
    socket.once("timeout", () => {
      socket.destroy();
      resolve(false);
    });
  });
  console.log(
    listening
      ? `Port ${port} already has a service. Check it before starting another.`
      : `Port ${port} is available.`,
  );
}
for (const [ok, label, advice] of checks)
  console.log(
    `${ok ? "OK" : "NEEDS ATTENTION"}  ${label}${ok ? "" : " — " + advice}`,
  );
if (checks.some(([ok]) => !ok)) process.exitCode = 1;
