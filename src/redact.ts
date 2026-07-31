const EMAIL = /[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g;
const PHONE = /(?:\+?\d[\d\s().-]{7,}\d)/g;
const DISCORD_MENTION = /<@!?\d+>/g;
const DISCORD_ID = /\b\d{17,20}\b/g;

export function redactPII(text: string): string {
  // Order matters: mentions and bare snowflake IDs are matched before the
  // broad PHONE pattern, which would otherwise consume their digits and
  // mangle the output (<@[PHONE]>, or an ID mislabeled as [PHONE]).
  return text
    .replace(DISCORD_MENTION, '[USER]')
    .replace(EMAIL, '[EMAIL]')
    .replace(DISCORD_ID, '[ID]')
    .replace(PHONE, '[PHONE]');
}
