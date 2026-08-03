type ApiError = { message?: string; error?: string };

export const fetcher = <T>(url: string): Promise<T> => fetch(url).then(r => r.json() as Promise<T>);

export async function patchJson(url: string, body: unknown): Promise<void> {
  const res = await fetch(url, {
    method: 'PATCH',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(body),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({})) as ApiError;
    throw new Error(err.message ?? err.error ?? `${res.status}`);
  }
}

export async function postJson<T = { id: string }>(url: string, body: unknown): Promise<T> {
  const res = await fetch(url, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(body),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({})) as ApiError;
    throw new Error(err.message ?? err.error ?? `${res.status}`);
  }
  return res.json() as Promise<T>;
}

export async function deleteJson(url: string): Promise<void> {
  const res = await fetch(url, { method: 'DELETE' });
  if (!res.ok) {
    const err = await res.json().catch(() => ({})) as ApiError;
    throw new Error(err.message ?? err.error ?? `${res.status}`);
  }
}
