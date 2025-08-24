import api from '@/services/api';

export type Fine = {
  _id?: string;
  student: { _id: string; name: string; className?: string; rollNumber?: string } | string;
  amount: number;
  type: 'fine';
  direction: 'debit' | 'credit';
  remarks?: string;
  date?: string;
  createdAt?: string;
  updatedAt?: string;
};

export type FineSummary = { total: number; count: number };

export const fineService = {
  async create(payload: { studentId: string; amount: number; remarks?: string; date?: string }): Promise<{ payment: Fine }> {
    const { data } = await api.post('/fines', payload);
    return data;
  },
  async list(params: { from?: string; to?: string; studentId?: string }): Promise<Fine[]> {
    const { data } = await api.get('/fines', { params });
    return data;
  },
  async summary(params: { from?: string; to?: string }): Promise<FineSummary> {
    const { data } = await api.get('/fines/summary', { params });
    return data;
  },
};

export default fineService;
