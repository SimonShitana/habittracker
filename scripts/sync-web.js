const fs = require("node:fs");
const path = require("node:path");

const root = path.resolve(__dirname, "..");
const output = path.join(root, "www");
const files = [
  "index.html",
  "habits.html",
  "quit-checkin.html",
  "analytics.html",
  "focus.html",
  "journal.html",
  "manifest.webmanifest",
  "service-worker.js"
];
const directories = ["assets", "css", "js", "screenshots"];

fs.mkdirSync(output, { recursive: true });
for (const stale of ["black logo.png", "white logo.png", "icon.jpeg"]) {
  const oldPath = path.join(output, stale);
  if (fs.existsSync(oldPath)) fs.rmSync(oldPath, { force: true });
}
for (const name of [...files, ...directories]) {
  const from = path.join(root, name);
  const to = path.join(output, name);
  if (!fs.existsSync(from)) continue;
  fs.cpSync(from, to, { recursive: true, force: true });
}
console.log("Synced Kwatha web app into www for Capacitor.");
