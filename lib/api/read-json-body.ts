const DEFAULT_MAX_BYTES = 200 * 1024;

export class PayloadTooLargeError extends Error {}

export type JsonBody = Record<string, unknown> | null;

/**
 * Reads and parses a JSON request body, rejecting payloads above maxBytes.
 * Returns null when the body is not a valid JSON object.
 */
export async function readJsonBody(
  request: Request,
  maxBytes = DEFAULT_MAX_BYTES,
): Promise<JsonBody> {
  const declaredLength = Number(request.headers.get("content-length"));

  if (Number.isFinite(declaredLength) && declaredLength > maxBytes) {
    throw new PayloadTooLargeError();
  }

  const text = await request.text();

  if (new TextEncoder().encode(text).byteLength > maxBytes) {
    throw new PayloadTooLargeError();
  }

  try {
    const parsed: unknown = JSON.parse(text);
    return typeof parsed === "object" && parsed !== null && !Array.isArray(parsed)
      ? (parsed as Record<string, unknown>)
      : null;
  } catch {
    return null;
  }
}

export function payloadTooLargeResponse() {
  return Response.json(
    { message: "Los datos enviados superan el tamano permitido." },
    { status: 413 },
  );
}
