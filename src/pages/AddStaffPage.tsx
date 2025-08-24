import React, { useState } from 'react';
import StaffForm from '@/components/StaffForm';
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Edit, Trash2, Eye, Plus } from 'lucide-react';
import { addStaff as apiAddStaff, getStaff as apiGetStaff, updateStaff as apiUpdateStaff, deleteStaff as apiDeleteStaff, UIStaff } from '@/utils/staffService';
import { useEffect, useMemo } from 'react';

interface AddStaffPageProps {
  isUrdu: boolean;
  onAdded?: () => void;
}

const AddStaffPage: React.FC<AddStaffPageProps> = ({ isUrdu, onAdded }) => {
  const [openForm, setOpenForm] = useState(false);
  const [staff, setStaff] = useState<UIStaff[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [editingStaff, setEditingStaff] = useState<UIStaff | null>(null);
  const [showProfile, setShowProfile] = useState(false);
  const [selected, setSelected] = useState<UIStaff | null>(null);

  const t = {
    en: { 
      title: 'Add Staff', 
      back: 'Back', 
      success: 'Staff added successfully', 
      intro: 'Click the button below to add a new staff member.' , 
      addBtn: 'Add Staff', 
      search: 'Search staff...', 
      actions: 'Actions', 
      name: 'Name', 
      position: 'Position', 
      phone: 'Phone', 
      email: 'Email', 
      status: 'Status', 
      edit: 'Edit', 
      del: 'Delete', 
      view: 'View Profile', 
      confirmDelete: 'Confirm Deletion', 
      cancel: 'Cancel', 
      confirm: 'Delete' 
    },
    ur: { 
      title: 'عملہ شامل کریں', 
      back: 'واپس', 
      success: 'عملہ کامیابی سے شامل ہو گیا', 
      intro: 'نئے عملے کو شامل کرنے کے لیے نیچے بٹن دبائیں۔', 
      addBtn: 'عملہ شامل کریں', 
      search: 'عملہ تلاش کریں...', 
      actions: 'عمل', 
      name: 'نام', 
      position: 'عہدہ', 
      phone: 'فون', 
      email: 'ای میل', 
      status: 'حالت', 
      edit: 'ترمیم', 
      del: 'حذف', 
      view: 'پروفائل دیکھیں', 
      confirmDelete: 'حذف کی تصدیق', 
      cancel: 'منسوخ', 
      confirm: 'حذف کریں' 
    }
  }[isUrdu ? 'ur' : 'en'];

  useEffect(() => {
    let mounted = true;
    (async () => {
      try {
        const data = await apiGetStaff();
        if (mounted) setStaff(data);
      } finally {
        if (mounted) setLoading(false);
      }
    })();
    return () => { mounted = false; };
  }, []);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return staff;
    return staff.filter(s =>
      (s.name || '').toLowerCase().includes(q) ||
      (s.position || '').toLowerCase().includes(q) ||
      (s.phone || '').toLowerCase().includes(q) ||
      (s.email || '').toLowerCase().includes(q)
    );
  }, [search, staff]);

  


  const handleSave = async (staffData: any) => {
    const payload: UIStaff = {
      name: staffData.name,
      position: staffData.position,
      phone: staffData.phone,
      email: staffData.email,
      address: staffData.address,
      salary: staffData.salary ? Number(staffData.salary) : undefined,
      joinDate: staffData.joinDate,
      status: staffData.status,
      profileImage: staffData.profileImage,
      qualification: staffData.qualification,
      cnicImage: staffData.cnicImage,
      degreeImages: staffData.degreeImages,
    } as UIStaff;

    try {
      if (editingStaff && editingStaff._id) {
        const apiResp = await apiUpdateStaff(editingStaff._id, payload as Partial<UIStaff>);
        const merged = { ...payload, ...apiResp };
        setStaff(prev => prev.map(s => (s._id === merged._id ? merged : s)));
      } else {
        const apiResp = await apiAddStaff(payload as UIStaff);
        const merged = { ...payload, ...apiResp };
        setStaff(prev => [merged, ...prev]);
      }
      setOpenForm(false);
      setEditingStaff(null);
      if (onAdded) onAdded();
    } catch (e) {
      console.error('Failed to save staff', e);
    }
  };

const requestDelete = async (s: UIStaff) => {
    if (!s._id) return;
    const ok = confirm(isUrdu ? 'کیا آپ واقعی حذف کرنا چاہتے ہیں؟' : 'Are you sure you want to delete?');
    if (!ok) return;
    await apiDeleteStaff(s._id);
    setStaff(prev => prev.filter(x => x._id !== s._id));
  };

  return (
    <div className="p-4">

      <Card>
        <CardHeader>
          <CardTitle>{t.title}</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="flex flex-col sm:flex-row gap-3 sm:items-center sm:justify-between mb-4">
            <p className="text-sm text-gray-600">{t.intro}</p>
            <div className="flex gap-2 w-full sm:w-auto">
              <Input placeholder={t.search} value={search} onChange={(e)=>setSearch(e.target.value)} className="w-full sm:w-64" />
              <Button onClick={() => { setEditingStaff(null); setOpenForm(true); }}>
                <Plus className="h-4 w-4 mr-2" />{t.addBtn}
              </Button>
            </div>
          </div>

          {/* Staff List */}
          {loading ? (
            <div className="text-sm text-gray-500">Loading...</div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {filtered.map((s) => (
                <Card key={s._id || s.id} className="hover:shadow-sm transition">
                  <CardContent className="p-4">
                    <div className="flex justify-between items-start mb-2">
                      <div>
                        <div className="font-semibold">{s.name}</div>
                        <div className="text-xs text-gray-600">{s.position}</div>
                      </div>
                      <Badge variant={s.status === 'active' ? 'default' : 'secondary'}>{s.status}</Badge>
                    </div>
                    <div className="text-sm space-y-1 mb-3">
                      <div>{t.phone}: {s.phone || '-'}</div>
                      <div>{t.email}: {s.email || '-'}</div>
                    </div>
                    <div className="flex gap-2">
                      <Button size="sm" variant="outline" onClick={() => { setEditingStaff(s); setOpenForm(true); }}>
                        <Edit className="h-3 w-3 mr-1" /> {t.edit}
                      </Button>
                      <Button size="sm" variant="outline" onClick={() => requestDelete(s)}>
                        <Trash2 className="h-3 w-3 mr-1" /> {t.del}
                      </Button>
                      <Button size="sm" variant="outline" onClick={() => { setSelected(s); setShowProfile(true); }}>
                        <Eye className="h-3 w-3 mr-1" /> {t.view}
                      </Button>
                    </div>
                  </CardContent>
                </Card>
              ))}
              {filtered.length === 0 && (
                <div className="text-sm text-gray-500">No staff found.</div>
              )}
            </div>
          )}
        </CardContent>
      </Card>
      {openForm && (
        <StaffForm
          isUrdu={isUrdu}
          onClose={() => { setOpenForm(false); setEditingStaff(null); }}
          onSave={handleSave}
          staff={editingStaff || undefined}
        />
      )}

      {/* Profile Dialog */}
      {showProfile && selected && (
        <Dialog open={showProfile} onOpenChange={setShowProfile}>
          <DialogContent className="max-w-2xl">
            <DialogHeader>
              <DialogTitle>{selected.name}</DialogTitle>
            </DialogHeader>
            <div className="grid gap-4">
              {selected.profileImage && (
                <div className="flex justify-center">
                  <img src={selected.profileImage} alt="Profile" className="h-24 w-24 rounded-full object-cover border" />
                </div>
              )}
              <div className="grid grid-cols-2 gap-4">
                <div><span className="font-medium">{t.position}:</span> {selected.position || '-'}</div>
                <div><span className="font-medium">{t.status}:</span> {selected.status || '-'}</div>
                <div><span className="font-medium">{t.phone}:</span> {selected.phone || '-'}</div>
                <div><span className="font-medium">{t.email}:</span> {selected.email || '-'}</div>
                <div><span className="font-medium">Qualification:</span> {selected.qualification || '-'}</div>
                <div><span className="font-medium">Join Date:</span> {selected.joinDate || '-'}</div>
                <div className="md:col-span-2"><span className="font-medium">Address:</span> {selected.address || '-'}</div>
              </div>
              {selected.cnicImage && (
                <div>
                  <div className="font-medium mb-2">CNIC</div>
                  <img src={selected.cnicImage} alt="CNIC" className="h-32 object-contain border rounded" />
                </div>
              )}
              {selected.degreeImages && selected.degreeImages.length > 0 && (
                <div>
                  <div className="font-medium mb-2">Degrees</div>
                  <div className="flex flex-wrap gap-3">
                    {selected.degreeImages.map((src, i) => (
                      <img key={i} src={src} alt={`Degree ${i+1}`} className="h-24 object-contain border rounded" />
                    ))}
                  </div>
                </div>
              )}
            </div>
          </DialogContent>
        </Dialog>
      )}
    </div>
  );
};

export default AddStaffPage;
