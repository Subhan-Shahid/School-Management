import axios from 'axios';

export type Student = {
  _id?: string;
  name: string;
  className: string;
  section?: string;
  rollNumber?: string;
  dateOfBirth?: string;
  guardianName?: string;
  guardianPhone?: string;
  address?: string;
  admissionFee?: number;
  monthlyFee?: number;
  discountPercent?: number;
  admissionDate?: string;
  balance?: number;
  createdAt?: string;
  updatedAt?: string;
};

export type FeePayment = {
  _id?: string;
  student: string;
  amount: number;
  type: 'admission' | 'monthly' | 'paper_fund' | 'notes' | 'discount' | 'other' | 'charge' | 'fine';
  direction: 'debit' | 'credit';
  month?: string; // YYYY-MM
  remarks?: string;
  date?: string;
};

const API = '/api/students';

export const studentService = {
  async list(): Promise<Student[]> {
    const { data } = await axios.get(API);
    return data;
  },
  async create(payload: Student): Promise<Student> {
    const { data } = await axios.post(API, payload);
    return data;
  },
  async update(id: string, payload: Partial<Student>): Promise<Student> {
    const { data } = await axios.put(`${API}/${id}`, payload);
    return data;
  },
  async remove(id: string): Promise<void> {
    await axios.delete(`${API}/${id}`);
  },
  async listPayments(id: string): Promise<FeePayment[]> {
    const { data } = await axios.get(`${API}/${id}/payments`);
    return data;
  },
  async addPayment(id: string, payload: Omit<FeePayment, 'student'>): Promise<{ payment: FeePayment; balance: number }> {
    const { data } = await axios.post(`${API}/${id}/payments`, payload);
    return data;
  },
  async dueList(month: string): Promise<{ studentId: string; name: string; className?: string; rollNumber?: string; month: string; dueAmount: number }[]> {
    const { data } = await axios.get(`${API}/due/list`, { params: { month } });
    return data;
  },
};

export default studentService;
