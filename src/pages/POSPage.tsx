import React, { useState } from 'react';
import { POSInterface } from '@/components/pos/POSInterface';
import { Cart } from '@/components/pos/Cart';
import { Medicine } from '@/types/medicine';

export function POSPage() {
  const [medicines] = useState<Medicine[]>([]);
  const [cart, setCart] = useState<(Medicine & { quantity: number })[]>([]);

  const onAddToCart = (medicine: Medicine) => {
    setCart(prev => {
      const idx = prev.findIndex(i => i.id === medicine.id);
      if (idx >= 0) {
        const next = [...prev];
        const maxQty = Math.max(1, medicine.stock || 0);
        next[idx] = { ...next[idx], quantity: Math.min(next[idx].quantity + 1, maxQty) };
        return next;
      }
      return [...prev, { ...medicine, quantity: 1 }];
    });
  };

  const onRemoveFromCart = (medicineId: string) => {
    setCart(prev => prev.filter(i => i.id !== medicineId));
  };

  const onUpdateQuantity = (medicineId: string, quantity: number) => {
    setCart(prev => prev.map(i => i.id === medicineId ? { ...i, quantity: Math.max(1, Math.min(quantity || 1, i.stock || 0)) } : i));
  };

  const onCheckout = () => {
    // TODO: Integrate with existing POS checkout flow
    if (cart.length === 0) return;
    alert('Checkout not implemented in this demo component');
  };

  return (
    <div className="flex h-screen">
      <div className="flex-1 p-4">
        <POSInterface medicines={medicines} onAddToCart={onAddToCart} onRemoveFromCart={onRemoveFromCart} />
      </div>
      <div className="w-96 border-l p-4">
        <Cart items={cart} onRemove={onRemoveFromCart} onUpdateQuantity={onUpdateQuantity} onCheckout={onCheckout} />
      </div>
    </div>
  );
}
