import { authFetch } from './firebase';

async function handleJson<T>(res: Response): Promise<T> {
  let payload: unknown = null;
  try {
    payload = await res.json();
  } catch {
    payload = null;
  }
  if (!res.ok) {
    const errMsg =
      payload && typeof payload === 'object' && 'error' in payload && typeof (payload as { error: unknown }).error === 'string'
        ? (payload as { error: string }).error
        : `Request failed (${res.status})`;
    throw new Error(errMsg);
  }
  return payload as T;
}

export async function publicGet<T>(url: string): Promise<T> {
  const res = await fetch(url, { method: 'GET' });
  return handleJson<T>(res);
}

export async function publicPost<T>(url: string, body?: unknown): Promise<T> {
  const res = await fetch(url, {
    method: 'POST',
    headers: body !== undefined ? { 'Content-Type': 'application/json' } : undefined,
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });
  return handleJson<T>(res);
}

export async function apiGet<T>(url: string): Promise<T> {
  const res = await authFetch(url, { method: 'GET' });
  return handleJson<T>(res);
}

export async function apiPost<T>(url: string, body?: unknown): Promise<T> {
  const res = await authFetch(url, {
    method: 'POST',
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });
  return handleJson<T>(res);
}

export async function apiPatch<T>(url: string, body?: unknown): Promise<T> {
  const res = await authFetch(url, {
    method: 'PATCH',
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });
  return handleJson<T>(res);
}

export async function apiDelete<T>(url: string): Promise<T> {
  const res = await authFetch(url, { method: 'DELETE' });
  return handleJson<T>(res);
}
