export type Session = {
  user: { email: string; role: 'ADMIN' | 'USER' };
  accessToken: string;
  expiresIn: number;
};
export type Show = {
  id: string;
  name: string;
  venue: string;
  eventCode: string;
  category: string;
  startsAt: string;
  seatsAvailable: number;
  ticketPrice: string;
};
export type Booking = {
  id: string;
  tickets: number;
  totalPrice: string;
  bookedAt: string;
  status: 'cancelled' | 'confirmed';
  event: Pick<Show, 'venue' | 'name' | 'startsAt'> & { deleted: boolean };
};
export async function api<T>(
  path: string,
  session?: Session,
  method = 'GET',
  input?: unknown,
): Promise<T> {
  const response = await fetch('/api/' + path, {
    method,
    headers: {
      ...(session ? { Authorization: 'Bearer ' + session.accessToken } : {}),
      ...(input ? { 'Content-Type': 'application/json' } : {}),
    },
    body: JSON.stringify(input),
  });
  if (response.status === 204) return undefined as T;
  const result = await response.json();
  if (!response.ok) throw new Error(result.error?.message ?? 'Request failed.');
  return result.data;
}
export const date = (s: string) =>
  new Date(s).toLocaleString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  });
export const localTime = (s: string) => {
  const d = new Date(s);
  return new Date(d.valueOf() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
};
export function query(form: HTMLFormElement) {
  const params = new URLSearchParams();
  for (const [key, val] of new FormData(form)) {
    const value = String(val).trim();
    if (!value) continue;
    if (key === 'from' || key === 'to') {
      const d = new Date(value + 'T00:00');
      if (key === 'to') d.setDate(d.getDate() + 1);
      params.set(key, d.toISOString());
    } else params.set(key, value);
  }
  return params.toString();
}
