import api from '@/services/api';

export async function createBackup() {
  const res = await api.get('/backup', { responseType: 'blob' });
  if (res.status !== 200) throw new Error('Failed to create backup');
  return res.data; // blob
}

export async function restoreBackup(data: any) {
  const res = await api.post('/backup/restore', data);
  if (res.status !== 200) {
    const message = (res.data?.message) || 'Failed to restore backup';
    throw new Error(message);
  }
  return res.data;
}

// Permanently delete all data from the database
export async function deleteAllData() {
  const res = await api.delete('/backup');
  if (res.status !== 200) {
    const message = (res.data?.message) || 'Failed to delete data';
    throw new Error(message);
  }
  return res.data;
}

// List available collections for selective deletion
export async function listCollections(): Promise<string[]> {
  const res = await api.get('/backup/collections');
  if (res.status !== 200) throw new Error('Failed to list collections');
  return res.data?.collections || [];
}

// Delete a specific collection by name
export async function deleteCollection(name: string) {
  const res = await api.delete(`/backup/collection/${encodeURIComponent(name)}`);
  if (res.status !== 200) {
    const message = (res.data?.message) || `Failed to delete collection ${name}`;
    throw new Error(message);
  }
  return res.data;
}