const API_URL = '/api/settings';

export async function getSettings() {
  const res = await fetch(API_URL);
  if (!res.ok) throw new Error('Failed to fetch settings');
  return res.json();
}

export async function updateSettingsApi(data: any) {
  const res = await fetch(API_URL, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(data),
  });
  if (!res.ok) throw new Error('Failed to update settings');
  return res.json();
} 