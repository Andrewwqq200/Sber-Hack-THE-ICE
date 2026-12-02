const key = 'smile-checkpoint-token';
export async function readToken() { return globalThis.sessionStorage?.getItem(key) ?? null; }
export async function saveToken(token: string) { globalThis.sessionStorage?.setItem(key, token); }
export async function clearToken() { globalThis.sessionStorage?.removeItem(key); }
