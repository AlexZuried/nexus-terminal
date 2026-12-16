#!/usr/bin/env node
/**
 * Standalone Stdio Model Context Protocol (MCP) Bridge for Nexus Terminal
 * Runs as a standard stdio MCP server for Claude Desktop, Cursor, Goose, and CLI agents.
 * Usage: npx tsx mcp-server.ts
 */

import readline from 'readline';
import { mcpServerService } from './services/mcpService';

const rl = readline.createInterface({
  input: process.stdin,
  output: process.stdout,
  terminal: false,
});

// Stdio protocol: Each line is a JSON-RPC message
rl.on('line', async (line) => {
  const trimmed = line.trim();
  if (!trimmed) return;

  try {
    const request = JSON.parse(trimmed);
    const response = await mcpServerService.handleJsonRpc(request);
    if (response) {
      process.stdout.write(JSON.stringify(response) + '\n');
    }
  } catch (err: any) {
    const errorResponse = {
      jsonrpc: '2.0',
      id: null,
      error: { code: -32700, message: 'Parse error: ' + err.message },
    };
    process.stdout.write(JSON.stringify(errorResponse) + '\n');
  }
});

process.stderr.write('[Nexus MCP Server] Stdio bridge initialized and listening on stdin...\n');
