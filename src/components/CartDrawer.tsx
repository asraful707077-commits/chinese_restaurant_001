import { AnimatePresence, motion } from 'framer-motion';
import { ArrowLeft, CheckCircle2, Minus, Plus, Tag, Trash2, X } from 'lucide-react';
import { useState } from 'react';
import { apiRequest } from '../lib/api';
import type { CartItem, Order, PublicUser, RestaurantSettings } from '../types';

interface CartDrawerProps {
  open: boolean;
  items: CartItem[];
  settings: RestaurantSettings;
  user: PublicUser | null;
  onClose: () => void;
  onUpdateQty: (cartKey: string, delta: number) => void;
  onRemoveItem: (cartKey: string) => void;
  onClearCart: () => void;
  onOrderCreated: (order: Order) => void;
}

export function CartDrawer({
  open,
  items,
  settings,
  user,
  onClose,
  onUpdateQty,
  onRemoveItem,
  onClearCart,
  onOrderCreated,
}: CartDrawerProps) {
  const [step, setStep] = useState<'bag' | 'checkout' | 'confirmed'>('bag');
  const [fulfillment, setFulfillment] = useState<'delivery' | 'pickup'>('delivery');
  const [couponInput, setCouponInput] = useState('');
  const [appliedCoupon, setAppliedCoupon] = useState<{ code: string; discount: number; title: string } | null>(null);
  const [couponMsg, setCouponMsg] = useState('');
  const [couponLoading, setCouponLoading] = useState(false);

  const [customerName, setCustomerName] = useState(user?.name ?? '');
  const [customerEmail, setCustomerEmail] = useState(user?.email ?? '');
  const [customerPhone, setCustomerPhone] = useState(user?.phone ?? '');
  const [address, setAddress] = useState(
    user?.addresses?.[0]
      ? `${user.addresses[0].line1}, ${user.addresses[0].city} ${user.addresses[0].postalCode}`.trim()
      : ''
  );
  const [deliveryNotes, setDeliveryNotes] = useState('');
  const [paymentMethod, setPaymentMethod] = useState<'card_sandbox' | 'pay_at_pickup' | 'cash_on_delivery'>(
    'card_sandbox'
  );
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [confirmedOrder, setConfirmedOrder] = useState<Order | null>(null);

  const currency = settings.currencySymbol;
  const subtotal = items.reduce((sum, i) => sum + i.unitPrice * i.quantity, 0);
  const discount = appliedCoupon ? Math.min(appliedCoupon.discount, subtotal) : 0;
  const taxable = Math.max(0, subtotal - discount);
  const tax = Math.round(taxable * settings.taxRate * 100) / 100;
  const deliveryFee =
    fulfillment === 'delivery' && subtotal > 0 && subtotal < settings.freeDeliveryThreshold
      ? settings.deliveryFee
      : 0;
  const total = Math.round((taxable + tax + deliveryFee) * 100) / 100;

  const handleOpenCheckout = () => {
    if (user) {
      if (!customerName) setCustomerName(user.name);
      if (!customerEmail) setCustomerEmail(user.email);
      if (!customerPhone) setCustomerPhone(user.phone);
      if (!address && user.addresses[0]) {
        setAddress(`${user.addresses[0].line1}, ${user.addresses[0].city} ${user.addresses[0].postalCode}`.trim());
      }
    }
    setError('');
    setStep('checkout');
  };

  const handleApplyCoupon = async () => {
    if (!couponInput.trim()) return;
    setCouponLoading(true);
    setCouponMsg('');
    try {
      const res = await apiRequest<{ code: string; discount: number; title: string }>('/api/coupons/validate', {
        method: 'POST',
        body: JSON.stringify({ code: couponInput.trim(), subtotal }),
      });
      setAppliedCoupon(res);
      setCouponMsg(`${res.code} applied — ${currency}${res.discount.toFixed(2)} reduction.`);
    } catch (err) {
      setAppliedCoupon(null);
      setCouponMsg(err instanceof Error ? err.message : 'Unable to apply coupon.');
    } finally {
      setCouponLoading(false);
    }
  };

  const handleSubmitOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setError('');
    try {
      const res = await apiRequest<{ order: Order }>('/api/orders', {
        method: 'POST',
        auth: user ? 'customer' : 'none',
        body: JSON.stringify({
          customerName,
          customerEmail,
          customerPhone,
          fulfillment,
          address: fulfillment === 'delivery' ? address : undefined,
          deliveryNotes,
          paymentMethod,
          couponCode: appliedCoupon?.code,
          items: items.map((i) => ({
            dishId: i.dishId,
            quantity: i.quantity,
            selections: i.selections.map((s) => ({ groupId: s.groupId, optionId: s.optionId })),
            note: i.note,
          })),
        }),
      });
      setConfirmedOrder(res.order);
      onOrderCreated(res.order);
      onClearCart();
      setAppliedCoupon(null);
      setCouponInput('');
      setCouponMsg('');
      setStep('confirmed');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to place order.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleResetAndClose = () => {
    if (step === 'confirmed') setStep('bag');
    onClose();
  };

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          className="fixed inset-0 z-50 flex justify-end"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.2 }}
        >
          <div className="absolute inset-0 bg-black/55 backdrop-blur-sm" onClick={handleResetAndClose} />
          <motion.aside
            role="dialog"
            aria-modal="true"
            aria-label="Order bag and checkout"
            className="relative z-10 flex h-full w-full max-w-lg flex-col rounded-l-[36px] border-l border-[var(--border)] bg-[var(--surface)] text-[var(--text)] elevated-float theme-transition overflow-hidden"
            initial={{ x: '100%' }}
            animate={{ x: 0 }}
            exit={{ x: '100%' }}
            transition={{ duration: 0.32, ease: [0.16, 1, 0.3, 1] }}
          >
            {/* Header */}
            <div className="flex items-center justify-between border-b border-[var(--border)] px-6 py-5">
              <div className="flex items-center gap-3">
                {step === 'checkout' && (
                  <button
                    type="button"
                    onClick={() => setStep('bag')}
                    aria-label="Back to bag"
                    className="flex h-9 w-9 items-center justify-center rounded-full border border-[var(--border)] text-[var(--muted)] hover:text-[var(--text)] cursor-pointer"
                  >
                    <ArrowLeft className="h-4 w-4" />
                  </button>
                )}
                <h2 className="text-2xl font-medium">
                  {step === 'bag' ? 'Order Bag' : step === 'checkout' ? 'Checkout' : 'Order Confirmed'}
                </h2>
              </div>
              <button
                type="button"
                onClick={handleResetAndClose}
                aria-label="Close order bag"
                className="flex h-9 w-9 items-center justify-center rounded-full border border-[var(--border)] text-[var(--muted)] hover:text-[var(--text)] cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {/* Body */}
            <div className="flex-1 overflow-y-auto px-6 py-5">
              {step === 'confirmed' && confirmedOrder ? (
                <div className="space-y-6 py-6">
                  <div className="space-y-3 border-b border-[var(--border)] pb-6">
                    <CheckCircle2 className="h-8 w-8 text-[var(--accent)]" />
                    <h3 className="text-3xl font-medium">
                      Order {confirmedOrder.orderNumber} received
                    </h3>
                    <p className="text-sm text-[var(--muted)] leading-relaxed">
                      Our kitchen has begun preparing your order for{' '}
                      <span className="text-[var(--text)] font-medium">
                        {confirmedOrder.fulfillment === 'delivery' ? 'courtyard delivery' : 'counter pickup'}
                      </span>
                      . A confirmation summary has been recorded under {confirmedOrder.customerEmail}.
                    </p>
                  </div>

                  <div className="space-y-3 text-sm">
                    <div className="flex justify-between text-xs text-[var(--muted)]">
                      <span>Order status</span>
                      <span className="text-[var(--text)] font-medium">{confirmedOrder.status}</span>
                    </div>
                    <div className="flex justify-between text-xs text-[var(--muted)]">
                      <span>Payment</span>
                      <span className="text-[var(--text)] font-medium">{confirmedOrder.paymentStatus}</span>
                    </div>
                    <div className="border-t border-[var(--border)] pt-3 space-y-2">
                      {confirmedOrder.items.map((item, idx) => (
                        <div key={`${item.dishId}-${idx}`} className="flex justify-between text-xs">
                          <span>
                            {item.quantity} × {item.name}
                          </span>
                          <span className="font-mono-num">
                            {currency}{item.lineTotal.toFixed(2)}
                          </span>
                        </div>
                      ))}
                    </div>
                    <div className="border-t border-[var(--border)] pt-3 flex justify-between font-medium">
                      <span>Total</span>
                      <span className="font-mono-num">
                        {currency}{confirmedOrder.total.toFixed(2)}
                      </span>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={handleResetAndClose}
                    className="w-full h-11 bg-[var(--cta)] text-[var(--cta-text)] text-xs font-semibold tracking-wide hover:bg-[var(--cta-hover)] transition-colors cursor-pointer"
                  >
                    Return to Dining Room
                  </button>
                </div>
              ) : items.length === 0 ? (
                <div className="flex h-full flex-col items-center justify-center text-center py-16 gap-3">
                  <p className="font-display text-3xl text-[var(--text)]">Your bag is currently empty</p>
                  <p className="text-sm text-[var(--muted)] max-w-xs">
                    Explore our seasonal Jiangnan starters, hand-pleated dumplings, and tea-smoked signatures.
                  </p>
                  <button
                    type="button"
                    onClick={handleResetAndClose}
                    className="mt-4 px-6 py-2.5 border border-[var(--border)] text-xs font-medium hover:bg-[var(--surface-alt)] transition-colors cursor-pointer"
                  >
                    Browse Menu
                  </button>
                </div>
              ) : step === 'bag' ? (
                <div className="space-y-6">
                  {/* Fulfillment Toggle */}
                  <div className="grid grid-cols-2 rounded-full border border-[var(--border)] bg-[var(--bg)] p-1">
                    {(['delivery', 'pickup'] as const).map((mode) => (
                      <button
                        key={mode}
                        type="button"
                        onClick={() => setFulfillment(mode)}
                        className={`rounded-full py-2 text-xs font-semibold transition-colors cursor-pointer ${
                          fulfillment === mode
                            ? 'bg-[var(--cta)] text-[var(--cta-text)]'
                            : 'text-[var(--muted)] hover:text-[var(--text)]'
                        }`}
                      >
                        {mode === 'delivery' ? 'Delivery' : 'Pickup'}
                      </button>
                    ))}
                  </div>

                  {fulfillment === 'delivery' && subtotal < settings.freeDeliveryThreshold && (
                    <p className="text-xs text-[var(--muted)]">
                      Add{' '}
                      <span className="font-mono-num text-[var(--text)]">
                        {currency}{(settings.freeDeliveryThreshold - subtotal).toFixed(2)}
                      </span>{' '}
                      more for complimentary courtyard delivery.
                    </p>
                  )}

                  {/* Line Items */}
                  <div className="divide-y divide-[var(--border)]">
                    {items.map((item) => (
                      <div key={item.cartKey} className="py-4 flex items-start justify-between gap-4">
                        <div className="min-w-0 flex-1 space-y-1">
                          <div className="flex items-baseline justify-between gap-2">
                            <h3 className="text-sm font-semibold truncate">{item.name}</h3>
                            <span className="font-mono-num text-sm shrink-0">
                              {currency}{(item.unitPrice * item.quantity).toFixed(2)}
                            </span>
                          </div>
                          {item.selections.length > 0 && (
                            <p className="text-xs text-[var(--muted)]">
                              {item.selections.map((s) => s.label).join(' · ')}
                            </p>
                          )}
                          {item.note && (
                            <p className="text-xs italic text-[var(--muted)]">Note: {item.note}</p>
                          )}
                          <div className="flex items-center gap-3 pt-2">
                            <div className="inline-flex items-center border border-[var(--border)]">
                              <button
                                type="button"
                                aria-label="Decrease quantity"
                                onClick={() => onUpdateQty(item.cartKey, -1)}
                                className="p-1.5 hover:bg-[var(--surface-alt)] cursor-pointer"
                              >
                                <Minus className="h-3 w-3" />
                              </button>
                              <span className="font-mono-num text-xs w-7 text-center">{item.quantity}</span>
                              <button
                                type="button"
                                aria-label="Increase quantity"
                                onClick={() => onUpdateQty(item.cartKey, 1)}
                                className="p-1.5 hover:bg-[var(--surface-alt)] cursor-pointer"
                              >
                                <Plus className="h-3 w-3" />
                              </button>
                            </div>
                            <button
                              type="button"
                              onClick={() => onRemoveItem(item.cartKey)}
                              aria-label="Remove item"
                              className="text-xs text-[var(--muted)] hover:text-[var(--badge-danger)] inline-flex items-center gap-1 cursor-pointer"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                              <span>Remove</span>
                            </button>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>

                  {/* Coupon Box */}
                  <div className="space-y-2 border-t border-[var(--border)] pt-5">
                    <label htmlFor="coupon-code" className="flex items-center gap-1.5 text-xs font-medium">
                      <Tag className="h-3.5 w-3.5 text-[var(--accent)]" />
                      <span>Privilege code</span>
                    </label>
                    <div className="flex gap-2">
                      <input
                        id="coupon-code"
                        value={couponInput}
                        onChange={(e) => setCouponInput(e.target.value.toUpperCase())}
                        placeholder="e.g. BLUESTONE15"
                        className="flex-1 h-10 border border-[var(--border)] bg-[var(--bg)] px-3 text-xs font-mono-num uppercase text-[var(--text)] placeholder:text-[var(--muted)]/60 outline-none focus:border-[var(--accent)]"
                      />
                      <button
                        type="button"
                        disabled={couponLoading}
                        onClick={handleApplyCoupon}
                        className="h-10 px-4 border border-[var(--border)] text-xs font-medium hover:bg-[var(--surface-alt)] transition-colors cursor-pointer whitespace-nowrap"
                      >
                        {couponLoading ? 'Checking...' : 'Apply'}
                      </button>
                    </div>
                    {couponMsg && (
                      <p className={`text-xs ${appliedCoupon ? 'text-[var(--badge-success)]' : 'text-[var(--badge-danger)]'}`}>
                        {couponMsg}
                      </p>
                    )}
                  </div>
                </div>
              ) : (
                <form id="checkout-form" onSubmit={handleSubmitOrder} className="space-y-4">
                  <div className="grid grid-cols-1 gap-3.5">
                    <div>
                      <label className="block text-xs font-medium mb-1">Full name</label>
                      <input
                        required
                        value={customerName}
                        onChange={(e) => setCustomerName(e.target.value)}
                        placeholder="Lin Wei"
                        className="w-full h-10 border border-[var(--border)] bg-[var(--bg)] px-3 text-sm outline-none focus:border-[var(--accent)]"
                      />
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                      <div>
                        <label className="block text-xs font-medium mb-1">Email</label>
                        <input
                          required
                          type="email"
                          value={customerEmail}
                          onChange={(e) => setCustomerEmail(e.target.value)}
                          placeholder="guest@example.com"
                          className="w-full h-10 border border-[var(--border)] bg-[var(--bg)] px-3 text-sm outline-none focus:border-[var(--accent)]"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-medium mb-1">Phone</label>
                        <input
                          required
                          type="tel"
                          value={customerPhone}
                          onChange={(e) => setCustomerPhone(e.target.value)}
                          placeholder="+1 212 555 0140"
                          className="w-full h-10 border border-[var(--border)] bg-[var(--bg)] px-3 text-sm outline-none focus:border-[var(--accent)]"
                        />
                      </div>
                    </div>
                    {fulfillment === 'delivery' && (
                      <div>
                        <label className="block text-xs font-medium mb-1">Delivery address</label>
                        <input
                          required
                          value={address}
                          onChange={(e) => setAddress(e.target.value)}
                          placeholder="Street, apartment, city"
                          className="w-full h-10 border border-[var(--border)] bg-[var(--bg)] px-3 text-sm outline-none focus:border-[var(--accent)]"
                        />
                      </div>
                    )}
                    <div>
                      <label className="block text-xs font-medium mb-1">Courier or pickup notes</label>
                      <textarea
                        rows={2}
                        value={deliveryNotes}
                        onChange={(e) => setDeliveryNotes(e.target.value)}
                        placeholder="Gate code, utensils, or timing instructions..."
                        className="w-full border border-[var(--border)] bg-[var(--bg)] px-3 py-2 text-xs outline-none focus:border-[var(--accent)] resize-none"
                      />
                    </div>
                  </div>

                  <div className="space-y-2.5 border-t border-[var(--border)] pt-4">
                    <p className="text-xs font-semibold">Payment method</p>
                    <div className="grid grid-cols-1 gap-2">
                      {[
                        {
                          id: 'card_sandbox' as const,
                          label: 'Card checkout (sandbox confirmation)',
                          sub: 'Recorded as paid in the restaurant order system without charging a real card.',
                        },
                        {
                          id: fulfillment === 'delivery' ? ('cash_on_delivery' as const) : ('pay_at_pickup' as const),
                          label: fulfillment === 'delivery' ? 'Pay on delivery' : 'Pay at tea counter on pickup',
                          sub: 'Settle total upon receiving your order.',
                        },
                      ].map((opt) => (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => setPaymentMethod(opt.id)}
                          className={`text-left border p-3 transition-colors cursor-pointer ${
                            paymentMethod === opt.id
                              ? 'border-[var(--accent)] bg-[var(--surface-alt)]'
                              : 'border-[var(--border)] hover:bg-[var(--bg)]'
                          }`}
                        >
                          <div className="text-xs font-semibold">{opt.label}</div>
                          <div className="text-[11px] text-[var(--muted)] mt-0.5">{opt.sub}</div>
                        </button>
                      ))}
                    </div>
                  </div>

                  {error && (
                    <p className="text-xs text-[var(--badge-danger)] border border-[var(--badge-danger)]/30 p-3">
                      {error}
                    </p>
                  )}
                </form>
              )}
            </div>

            {/* Footer totals */}
            {step !== 'confirmed' && items.length > 0 && (
              <div className="border-t border-[var(--border)] bg-[var(--surface-elevated)] px-6 py-5 space-y-4">
                <div className="space-y-1.5 text-xs">
                  <div className="flex justify-between text-[var(--muted)]">
                    <span>Subtotal</span>
                    <span className="font-mono-num">{currency}{subtotal.toFixed(2)}</span>
                  </div>
                  {discount > 0 && (
                    <div className="flex justify-between text-[var(--badge-success)]">
                      <span>Discount ({appliedCoupon?.code})</span>
                      <span className="font-mono-num">-{currency}{discount.toFixed(2)}</span>
                    </div>
                  )}
                  <div className="flex justify-between text-[var(--muted)]">
                    <span>Tax ({(settings.taxRate * 100).toFixed(2)}%)</span>
                    <span className="font-mono-num">{currency}{tax.toFixed(2)}</span>
                  </div>
                  <div className="flex justify-between text-[var(--muted)]">
                    <span>{fulfillment === 'delivery' ? 'Delivery' : 'Pickup'}</span>
                    <span className="font-mono-num">
                      {deliveryFee === 0 ? 'Complimentary' : `${currency}${deliveryFee.toFixed(2)}`}
                    </span>
                  </div>
                  <div className="flex justify-between border-t border-[var(--border)] pt-2.5 text-sm font-semibold">
                    <span>Total</span>
                    <span className="font-mono-num">{currency}{total.toFixed(2)}</span>
                  </div>
                </div>

                {step === 'bag' ? (
                  <button
                    type="button"
                    onClick={handleOpenCheckout}
                    className="w-full h-11 rounded-full bg-[var(--cta)] text-[var(--cta-text)] hover:bg-[var(--cta-hover)] text-xs font-semibold tracking-wide transition-colors cursor-pointer"
                  >
                    Proceed to Checkout · {currency}{total.toFixed(2)}
                  </button>
                ) : (
                  <button
                    type="submit"
                    form="checkout-form"
                    disabled={submitting}
                    className="w-full h-11 rounded-full bg-[var(--cta)] text-[var(--cta-text)] hover:bg-[var(--cta-hover)] disabled:opacity-50 text-xs font-semibold tracking-wide transition-colors cursor-pointer"
                  >
                    {submitting ? 'Confirming order...' : `Place Order · ${currency}${total.toFixed(2)}`}
                  </button>
                )}
              </div>
            )}
          </motion.aside>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
