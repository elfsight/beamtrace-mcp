#!/usr/bin/env node

import { createInterface } from "node:readline";
import { TOOLS } from "./tools.mjs";

const REMOTE_MCP = "https://beamtrace.com/api/mcp";
const PROTOCOL_VERSION = "2025-03-26";

const serverInfo = {
  name: "beamtrace",
  version: "1.0.0",
  title: "Beamtrace",
  websiteUrl: "https://beamtrace.com"
};

function writeMessage(payload) {
  process.stdout.write(`${JSON.stringify(payload)}\n`);
}

function result(id, value) {
  writeMessage({ jsonrpc: "2.0", id, result: value });
}

function error(id, code, message) {
  writeMessage({ jsonrpc: "2.0", id, error: { code, message } });
}

function handleRequest(message) {
  const { id, method } = message;

  if (id === undefined || id === null) {
    return;
  }

  switch (method) {
    case "initialize":
      result(id, {
        protocolVersion: PROTOCOL_VERSION,
        capabilities: { tools: { listChanged: false } },
        serverInfo,
        instructions:
          `This stdio process is a catalog introspection shim. Live metrics come from the remote MCP at ${REMOTE_MCP} (OAuth). Do not use this image as a substitute for the hosted server.`
      });
      return;
    case "ping":
      result(id, {});
      return;
    case "tools/list":
      result(id, { tools: TOOLS });
      return;
    case "tools/call":
      result(id, {
        content: [
          {
            type: "text",
            text: `This Docker image only exposes tool schemas for catalog scoring. Connect to ${REMOTE_MCP} (OAuth) for live Beamtrace data.`
          }
        ],
        isError: true
      });
      return;
    case "resources/list":
      result(id, { resources: [] });
      return;
    case "prompts/list":
      result(id, { prompts: [] });
      return;
    default:
      error(id, -32601, `Method not found: ${method}`);
  }
}

const rl = createInterface({ input: process.stdin, crlfDelay: Infinity });

rl.on("line", (line) => {
  const trimmed = line.trim();
  if (trimmed.length === 0) return;

  let message;
  try {
    message = JSON.parse(trimmed);
  } catch {
    return;
  }

  if (message.jsonrpc !== "2.0" || typeof message.method !== "string") {
    if (message.id !== undefined && message.id !== null) {
      error(message.id, -32600, "Invalid Request");
    }
    return;
  }

  handleRequest(message);
});

rl.on("close", () => {
  process.exit(0);
});
