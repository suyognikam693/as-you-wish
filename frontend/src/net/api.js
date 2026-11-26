import { API_URL } from '../config';

async function request(path, options) {
  let res;
  try {
    res = await fetch(API_URL + path, options);
  } catch {
    throw new Error('Cannot reach the game server. Is the backend running on port 8080?');
  }
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || 'Request failed');
  return data;
}

export const createRoom = () => request('/api/rooms', { method: 'POST' });
export const checkRoom = (code) => request(`/api/rooms/${encodeURIComponent(code.trim().toUpperCase())}`);
