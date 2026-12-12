export class HttpError extends Error {
  constructor(
    public readonly status: number,
    public readonly code: string,
    message: string
  ) {
    super(message);
  }
}

type OriginEnv = { ALLOWED_ORIGIN?: string; ALLOWED_ORIGINS?: string };
export function allowedOrigins(env: OriginEnv): string[] {
  return (env.ALLOWED_ORIGINS ?? env.ALLOWED_ORIGIN ?? "https://impostor.localhost")
    .split(",")
    .map((value) => value.trim())
    .filter(Boolean);
}
export function assertOrigin(request: Request, env: OriginEnv, required = false): void {
  const origin = request.headers.get("origin");
  if ((!origin && required) || (origin && !allowedOrigins(env).includes(origin)))
    throw new HttpError(403, "ORIGIN_FORBIDDEN", "This origin is not allowed.");
}
export function corsHeaders(request: Request, env: OriginEnv): Record<string, string> {
  const origin = request.headers.get("origin");
  return {
    ...(origin && allowedOrigins(env).includes(origin)
      ? { "access-control-allow-origin": origin }
      : {}),
    "access-control-allow-credentials": "true",
    "access-control-allow-methods": "GET,POST,OPTIONS",
    "access-control-allow-headers": "content-type",
    "access-control-max-age": "86400",
    vary: "origin"
  };
}
export function jsonResponse(
  request: Request,
  env: OriginEnv,
  body: unknown,
  init: ResponseInit = {}
): Response {
  const headers = new Headers(init.headers);
  headers.set("content-type", "application/json; charset=utf-8");
  headers.set("cache-control", "no-store");
  for (const [key, value] of Object.entries(corsHeaders(request, env))) headers.set(key, value);
  return new Response(JSON.stringify(body), { ...init, headers });
}
export function emptyResponse(request: Request, env: OriginEnv, init: ResponseInit = {}): Response {
  const headers = new Headers(init.headers);
  for (const [key, value] of Object.entries(corsHeaders(request, env))) headers.set(key, value);
  return new Response(null, { ...init, headers });
}
export async function readJson(request: Request): Promise<unknown> {
  if (!request.headers.get("content-type")?.toLowerCase().startsWith("application/json"))
    throw new HttpError(415, "JSON_REQUIRED", "Use an application/json request body.");
  const length = Number(request.headers.get("content-length") ?? "0");
  if (length > 8192)
    throw new HttpError(413, "BODY_TOO_LARGE", "Request body must be 8 KiB or less.");
  const reader = request.body?.getReader();
  if (!reader) throw new HttpError(400, "INVALID_JSON", "Request body must be valid JSON.");
  const parts: Uint8Array[] = [];
  let size = 0;
  try {
    for (;;) {
      const result = await reader.read();
      if (result.done) break;
      size += result.value.byteLength;
      if (size > 8192) {
        await reader.cancel();
        throw new HttpError(413, "BODY_TOO_LARGE", "Request body must be 8 KiB or less.");
      }
      parts.push(result.value);
    }
    const bytes = new Uint8Array(size);
    let offset = 0;
    for (const part of parts) {
      bytes.set(part, offset);
      offset += part.byteLength;
    }
    return JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(bytes)) as unknown;
  } catch (error) {
    if (error instanceof HttpError) throw error;
    throw new HttpError(400, "INVALID_JSON", "Request body must be valid JSON.");
  } finally {
    reader.releaseLock();
  }
}
