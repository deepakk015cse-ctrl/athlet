// In-memory bearer token store for email/password sessions.
// Intentionally never persisted to localStorage or sessionStorage.
let memorySessionToken: string | null = null;

export function setMemorySessionToken(token: string | null): void {
  memorySessionToken = token;
}

export function getMemorySessionToken(): string | null {
  return memorySessionToken;
}
