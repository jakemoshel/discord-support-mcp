import {
  ChannelType,
  Client,
  GatewayIntentBits,
  Guild,
  PermissionFlagsBits,
  TextChannel,
} from 'discord.js';
import { config } from './config.js';

export const client = new Client({
  intents: [
    GatewayIntentBits.Guilds,
    GatewayIntentBits.GuildMessages,
    GatewayIntentBits.MessageContent,
    GatewayIntentBits.GuildMembers,
  ],
});

let guild: Guild | null = null;

export async function startDiscord(): Promise<void> {
  await client.login(config.DISCORD_TOKEN);
  guild = await client.guilds.fetch(config.GUILD_ID);
}

export function getGuild(): Guild {
  if (!guild) throw new Error('Discord client not ready');
  return guild;
}

function isTicketChannel(channel: unknown): channel is TextChannel {
  return (
    channel instanceof TextChannel &&
    channel.parentId === config.TICKET_CATEGORY_ID
  );
}

export interface TicketSummary {
  id: string;
  name: string;
  createdAt: string;
}

export async function listOpenTickets(): Promise<TicketSummary[]> {
  const channels = await getGuild().channels.fetch();
  return channels
    .filter(isTicketChannel)
    .map((c) => ({
      id: c.id,
      name: c.name,
      createdAt: c.createdAt.toISOString(),
    }))
    .sort((a, b) => a.createdAt.localeCompare(b.createdAt));
}

export async function getTicketChannel(ticketId: string): Promise<TextChannel> {
  const channel = await getGuild().channels.fetch(ticketId);
  if (!channel || !isTicketChannel(channel)) {
    throw new Error(
      `Channel ${ticketId} is not a ticket in the configured category`,
    );
  }
  return channel;
}

export async function assertCanSend(channel: TextChannel): Promise<void> {
  const me = await getGuild().members.fetchMe();
  const perms = channel.permissionsFor(me);
  if (!perms?.has(PermissionFlagsBits.SendMessages)) {
    throw new Error(`Bot lacks SendMessages in #${channel.name}`);
  }
}
