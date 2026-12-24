#!/usr/bin/env node

import { spawn } from "node:child_process";
import path from "node:path";
import { fileURLToPath } from "node:url";

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const serverPath = path.join(repoRoot, "stdio-server", "index.mjs");
const expectedTools = [
  "list_websites",
  "get_visibility",
  "list_topics",
  "list_prompts",
  "list_competitors",
  "list_improvements"
];

function rpc(id, method, params) {
  return `${JSON.stringify({ jsonrpc: "2.0", id, method, params })}\n`;
}

const child = spawn(process.execPath, [serverPath], {
  stdio: ["pipe", "pipe", "inherit"]
});

let buffer = "";
const pending = new Map();
let nextId = 1;

function request(method, params) {
  const id = nextId++;
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      pending.delete(id);
      reject(new Error(`Timed out waiting for ${method}`));
    }, 5000);
    pending.set(id, { resolve, reject, timer });
    child.stdin.write(rpc(id, method, params));
  });
}

child.stdout.setEncoding("utf8");
child.stdout.on("data", (chunk) => {
  buffer += chunk;
  let newline;
  while ((newline = buffer.indexOf("\n")) !== -1) {
    const line = buffer.slice(0, newline).trim();
    buffer = buffer.slice(newline + 1);
    if (line.length === 0) continue;
    const message = JSON.parse(line);
    const waiter = pending.get(message.id);
    if (!waiter) continue;
    clearTimeout(waiter.timer);
    pending.delete(message.id);
    if (message.error) waiter.reject(new Error(message.error.message));
    else waiter.resolve(message.result);
  }
});

try {
  const initialized = await request("initialize", {
    protocolVersion: "2025-03-26",
    capabilities: {},
    clientInfo: { name: "smoke-stdio", version: "0.0.0" }
  });
  if (initialized.serverInfo?.name !== "beamtrace") {
    throw new Error(`Unexpected serverInfo: ${JSON.stringify(initialized.serverInfo)}`);
  }

  child.stdin.write(
    `${JSON.stringify({ jsonrpc: "2.0", method: "notifications/initialized" })}\n`
  );

  const listed = await request("tools/list", {});
  const names = (listed.tools ?? []).map((tool) => tool.name);
  for (const name of expectedTools) {
    if (!names.includes(name)) {
      throw new Error(`Missing tool ${name}. Got: ${names.join(", ")}`);
    }
  }
  if (names.length !== expectedTools.length) {
    throw new Error(`Expected ${expectedTools.length} tools, got ${names.join(", ")}`);
  }

  console.log("stdio smoke passed.");
} finally {
  child.kill();
}
