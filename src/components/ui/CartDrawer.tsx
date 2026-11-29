import { useEffect, useRef, useState } from 'react';
import { useLocation, useSearchParams } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { X, Minus, Plus, ShoppingBag } from 'lucide-react';
import { useCart } from '@/context/CartContext';
import { formatPrice } from '@/lib/utils';
import { toShippingItem } from '@/lib/checkout';
import { calculateShipping, freeShippingNudgeCents } from '@/lib/shipping';
import { Button } from '@/components/ui/Button';

// The checkout API only ever sends one of these codes. Anything else in the
// URL is ignored for its own message, so a crafted link can't put its own
// words on the page.
const CHECKOUT_ERROR_MESSAGES: Record<string, string> = {
  cart: "Something in your cart isn't available anymore. Remove it, add it again, then try checkout.",
  unavailable:
    "Checkout isn't working right now. Try again in a few minutes, or email admin@knurlworks.com.au and we'll sort it out.",
};

export function CartDrawer() {
  const { lines, isOpen, openCart, closeCart, updateQuantity, removeLine, subtotal } = useCart();
  const closeButtonRef = useRef<HTMLButtonElement>(null);
  const location = useLocation();
  const [searchParams, setSearchParams] = useSearchParams();
  const [checkoutError, setCheckoutError] = useState('');

  // The same functions the checkout server uses, so the two amounts match.
  const shipping = calculateShipping(lines.map((l) => toShippingItem(l.product, l.quantity)));
  const subtotalCents = Math.round(subtotal * 100);
  const nudgeCents = freeShippingNudgeCents(subtotalCents);

  // Checkout is a real <form> POST so the browser follows the resulting
  // redirect natively — a fetch()-then-window.location.href redirect gets
  // silently blocked by some ad-blocker/privacy extensions, which flag
  // delayed, JS-triggered redirects to third-party domains. Since the
  // server can't return JSON once it's committed to a redirect, failures
  // come back as a checkout_error query param instead.
  useEffect(() => {
    const error = searchParams.get('checkout_error');
    if (error) {
      setCheckoutError(
        Object.prototype.hasOwnProperty.call(CHECKOUT_ERROR_MESSAGES, error)
          ? CHECKOUT_ERROR_MESSAGES[error]
          : CHECKOUT_ERROR_MESSAGES.unavailable,
      );
      openCart();
      const next = new URLSearchParams(searchParams);
      next.delete('checkout_error');
      setSearchParams(next, { replace: true });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (isOpen) closeButtonRef.current?.focus();
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') closeCart();
    };
    document.addEventListener('keydown', onKeyDown);
    document.body.style.overflow = isOpen ? 'hidden' : '';
    return () => {
      document.removeEventListener('keydown', onKeyDown);
      document.body.style.overflow = '';
    };
  }, [isOpen, closeCart]);

  return (
    <AnimatePresence>
      {isOpen && (
        <>
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            className="fixed inset-0 z-[70] bg-black/60"
            onClick={closeCart}
            aria-hidden="true"
          />
          <motion.aside
            role="dialog"
            aria-modal="true"
            aria-label="Shopping cart"
            initial={{ x: '100%' }}
            animate={{ x: 0 }}
            exit={{ x: '100%' }}
            transition={{ type: 'tween', duration: 0.3, ease: [0.2, 0.8, 0.2, 1] }}
            className="fixed right-0 top-0 z-[80] flex h-full w-full max-w-md flex-col border-l border-line bg-bg"
          >
            <header className="flex items-center justify-between border-b border-line px-6 py-5">
              <h2 className="font-display text-2xl">Your Bag</h2>
              <button
                ref={closeButtonRef}
                onClick={closeCart}
                aria-label="Close cart"
                className="p-1 text-fg hover:text-accent"
              >
                <X size={22} aria-hidden="true" />
              </button>
            </header>

            <div className="flex-1 overflow-y-auto px-6 py-5">
              {lines.length === 0 ? (
                <div className="flex h-full flex-col items-center justify-center gap-3 text-center text-muted">
                  <ShoppingBag size={32} aria-hidden="true" />
                  <p className="font-mono text-sm uppercase tracking-widest2">Bag's empty</p>
                  <p className="max-w-[220px] text-sm">Go pick a fight with the shop page.</p>
                </div>
              ) : (
                <ul className="flex flex-col gap-6">
                  {lines.map((line) => (
                    <li key={`${line.product.id}-${line.size}`} className="flex gap-4">
                      <div
                        className="h-20 w-16 shrink-0"
                        style={{ backgroundColor: line.product.swatch, opacity: 0.35 }}
                        aria-hidden="true"
                      />
                      <div className="flex flex-1 flex-col">
                        <div className="flex items-start justify-between gap-2">
                          <p className="text-sm font-semibold leading-snug">{line.product.name}</p>
                          <button
                            onClick={() => removeLine(line.product.id, line.size)}
                            aria-label={`Remove ${line.product.name}, size ${line.size} from cart`}
                            className="shrink-0 text-muted hover:text-accent-2"
                          >
                            <X size={16} aria-hidden="true" />
                          </button>
                        </div>
                        <p className="eyebrow mt-1">Size {line.size}</p>
                        <div className="mt-auto flex items-center justify-between pt-2">
                          <div className="flex items-center gap-2 border border-line">
                            <button
                              onClick={() => updateQuantity(line.product.id, line.size, line.quantity - 1)}
                              aria-label="Decrease quantity"
                              className="p-1.5 hover:text-accent"
                            >
                              <Minus size={13} aria-hidden="true" />
                            </button>
                            <span className="font-mono text-xs" aria-live="polite">
                              {line.quantity}
                            </span>
                            <button
                              onClick={() => updateQuantity(line.product.id, line.size, line.quantity + 1)}
                              aria-label="Increase quantity"
                              className="p-1.5 hover:text-accent"
                            >
                              <Plus size={13} aria-hidden="true" />
                            </button>
                          </div>
                          <span className="font-mono text-sm">{formatPrice(line.product.price * line.quantity)}</span>
                        </div>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            {checkoutError && lines.length === 0 && (
              <p className="border-t border-line px-6 py-4 text-center text-xs text-accent-2" role="alert">
                {checkoutError}
              </p>
            )}

            {lines.length > 0 && (
              <footer className="border-t border-line px-6 py-5">
                <dl className="mb-4 flex flex-col gap-2 font-mono text-sm">
                  <div className="flex items-center justify-between">
                    <dt className="uppercase tracking-widest2 text-muted">Subtotal</dt>
                    <dd>{formatPrice(subtotal)}</dd>
                  </div>
                  <div className="flex items-center justify-between">
                    <dt className="uppercase tracking-widest2 text-muted">Shipping</dt>
                    <dd>{shipping.isFree ? 'Free' : formatPrice(shipping.amountCents / 100)}</dd>
                  </div>
                  <div className="flex items-center justify-between border-t border-line pt-2 font-semibold">
                    <dt className="uppercase tracking-widest2">Total</dt>
                    <dd>{formatPrice((subtotalCents + shipping.amountCents) / 100)}</dd>
                  </div>
                </dl>
                {nudgeCents !== null && (
                  <p className="mb-4 text-center text-xs text-accent" role="status">
                    Add {formatPrice(nudgeCents / 100)} more for free shipping
                  </p>
                )}
                <form method="POST" action="/api/create-checkout-session">
                  <input
                    type="hidden"
                    name="lines"
                    value={JSON.stringify(
                      lines.map((l) => ({ productId: l.product.id, size: l.size, quantity: l.quantity })),
                    )}
                  />
                  <input type="hidden" name="returnTo" value={location.pathname} />
                  <Button type="submit" variant="primary" className="w-full">
                    Checkout
                  </Button>
                </form>
                {checkoutError && (
                  <p className="mt-3 text-center text-xs text-accent-2" role="alert">
                    {checkoutError}
                  </p>
                )}
                <p className="mt-3 text-center text-xs text-muted">We ship within Australia only.</p>
              </footer>
            )}
          </motion.aside>
        </>
      )}
    </AnimatePresence>
  );
}
