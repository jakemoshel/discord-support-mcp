const EMAIL = /[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g;
const PHONE = /(?:\+?\d[\d\s().-]{7,}\d)/g;
const DISCORD_MENTION = /<@!?\d+>/g;
const DISCORD_ID = /\b\d{17,20}\b/g;

export function redactPII(text: string): string {
  return text
    .replace(EMAIL, '[EMAIL]')
    .replace(PHONE, '[PHONE]')
    .replace(DISCORD_MENTION, '[USER]')
    .replace(DISCORD_ID, '[ID]');
}
