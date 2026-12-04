import dotenv from 'dotenv';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { GoogleGenAI } from '@google/genai';
import { sanitizeGeminiErrorMessage } from '../src/geminiDiagnostics.js';

const serverDirectory = path.dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: path.resolve(serverDirectory, '../.env') });

const apiKey = process.env.GEMINI_API_KEY?.trim();
if (!apiKey) {
  console.error('GEMINI_API_KEY is not set. This diagnostic requires the server environment key.');
  process.exitCode = 1;
} else {
  const model = process.env.GEMINI_MODEL?.trim() || 'gemini-3.1-flash-lite';
  const configuredTimeout = Number.parseInt(process.env.GEMINI_TIMEOUT_MS || '', 10);
  const timeoutMs = Number.isFinite(configuredTimeout) && configuredTimeout >= 1000
    ? Math.min(configuredTimeout, 30000)
    : 25000;
  const timeoutSignal = AbortSignal.timeout(timeoutMs);

  console.info('Testing Gemini connection', { model, timeoutMs, apiKeyConfigured: true });

  try {
    const ai = new GoogleGenAI({ apiKey });
    const response = await ai.models.generateContent({
      model,
      contents: 'Reply with Hello from AttendEase AI.',
      config: { maxOutputTokens: 64, abortSignal: timeoutSignal },
    });
    const answer = response.text?.trim();
    if (!answer) throw new Error('Gemini returned an empty response.');
    console.info('Gemini connection succeeded', { model, answer });
  } catch (error) {
    console.error('Gemini connection failed', {
      model,
      status: Number(error?.status || error?.code) || 'unknown',
      errorName: String(error?.name || 'Error').slice(0, 60),
      message: sanitizeGeminiErrorMessage(error, apiKey),
      timedOut: timeoutSignal.aborted,
      causeCode: String(error?.cause?.code || '').slice(0, 60),
    });
    process.exitCode = 1;
  }
}
