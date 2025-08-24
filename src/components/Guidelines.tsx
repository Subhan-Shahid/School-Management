import React, { useState } from 'react';
import {
  Command,
  CommandList,
  CommandItem,
  CommandShortcut,
} from '@/components/ui/command';
import { Trash2, Pencil } from 'lucide-react';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';

export const Guidelines = ({ isUrdu }: { isUrdu: boolean }) => {
  type Shortcut = { id: string; action: string; keys: string[]; module: string };

  const [shortcuts, setShortcuts] = useState<Shortcut[]>([
    { id: 'new_sale', keys: ['Ctrl', 'N'], action: 'New Sale', module: 'pos' },
    { id: 'add_inventory', keys: ['Ctrl', 'I'], action: 'Add Inventory', module: 'inventory' },
    { id: 'add_stock', keys: ['Ctrl', 'S'], action: 'Add Stock', module: 'inventory' },
    { id: 'print_report', keys: ['Ctrl', 'R'], action: 'Print Report', module: 'reports' },
    { id: 'apply_filter', keys: ['Ctrl', 'F'], action: 'Apply Filter', module: 'reports' },
    { id: 'prescription', keys: ['Ctrl', 'Shift', 'P'], action: 'Prescription', module: 'prescriptions' },
    { id: 'customer_mgmt', keys: ['Ctrl', 'Shift', 'C'], action: 'Customer Management', module: 'customers' },
    { id: 'supplier_mgmt', keys: ['Ctrl', 'Shift', 'S'], action: 'Supplier Management', module: 'suppliers' },
  ]);

  const actions = [
    { id: 'new_sale', module: 'pos', labelEn: 'New Sale', labelUr: 'نئی فروخت' },
    { id: 'add_inventory', module: 'inventory', labelEn: 'Add Inventory', labelUr: 'انوینٹری شامل کریں' },
    { id: 'add_stock', module: 'inventory', labelEn: 'Add Stock', labelUr: 'اسٹاک شامل کریں' },
    { id: 'print_report', module: 'reports', labelEn: 'Print Report', labelUr: 'رپورٹ پرنٹ' },
    { id: 'apply_filter', module: 'reports', labelEn: 'Apply Filter', labelUr: 'فلٹر لگائیں' },
    { id: 'prescription', module: 'prescriptions', labelEn: 'Prescription', labelUr: 'نسخہ' },
    { id: 'customer_mgmt', module: 'customers', labelEn: 'Customer Management', labelUr: 'کسٹمر مینجمنٹ' },
    { id: 'supplier_mgmt', module: 'suppliers', labelEn: 'Supplier Management', labelUr: 'سپلائر مینجمنٹ' },
  ];

  const [newAction, setNewAction] = useState<string>(actions[0].id);
  const [newKeys, setNewKeys] = useState('');
  const [capturedKeys, setCapturedKeys] = useState<string[]>([]);
  const [editingIndex, setEditingIndex] = useState<number>(-1);
  

    const t = isUrdu 
    ? {
        title: 'گائیڈ لائنز اور شارٹ کٹ',
        subtitle: 'اس سافٹ ویئر کو استعمال کرنے کا طریقہ',
        shortcutsTitle: 'شارٹ کٹ کیزیں',
        usageTitle: 'استعمال کے طریقے',
        usagePoints: [
          '1. نئی فروخت شروع کرنے کے لیے Ctrl+N دبائیں',
          '2. انوینٹری شامل کرنے کے لیے Ctrl+I دبائیں',
          '3. اسٹاک شامل کرنے کے لیے Ctrl+S دبائیں',
          '4. رپورٹس پر فلٹر لگانے کے لیے Ctrl+F دبائیں',
          '5. رپورٹ پرنٹ کرنے کے لیے Ctrl+P دبائیں',
        ]
      }
    : {
        title: 'Guidelines & Shortcuts',
        subtitle: 'How to use this software',
        shortcutsTitle: 'Keyboard Shortcuts',
        usageTitle: 'Usage Instructions',
        usagePoints: [
          '1. Press Ctrl+N to start a new sale',
          '2. Press Ctrl+I to add new inventory',
          '3. Press Ctrl+S to add new stock',
          '4. Press Ctrl+F to apply filters on reports',
          '5. Press Ctrl+P to print reports',
        ]
      };

    const availableActions = actions.filter(a => !shortcuts.some(s => s.id === a.id) || (editingIndex !== -1 && shortcuts[editingIndex].id === a.id));

  const handleAddShortcut = () => {
    const actionObj = actions.find(a => a.id === newAction);
    if (!actionObj) return;
    if (!newKeys.trim()) return;
    const parsed = newKeys.split('+').map(k => k.trim()).filter(Boolean);
    if (parsed.length === 0) return;
    let updated;
    if (editingIndex !== -1) {
      updated = shortcuts.map((s, idx) => idx === editingIndex ? { ...s, keys: parsed } : s);
    } else {
      const newShortcut: Shortcut = { id: actionObj.id, action: actionObj.labelEn, keys: parsed, module: actionObj.module };
      updated = [...shortcuts, newShortcut];
    }
    setShortcuts(updated);
    localStorage.setItem('customShortcuts', JSON.stringify(updated));
    setEditingIndex(-1);
    setNewAction(actions.find(a=> !updated.some(s=>s.id===a.id))?.id || actions[0].id);
    setCapturedKeys([]);
    setNewKeys('');
  };

  const handleEdit = (index: number) => {
    const sc = shortcuts[index];
    setEditingIndex(index);
    setNewAction(sc.id);
    setCapturedKeys(sc.keys);
    setNewKeys(sc.keys.join(' + '));
  };

  const handleDelete = (index: number) => {
    const updated = shortcuts.filter((_, idx) => idx !== index);
    setShortcuts(updated);
    localStorage.setItem('customShortcuts', JSON.stringify(updated));
    setEditingIndex(-1);
    setNewAction(actions.find(a => !updated.some(s => s.module === a.module))?.module || actions[0].module);
    setCapturedKeys([]);
    setNewKeys('');
  };

  return (
    <div className="bg-white/70 dark:bg-white/10 backdrop-blur-md rounded-xl shadow-xl p-6">
      <h3 className="text-sm font-medium mb-2">{t.title}</h3>
      <p className="text-xs text-gray-500 mb-4">{t.subtitle}</p>
      
      <div className="mb-4">
        <h4 className="text-xs font-medium mb-2">{t.shortcutsTitle}</h4>
        <Command>
          <CommandList>
            {shortcuts.map((sc, idx) => (
              <CommandItem key={idx} className="flex justify-between items-center">
                <div className="flex items-center gap-2">
                  <span>{sc.action}</span>
                  <CommandShortcut>{sc.keys.join(' + ')}</CommandShortcut>
                </div>
                <div className="flex gap-2">
                  <Pencil size={16} className="cursor-pointer text-blue-500" onClick={() => handleEdit(idx)} />
                  <Trash2 size={16} className="cursor-pointer text-red-500" onClick={() => handleDelete(idx)} />
                </div>
              </CommandItem>
            ))}
          </CommandList>
        </Command>
      </div>
      
      <div>
        <h4 className="text-xs font-medium mb-2">{t.usageTitle}</h4>
        <ul className="text-xs space-y-1">
          {t.usagePoints.map((point, i) => (
            <li key={i}>{point}</li>
          ))}
        </ul>
            {/* Add new shortcut form */}
      <div className="mt-8">
        <h4 className="text-xs font-medium mb-2">
          {isUrdu ? ' شارٹ کٹ اپڈیٹ کریں' : 'Update Shortcut'}
        </h4>
        <div className="flex flex-col md:flex-row gap-2">
          <select
            value={newAction}
            onChange={e => setNewAction(e.target.value)}
            className="flex-1 border rounded px-2 py-1 text-sm dark:bg-gray-700 dark:text-white"
          >
            {availableActions.map(a => (
              <option key={a.id} value={a.id}>
                {isUrdu ? a.labelUr : a.labelEn}
              </option>
            ))}
          </select>
          <Input
            readOnly
            tabIndex={0}
            value={capturedKeys.length ? capturedKeys.join(' + ') : (isUrdu ? 'کلیدیں منتخب کریں' : 'Select keys')}
            onKeyDown={(e: React.KeyboardEvent<HTMLInputElement>) => {
              e.preventDefault();
              const keysArr: string[] = [];
              if (e.ctrlKey) keysArr.push('Ctrl');
              if (e.shiftKey) keysArr.push('Shift');
              if (e.altKey) keysArr.push('Alt');
              if (e.metaKey) keysArr.push('Meta');
              const keyName = e.key.length === 1 ? e.key.toUpperCase() : e.key;
              if (!['Control', 'Shift', 'Alt', 'Meta'].includes(keyName)) keysArr.push(keyName);
              setCapturedKeys(keysArr);
              setNewKeys(keysArr.join(' + '));
            }}
            className="flex-1 border rounded px-2 py-1 text-sm text-center cursor-pointer bg-gray-50 dark:bg-gray-700 dark:text-white" />
          <Button onClick={handleAddShortcut}>
             {editingIndex === -1 ? (isUrdu ? 'شامل کریں' : 'Add') : (isUrdu ? 'اپ ڈیٹ' : 'Update')}
           </Button>
        </div>
      </div>
      </div>
    </div>
  );
};
