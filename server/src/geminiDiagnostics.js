export function sanitizeGeminiErrorMessage(error, apiKey = '') {
  let message = String(error?.message || 'No provider error message was supplied.');
  if (apiKey) message = message.split(apiKey).join('[REDACTED_API_KEY]');

  return message
    .replace(/\bAIza[0-9A-Za-z_-]{20,}\b/g, '[REDACTED_API_KEY]')
    .replace(/([?&](?:key|api_key)=)[^&\s"'`]+/gi, '$1[REDACTED]')
    .replace(/\bBearer\s+[^\s,;]+/gi, 'Bearer [REDACTED]')
    .replace(/\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/gi, '[REDACTED_EMAIL]')
    .replace(/\b(student(?:_?id)?|user(?:_?id)?|prompt|question|contents?)\s*[:=]\s*(?:"[^"]*"|'[^']*'|[^\s,;]+)/gi, '$1=[REDACTED]')
    .slice(0, 500);
}
