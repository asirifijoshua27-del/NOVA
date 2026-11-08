// A simple per-browser cart. Deliberately NOT tied to an account — anyone
// can browse and add products without logging in; login is only required at
// checkout. Stored in localStorage, so it's per-device and never reaches
// Claude or any server until the customer actually checks out.

export type CartItem = {
  productId: string;
  quantity: number;
};

const CART_KEY = "nova-cart";

function readCart(): CartItem[] {
  try {
    const raw = localStorage.getItem(CART_KEY);
    return raw ? (JSON.parse(raw) as CartItem[]) : [];
  } catch {
    return [];
  }
}

function writeCart(items: CartItem[]) {
  try {
    localStorage.setItem(CART_KEY, JSON.stringify(items));
    window.dispatchEvent(new Event("cart-updated"));
  } catch {
    // localStorage unavailable (private browsing, etc.) — cart just won't persist.
  }
}

export function getCart(): CartItem[] {
  if (typeof window === "undefined") return [];
  return readCart();
}

export function addToCart(productId: string) {
  const items = readCart();
  const existing = items.find((i) => i.productId === productId);
  if (existing) {
    existing.quantity += 1;
  } else {
    items.push({ productId, quantity: 1 });
  }
  writeCart(items);
}

export function removeFromCart(productId: string) {
  writeCart(readCart().filter((i) => i.productId !== productId));
}

export function setQuantity(productId: string, quantity: number) {
  if (quantity <= 0) return removeFromCart(productId);
  const items = readCart();
  const existing = items.find((i) => i.productId === productId);
  if (existing) existing.quantity = quantity;
  writeCart(items);
}

export function clearCart() {
  writeCart([]);
}

export function getCartCount(): number {
  return getCart().reduce((sum, i) => sum + i.quantity, 0);
}
