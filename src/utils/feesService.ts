import axios from 'axios';

const API_BASE = import.meta.env.VITE_API_BASE_URL || 'http://localhost:5000';

export type FeeEntryType = 'monthly' | 'paper_fund' | 'notes';

export interface CreateFeePayload {
  studentId: string;
  amount: number;
  type: FeeEntryType;
  date?: string; // ISO
  remarks?: string;
}

export async function createFeeEntry(payload: CreateFeePayload) {
  const { data } = await axios.post(`${API_BASE}/api/fees`, payload);
  return data;
}

export async function listFeeEntries(params: { type: FeeEntryType; from?: string; to?: string; studentId?: string }) {
  const { data } = await axios.get(`${API_BASE}/api/fees`, { params });
  return data as { items: any[]; total: number; count: number; studentCount: number };
}
