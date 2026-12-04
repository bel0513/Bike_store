import { createContext, useContext, useEffect, useMemo, useState } from 'react';
import { safeStorage } from '../utils/storage';

const STORAGE_KEY = 'bikego_cart';
const CartContext = createContext(null);

export function cartLineKey(articleId, color = '', size = '') {
  return `${Number(articleId)}::${encodeURIComponent(color || '')}::${encodeURIComponent(size || '')}`;
}

function normalizeLine(item) {
  const color = item.color_seleccionado || '';
  const size = item.talla_seleccionada || '';
  return {
    ...item,
    color_seleccionado: color || null,
    talla_seleccionada: size || null,
    cart_key: cartLineKey(item.id_articulo, color, size)
  };
}

function loadCart() {
  try {
    const stored = JSON.parse(safeStorage.getItem(STORAGE_KEY) || '[]');
    return Array.isArray(stored) ? stored.filter((item) => item && item.id_articulo).map(normalizeLine) : [];
  } catch {
    return [];
  }
}

export function CartProvider({ children }) {
  const [items, setItems] = useState(loadCart);
  const [confirmRemove, setConfirmRemove] = useState(null); // { cart_key, onConfirm }

  useEffect(() => {
    safeStorage.setItem(STORAGE_KEY, JSON.stringify(items));
  }, [items]);

  function addItem(article, selection = {}, quantity = 1) {
    if (typeof selection === 'number') {
      quantity = selection;
      selection = {};
    }
    const id = Number(article.id_articulo);
    const stock = Math.max(0, Number(article.unidades_disponibles || 0));
    const amount = Math.max(1, Math.floor(Number(quantity) || 1));
    if (!id || stock < 1) return;

    const color = selection.color_seleccionado || null;
    const size = selection.talla_seleccionada || null;
    const cartKey = cartLineKey(id, color, size);
    setItems((current) => {
      const sameArticle = current.filter((item) => Number(item.id_articulo) === id);
      const currentTotal = sameArticle.reduce((sum, item) => sum + Number(item.cantidad || 0), 0);
      const freeStock = Math.max(0, stock - currentTotal);
      const found = sameArticle.find((item) => item.cart_key === cartKey);
      if (found) {
        const maxForLine = Number(found.cantidad) + freeStock;
        return current.map((item) => item.cart_key === cartKey
          ? { ...item, ...article, color_seleccionado: color, talla_seleccionada: size, cantidad: Math.min(Number(item.cantidad) + amount, maxForLine), cart_key: cartKey }
          : item);
      }
      if (!freeStock) return current;
      return [...current, { ...article, color_seleccionado: color, talla_seleccionada: size, cantidad: Math.min(amount, freeStock), cart_key: cartKey }];
    });
  }

  function setQuantity(cartKey, quantity, onConfirm) {
    const amount = Math.max(0, Math.floor(Number(quantity) || 0));
    setItems((current) => {
      const selected = current.find((item) => item.cart_key === cartKey);
      if (!selected) return current;
      if (amount === 0) {
        if (onConfirm) {
          setConfirmRemove({ cartKey, onConfirm });
        }
        return current;
      }
      const otherQuantity = current
        .filter((item) => Number(item.id_articulo) === Number(selected.id_articulo) && item.cart_key !== cartKey)
        .reduce((sum, item) => sum + Number(item.cantidad || 0), 0);
      const maxForLine = Math.max(0, Number(selected.unidades_disponibles || 0) - otherQuantity);
      return current.map((item) => item.cart_key === cartKey
        ? { ...item, cantidad: Math.min(amount, maxForLine) }
        : item);
    });
  }

  function confirmRemoveItem() {
    if (!confirmRemove) return;
    setItems((current) => current.filter((item) => item.cart_key !== confirmRemove.cartKey));
    confirmRemove.onConfirm?.();
    setConfirmRemove(null);
  }

  function cancelRemoveItem() {
    setConfirmRemove(null);
  }

  function removeItem(cartKey) {
    setItems((current) => current.filter((item) => item.cart_key !== cartKey));
  }

  function clearCart() {
    setItems([]);
  }

  const itemCount = items.reduce((sum, item) => sum + Number(item.cantidad || 0), 0);
  const total = items.reduce((sum, item) => sum + Number(item.precio || 0) * Number(item.cantidad || 0), 0);
  const value = useMemo(() => ({ items, itemCount, total, addItem, setQuantity, removeItem, clearCart, confirmRemove, confirmRemoveItem, cancelRemoveItem }), [items, itemCount, total, confirmRemove]);
  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}

export function useCart() {
  const context = useContext(CartContext);
  if (!context) throw new Error('useCart debe usarse dentro de CartProvider');
  return context;
}