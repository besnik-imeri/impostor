export interface RoomTokenPayload {
  roomCode: string;
  playerId: string;
  /** Legacy metadata; host authority always comes from current room membership. */
  isHost?: boolean;
  iat: number;
  exp: number;
}

const encoder = new TextEncoder();

export async function createRoomToken(payload: RoomTokenPayload, secret: string): Promise<string> {
  const body = base64UrlEncode(JSON.stringify(payload));
  const signature = await sign(body, secret);
  return `${body}.${signature}`;
}

export async function verifyRoomToken(
  token: string,
  secret: string,
  now = Date.now()
): Promise<RoomTokenPayload> {
  if (typeof token !== "string" || token.length > 2048 || token.split(".").length !== 2) {
    throw new Error("Malformed token.");
  }
  const [body, signature] = token.split(".");

  if (!body || !signature) {
    throw new Error("Malformed token.");
  }

  const expected = await sign(body, secret);

  if (!timingSafeEqual(signature, expected)) {
    throw new Error("Invalid token signature.");
  }

  const payload = JSON.parse(base64UrlDecode(body)) as RoomTokenPayload | null;
  if (
    !payload ||
    typeof payload !== "object" ||
    typeof payload.roomCode !== "string" ||
    !/^[A-Z0-9]{6}$/u.test(payload.roomCode) ||
    typeof payload.playerId !== "string" ||
    !/^player_[A-Za-z0-9_-]{1,80}$/u.test(payload.playerId) ||
    typeof payload.iat !== "number" ||
    !Number.isFinite(payload.iat) ||
    typeof payload.exp !== "number" ||
    !Number.isFinite(payload.exp) ||
    payload.iat > now + 30_000 ||
    payload.exp <= payload.iat ||
    payload.exp - payload.iat > 86_400_000 ||
    (payload.isHost !== undefined && typeof payload.isHost !== "boolean")
  ) {
    throw new Error("Malformed token payload.");
  }

  if (payload.exp <= now) {
    throw new Error("Expired token.");
  }

  return payload;
}

async function sign(body: string, secret: string): Promise<string> {
  const key = await crypto.subtle.importKey(
    "raw",
    encoder.encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"]
  );
  const signature = await crypto.subtle.sign("HMAC", key, encoder.encode(body));
  return base64UrlEncodeBytes(new Uint8Array(signature));
}

export function base64UrlEncode(value: string): string {
  return base64UrlEncodeBytes(encoder.encode(value));
}

export function base64UrlDecode(value: string): string {
  const normalized = value.replace(/-/g, "+").replace(/_/g, "/");
  const padded = normalized.padEnd(Math.ceil(normalized.length / 4) * 4, "=");
  const binary = atob(padded);
  return new TextDecoder().decode(Uint8Array.from(binary, (character) => character.charCodeAt(0)));
}

function base64UrlEncodeBytes(bytes: Uint8Array): string {
  let binary = "";
  for (const byte of bytes) {
    binary += String.fromCharCode(byte);
  }

  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/u, "");
}

function timingSafeEqual(left: string, right: string): boolean {
  if (left.length !== right.length) {
    return false;
  }

  let mismatch = 0;
  for (let index = 0; index < left.length; index += 1) {
    mismatch |= left.charCodeAt(index) ^ right.charCodeAt(index);
  }

  return mismatch === 0;
}
