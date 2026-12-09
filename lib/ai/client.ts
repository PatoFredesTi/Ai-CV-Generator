import OpenAI from "openai";

const REQUEST_TIMEOUT_MS = 60_000;
const MAX_RETRIES = 2;

let client: OpenAI | null = null;

export function getOpenAIClient() {
  client ??= new OpenAI({
    apiKey: process.env.OPENAI_API_KEY,
    timeout: REQUEST_TIMEOUT_MS,
    maxRetries: MAX_RETRIES,
  });

  return client;
}
