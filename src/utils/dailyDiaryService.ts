import axios from 'axios';

const API_BASE = import.meta.env.VITE_API_BASE_URL || 'http://localhost:5000';

export interface DiarySummary {
  range: { from: string; to: string };
  monthly: { count: number; totalAmount: number };
  paperFund: { count: number; totalAmount: number };
  notes: { count: number; totalAmount: number };
  fines: { count: number; totalAmount: number };
}

export async function getDiarySummary(fromISO: string, toISO: string): Promise<DiarySummary> {
  const res = await axios.get(`${API_BASE}/api/daily-diary/summary`, {
    params: { from: fromISO, to: toISO },
  });
  return res.data;
}
