import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import { z } from 'zod';
import {
  assertCanSend,
  client,
  getGuild,
  getTicketChannel,
  listOpenTickets,
  startDiscord,
} from './discord.js';
import { redactPII } from './redact.js';
import { config } from './config.js';

function maybeRedact(text: string): string {
  return config.PII_REDACT ? redactPII(text) : text;
}

const server = new McpServer({
  name: 'discord-support-mcp',
  version: '0.1.0',
});

server.tool(
  'list_open_tickets',
  'List open support tickets (channels in the Ticket Tool category), oldest first.',
  {},
  async () => {
    const tickets = await listOpenTickets();
    return {
      content: [{ type: 'text', text: JSON.stringify(tickets, null, 2) }],
    };
  },
);

server.tool(
  'read_ticket',
  'Read the recent message history of a ticket channel.',
  {
    ticket_id: z.string().describe('Discord channel ID of the ticket'),
    limit: z.number().int().min(1).max(100).default(50),
  },
  async ({ ticket_id, limit }) => {
    const channel = await getTicketChannel(ticket_id);
    const messages = await channel.messages.fetch({ limit });
    const history = [...messages.values()]
      .reverse()
      .map((m) => ({
        author: m.author.tag,
        authorId: m.author.id,
        at: m.createdAt.toISOString(),
        content: maybeRedact(m.content),
      }));
    return {
      content: [{ type: 'text', text: JSON.stringify(history, null, 2) }],
    };
  },
);

server.tool(
  'reply_to_ticket',
  'Post a message into a ticket channel as the support bot.',
  {
    ticket_id: z.string(),
    message: z.string().min(1).max(2000),
  },
  async ({ ticket_id, message }) => {
    const channel = await getTicketChannel(ticket_id);
    await assertCanSend(channel);
    const sent = await channel.send(message);
    return {
      content: [
        { type: 'text', text: `Sent message ${sent.id} in #${channel.name}` },
      ],
    };
  },
);

server.tool(
  'rename_ticket',
  'Rename a ticket channel (e.g. to mark it escalated or resolved).',
  {
    ticket_id: z.string(),
    new_name: z.string().min(1).max(100),
  },
  async ({ ticket_id, new_name }) => {
    const channel = await getTicketChannel(ticket_id);
    await channel.setName(new_name);
    return { content: [{ type: 'text', text: `Renamed to ${new_name}` }] };
  },
);

server.tool(
  'close_ticket',
  'Close a ticket by archiving it: locks sending and renames with a closed- prefix. (Ticket Tool owns real deletion; this is the safe bot-level close.)',
  {
    ticket_id: z.string(),
    reason: z.string().max(500).optional(),
  },
  async ({ ticket_id, reason }) => {
    const channel = await getTicketChannel(ticket_id);
    if (reason) await channel.send(`Ticket closed: ${reason}`);
    await channel.permissionOverwrites.edit(channel.guild.roles.everyone, {
      SendMessages: false,
    });
    if (!channel.name.startsWith('closed-')) {
      await channel.setName(`closed-${channel.name}`.slice(0, 100));
    }
    return { content: [{ type: 'text', text: `Closed #${channel.name}` }] };
  },
);

server.tool(
  'list_members',
  'Look up guild members by username substring (minimally identifying; disable via client config if not needed).',
  { query: z.string().min(2).max(64) },
  async ({ query }) => {
    const members = await getGuild().members.fetch({ query, limit: 10 });
    const out = members.map((m) => ({
      id: config.PII_REDACT ? '[ID]' : m.id,
      tag: m.user.tag,
      nickname: m.nickname,
    }));
    return {
      content: [{ type: 'text', text: JSON.stringify(out, null, 2) }],
    };
  },
);

async function main() {
  await startDiscord();
  console.error(`Logged in as ${client.user?.tag}`);
  await server.connect(new StdioServerTransport());
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
