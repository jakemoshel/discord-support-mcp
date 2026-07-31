// Local test harness — no real Discord token needed.
// Stubs discord.js login + guild fetch so the MCP server boots, then
// connects a real MCP client over stdio and lists the tools.
// Also unit-tests the PII redaction logic.
import { spawn } from 'node:child_process';
import assert from 'node:assert';
import { redactPII } from '../dist/redact.js';

// ---------- 1. Redaction unit tests ----------
const cases = [
  ['Email me at jane.doe@example.com please', 'Email me at [EMAIL] please'],
  ['Call +1 (415) 555-0132 or 07123456789', 'Call [PHONE]'],
  ['ping <@123456789012345678> and <@!987654321098765432>', 'ping [USER] and [USER]'],
  ['order id 123456789012345678 shipped', 'order id [ID] shipped'],
  ['no pii here, just a refund question', 'no pii here, just a refund question'],
];
for (const [input, expectedPattern] of cases) {
  const out = redactPII(input);
  if (expectedPattern === 'Call [PHONE]') {
    assert(!out.match(/\d{7,}/), `phone leaked: ${out}`);
    assert(out.includes('[PHONE]'), `missing [PHONE]: ${out}`);
  } else {
    assert.strictEqual(out, expectedPattern, `FAIL: ${input} -> ${out}`);
  }
  console.log('  redact OK:', JSON.stringify(input), '->', JSON.stringify(out));
}
console.log('✔ redaction tests passed\n');

// ---------- 2. Boot server with stubbed Discord, list tools ----------
const stub = `
import { Client } from 'discord.js';
Client.prototype.login = async function () {
  this.user = { tag: 'TestBot#0001' };
  return 'fake-token';
};
const origFetch = Object.getOwnPropertyDescriptor(
  (await import('discord.js')).GuildManager.prototype, 'fetch');
`;
// Simpler: patch via a preload file
import { writeFileSync } from 'node:fs';
writeFileSync(new URL('./stub-discord.mjs', import.meta.url), `
import { Client, GuildManager } from 'discord.js';
Client.prototype.login = async function () {
  this.user = { tag: 'TestBot#0001' };
  this.guilds = { fetch: async () => ({ id: process.env.GUILD_ID }) };
  return 'fake-token';
};
`);

const child = spawn(
  process.execPath,
  ['--import', './test/stub-discord.mjs', 'dist/index.js'],
  {
    env: {
      ...process.env,
      DISCORD_TOKEN: 'fake-token',
      GUILD_ID: '123456789012345678',
      TICKET_CATEGORY_ID: '987654321098765432',
      PII_REDACT: 'true',
    },
    stdio: ['pipe', 'pipe', 'inherit'],
  },
);

const { Client: McpClient } = await import('@modelcontextprotocol/sdk/client/index.js');
const { StdioClientTransport } = await import('@modelcontextprotocol/sdk/client/stdio.js');

const transport = new StdioClientTransport({
  command: process.execPath,
  args: ['--import', './test/stub-discord.mjs', 'dist/index.js'],
  env: {
    DISCORD_TOKEN: 'fake-token',
    GUILD_ID: '123456789012345678',
    TICKET_CATEGORY_ID: '987654321098765432',
    PII_REDACT: 'true',
  },
});
const mcp = new McpClient({ name: 'test-client', version: '0.0.1' });
await mcp.connect(transport);
const { tools } = await mcp.listTools();
console.log('✔ MCP server connected. Tools exposed:');
for (const t of tools) console.log(`  - ${t.name}: ${t.description?.slice(0, 60)}...`);
const expected = ['list_open_tickets', 'read_ticket', 'reply_to_ticket', 'rename_ticket', 'close_ticket', 'list_members'];
assert.deepStrictEqual(tools.map((t) => t.name).sort(), expected.sort());
console.log('\n✔ all 6 expected tools present');
await mcp.close();
child.kill();
process.exit(0);
