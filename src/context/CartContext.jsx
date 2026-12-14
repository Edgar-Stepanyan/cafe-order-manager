import { createContext, useCallback, useContext, useMemo, useState } from 'react';

const CartContext = createContext(null);

export function CartProvider({ children }) {
  const [items, setItems] = useState([]);

  const addItem = useCallback((menuItem) => {
    setItems((current) => {
      const existing = current.find((item) => item.menuItemId === menuItem.id);
      if (existing) {
        return current.map((item) => item.menuItemId === menuItem.id
          ? { ...item, quantity: Math.min(99, item.quantity + 1), name: menuItem.name, currentPrice: menuItem.price }
          : item);
      }
      return [...current, { menuItemId: menuItem.id, name: menuItem.name, currentPrice: menuItem.price, quantity: 1 }];
    });
  }, []);

  const setQuantity = useCallback((menuItemId, quantity) => {
    const parsed = Number(quantity);
    setItems((current) => parsed <= 0
      ? current.filter((item) => item.menuItemId !== menuItemId)
      : current.map((item) => item.menuItemId === menuItemId
        ? { ...item, quantity: Math.min(99, Math.floor(parsed)) }
        : item));
  }, []);

  const removeItem = useCallback((menuItemId) => {
    setItems((current) => current.filter((item) => item.menuItemId !== menuItemId));
  }, []);

  const clearCart = useCallback(() => setItems([]), []);
  const itemCount = useMemo(() => items.reduce((sum, item) => sum + item.quantity, 0), [items]);
  const previewTotal = useMemo(() => items.reduce((sum, item) => sum + item.currentPrice * item.quantity, 0), [items]);
  const value = useMemo(() => ({ items, addItem, setQuantity, removeItem, clearCart, itemCount, previewTotal }),
    [items, addItem, setQuantity, removeItem, clearCart, itemCount, previewTotal]);

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}

export function useCart() {
  const context = useContext(CartContext);
  if (!context) throw new Error('useCart-ը պետք է օգտագործվի CartProvider-ի ներսում։');
  return context;
}
