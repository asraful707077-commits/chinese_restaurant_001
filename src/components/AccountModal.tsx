import { AnimatePresence, motion } from 'framer-motion';
import { Heart, LogOut, MapPin, Plus, Trash2, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import { apiRequest, setCustomerToken } from '../lib/api';
import type { Dish, Order, PublicUser, Reservation, SavedAddress } from '../types';

interface AccountModalProps {
  open: boolean;
  user: PublicUser | null;
  menu: Dish[];
  currency: string;
  onClose: () => void;
  onAuthChange: (user: PublicUser | null) => void;
  onSelectDish: (dish: Dish) => void;
}

export function AccountModal({
  open,
  user,
  menu,
  currency,
  onClose,
  onAuthChange,
  onSelectDish,
}: AccountModalProps) {
  const [authMode, setAuthMode] = useState<'login' | 'register'>('login');
  const [tab, setTab] = useState<'orders' | 'reservations' | 'favorites' | 'profile'>('orders');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const [orders, setOrders] = useState<Order[]>([]);
  const [reservations, setReservations] = useState<Reservation[]>([]);
  const [profileName, setProfileName] = useState('');
  const [profilePhone, setProfilePhone] = useState('');
  const [profileMsg, setProfileMsg] = useState('');

  const [addrLabel, setAddrLabel] = useState('Home');
  const [addrLine1, setAddrLine1] = useState('');
  const [addrCity, setAddrCity] = useState('New York');
  const [addrPostal, setAddrPostal] = useState('');

  useEffect(() => {
    if (!open || !user) return;
    setProfileName(user.name);
    setProfilePhone(user.phone);
    apiRequest<{ user: PublicUser; orders: Order[]; reservations: Reservation[] }>('/api/account/summary', {
      auth: 'customer',
    })
      .then((data) => {
        setOrders(data.orders);
        setReservations(data.reservations);
      })
      .catch(() => {});
  }, [open, user]);

  const handleAuthSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError('');
    try {
      const endpoint = authMode === 'login' ? '/api/auth/login' : '/api/auth/register';
      const payload = authMode === 'login' ? { email, password } : { name, email, phone, password };
      const res = await apiRequest<{ token: string; user: PublicUser }>(endpoint, {
        method: 'POST',
        body: JSON.stringify(payload),
      });
      setCustomerToken(res.token);
      onAuthChange(res.user);
      setPassword('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to sign in.');
    } finally {
      setLoading(false);
    }
  };

  const handleLogout = () => {
    setCustomerToken(null);
    onAuthChange(null);
    setOrders([]);
    setReservations([]);
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setProfileMsg('');
    try {
      const res = await apiRequest<{ user: PublicUser }>('/api/account/profile', {
        method: 'PATCH',
        auth: 'customer',
        body: JSON.stringify({ name: profileName, phone: profilePhone }),
      });
      onAuthChange(res.user);
      setProfileMsg('Profile updated.');
    } catch (err) {
      setProfileMsg(err instanceof Error ? err.message : 'Could not update profile.');
    }
  };

  const handleAddAddress = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    try {
      const res = await apiRequest<{ addresses: SavedAddress[] }>('/api/account/addresses', {
        method: 'POST',
        auth: 'customer',
        body: JSON.stringify({ label: addrLabel, line1: addrLine1, city: addrCity, postalCode: addrPostal }),
      });
      onAuthChange({ ...user, addresses: res.addresses });
      setAddrLine1('');
      setAddrPostal('');
    } catch {
      // handled silently
    }
  };

  const handleRemoveAddress = async (id: string) => {
    if (!user) return;
    try {
      const res = await apiRequest<{ addresses: SavedAddress[] }>(`/api/account/addresses/${id}`, {
        method: 'DELETE',
        auth: 'customer',
      });
      onAuthChange({ ...user, addresses: res.addresses });
    } catch {
      // ignore
    }
  };

  const favoriteDishes = user ? menu.filter((d) => user.favorites.includes(d.id)) : [];

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          className="fixed inset-0 z-50 flex items-center justify-center p-4"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
        >
          <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" onClick={onClose} />
          <motion.div
            role="dialog"
            aria-modal="true"
            aria-label="Guest account"
            className="relative z-10 w-full max-w-2xl max-h-[88vh] overflow-y-auto rounded-[36px] border border-[var(--border)] bg-[var(--surface)] text-[var(--text)] p-6 md:p-8 elevated-float theme-transition"
            initial={{ opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 10 }}
          >
            <button
              type="button"
              onClick={onClose}
              aria-label="Close account modal"
              className="absolute right-5 top-5 flex h-9 w-9 items-center justify-center rounded-full border border-[var(--border)] text-[var(--muted)] hover:text-[var(--text)] cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>

            {!user ? (
              <div className="space-y-6">
                <div>
                  <p className="text-xs text-[var(--muted)] mb-1">Guest Ledger</p>
                  <h2 className="text-3xl font-medium">
                    {authMode === 'login' ? 'Sign in to your account' : 'Create a guest account'}
                  </h2>
                  <p className="mt-1.5 text-sm text-[var(--muted)]">
                    Save favorite dishes, manage delivery addresses, and revisit your orders and table bookings.
                  </p>
                </div>

                <div className="flex border-b border-[var(--border)]">
                  {(['login', 'register'] as const).map((m) => (
                    <button
                      key={m}
                      type="button"
                      onClick={() => {
                        setAuthMode(m);
                        setError('');
                      }}
                      className={`px-4 py-2.5 text-xs font-semibold border-b-2 transition-colors cursor-pointer ${
                        authMode === m
                          ? 'border-[var(--accent)] text-[var(--text)]'
                          : 'border-transparent text-[var(--muted)]'
                      }`}
                    >
                      {m === 'login' ? 'Sign in' : 'Register'}
                    </button>
                  ))}
                </div>

                <form onSubmit={handleAuthSubmit} className="space-y-4">
                  {authMode === 'register' && (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                      <div>
                        <label className="block text-xs font-medium mb-1">Full name</label>
                        <input
                          required
                          value={name}
                          onChange={(e) => setName(e.target.value)}
                          className="w-full h-10 border border-[var(--border)] bg-[var(--bg)] px-3 text-sm outline-none focus:border-[var(--accent)]"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-medium mb-1">Phone</label>
                        <input
                          value={phone}
                          onChange={(e) => setPhone(e.target.value)}
                          className="w-full h-10 border border-[var(--border)] bg-[var(--bg)] px-3 text-sm outline-none focus:border-[var(--accent)]"
                        />
                      </div>
                    </div>
                  )}
                  <div>
                    <label className="block text-xs font-medium mb-1">Email address</label>
                    <input
                      required
                      type="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      className="w-full h-10 border border-[var(--border)] bg-[var(--bg)] px-3 text-sm outline-none focus:border-[var(--accent)]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium mb-1">
                      Password {authMode === 'register' && <span className="text-[var(--muted)]">(min. 8 characters)</span>}
                    </label>
                    <input
                      required
                      type="password"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      className="w-full h-10 border border-[var(--border)] bg-[var(--bg)] px-3 text-sm outline-none focus:border-[var(--accent)]"
                    />
                  </div>
                  {error && <p className="text-xs text-[var(--badge-danger)]">{error}</p>}
                  <button
                    type="submit"
                    disabled={loading}
                    className="w-full h-11 rounded-full bg-[var(--cta)] text-[var(--cta-text)] hover:bg-[var(--cta-hover)] text-xs font-semibold tracking-wide transition-colors cursor-pointer"
                  >
                    {loading ? 'Please wait...' : authMode === 'login' ? 'Sign In' : 'Create Account'}
                  </button>
                </form>
              </div>
            ) : (
              <div className="space-y-6">
                <div className="flex items-start justify-between pr-8">
                  <div>
                    <p className="text-xs text-[var(--muted)]">Guest Profile</p>
                    <h2 className="text-3xl font-medium">{user.name}</h2>
                    <p className="text-xs text-[var(--muted)] mt-0.5">{user.email}</p>
                  </div>
                  <button
                    type="button"
                    onClick={handleLogout}
                    className="inline-flex items-center gap-1.5 border border-[var(--border)] px-3 py-1.5 text-xs hover:bg-[var(--surface-alt)] transition-colors cursor-pointer"
                  >
                    <LogOut className="h-3.5 w-3.5" />
                    <span>Sign out</span>
                  </button>
                </div>

                <div className="flex flex-wrap border-b border-[var(--border)] gap-1">
                  {[
                    { id: 'orders' as const, label: `Orders (${orders.length})` },
                    { id: 'reservations' as const, label: `Reservations (${reservations.length})` },
                    { id: 'favorites' as const, label: `Saved (${favoriteDishes.length})` },
                    { id: 'profile' as const, label: 'Profile & Addresses' },
                  ].map((t) => (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => setTab(t.id)}
                      className={`px-3 py-2.5 text-xs font-semibold border-b-2 transition-colors cursor-pointer whitespace-nowrap ${
                        tab === t.id
                          ? 'border-[var(--accent)] text-[var(--text)]'
                          : 'border-transparent text-[var(--muted)] hover:text-[var(--text)]'
                      }`}
                    >
                      {t.label}
                    </button>
                  ))}
                </div>

                {tab === 'orders' && (
                  <div className="space-y-3">
                    {orders.length === 0 ? (
                      <p className="text-sm text-[var(--muted)] py-8 text-center">No orders placed yet.</p>
                    ) : (
                      orders.map((o) => (
                        <div key={o.id} className="border border-[var(--border)] p-4 space-y-2">
                          <div className="flex items-center justify-between text-xs">
                            <span className="font-mono-num font-semibold">{o.orderNumber}</span>
                            <span className="text-[var(--muted)]">
                              {new Date(o.createdAt).toLocaleDateString()} · {o.status}
                            </span>
                          </div>
                          <p className="text-xs text-[var(--muted)]">
                            {o.items.map((i) => `${i.quantity}× ${i.name}`).join(', ')}
                          </p>
                          <div className="flex justify-between text-xs pt-1 border-t border-[var(--border)]">
                            <span>{o.fulfillment === 'delivery' ? 'Delivery' : 'Pickup'}</span>
                            <span className="font-mono-num font-medium">{currency}{o.total.toFixed(2)}</span>
                          </div>
                        </div>
                      ))
                    )}
                  </div>
                )}

                {tab === 'reservations' && (
                  <div className="space-y-3">
                    {reservations.length === 0 ? (
                      <p className="text-sm text-[var(--muted)] py-8 text-center">No table reservations yet.</p>
                    ) : (
                      reservations.map((r) => (
                        <div key={r.id} className="border border-[var(--border)] p-4 flex items-center justify-between text-xs">
                          <div className="space-y-1">
                            <p className="font-mono-num font-semibold">{r.confirmationCode}</p>
                            <p className="text-[var(--muted)]">
                              {r.date} · {r.timeSlot} · {r.guests} guests
                            </p>
                            <p className="text-[var(--muted)]">{r.seatingPreference}</p>
                          </div>
                          <span className="font-medium">{r.status}</span>
                        </div>
                      ))
                    )}
                  </div>
                )}

                {tab === 'favorites' && (
                  <div className="space-y-2.5">
                    {favoriteDishes.length === 0 ? (
                      <p className="text-sm text-[var(--muted)] py-8 text-center">
                        Tap the heart on any dish to keep it in your saved collection.
                      </p>
                    ) : (
                      favoriteDishes.map((d) => (
                        <button
                          key={d.id}
                          type="button"
                          onClick={() => {
                            onClose();
                            onSelectDish(d);
                          }}
                          className="w-full flex items-center justify-between border border-[var(--border)] p-3.5 text-left hover:bg-[var(--surface-alt)] transition-colors cursor-pointer"
                        >
                          <div className="flex items-center gap-3">
                            <Heart className="h-4 w-4 text-[var(--accent)]" fill="currentColor" />
                            <div>
                              <p className="text-sm font-medium">{d.name}</p>
                              <p className="text-xs text-[var(--muted)]">{d.category}</p>
                            </div>
                          </div>
                          <span className="font-mono-num text-sm">{currency}{d.price.toFixed(2)}</span>
                        </button>
                      ))
                    )}
                  </div>
                )}

                {tab === 'profile' && (
                  <div className="space-y-6">
                    <form onSubmit={handleSaveProfile} className="space-y-3">
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <div>
                          <label className="block text-xs font-medium mb-1">Display name</label>
                          <input
                            value={profileName}
                            onChange={(e) => setProfileName(e.target.value)}
                            className="w-full h-10 border border-[var(--border)] bg-[var(--bg)] px-3 text-sm outline-none focus:border-[var(--accent)]"
                          />
                        </div>
                        <div>
                          <label className="block text-xs font-medium mb-1">Phone number</label>
                          <input
                            value={profilePhone}
                            onChange={(e) => setProfilePhone(e.target.value)}
                            className="w-full h-10 border border-[var(--border)] bg-[var(--bg)] px-3 text-sm outline-none focus:border-[var(--accent)]"
                          />
                        </div>
                      </div>
                      <div className="flex items-center gap-3">
                        <button
                          type="submit"
                          className="px-4 py-2 bg-[var(--cta)] text-[var(--cta-text)] text-xs font-semibold cursor-pointer"
                        >
                          Save Profile
                        </button>
                        {profileMsg && <span className="text-xs text-[var(--muted)]">{profileMsg}</span>}
                      </div>
                    </form>

                    <div className="border-t border-[var(--border)] pt-5 space-y-3">
                      <h3 className="text-sm font-semibold flex items-center gap-1.5">
                        <MapPin className="h-4 w-4 text-[var(--accent)]" />
                        <span>Saved delivery addresses</span>
                      </h3>
                      {user.addresses.map((a) => (
                        <div key={a.id} className="flex items-center justify-between border border-[var(--border)] px-3 py-2 text-xs">
                          <span>
                            <strong>{a.label}:</strong> {a.line1}, {a.city} {a.postalCode}
                          </span>
                          <button
                            type="button"
                            onClick={() => handleRemoveAddress(a.id)}
                            className="text-[var(--muted)] hover:text-[var(--badge-danger)] cursor-pointer"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      ))}
                      <form onSubmit={handleAddAddress} className="grid grid-cols-1 sm:grid-cols-12 gap-2">
                        <input
                          value={addrLabel}
                          onChange={(e) => setAddrLabel(e.target.value)}
                          placeholder="Label"
                          className="sm:col-span-2 h-9 border border-[var(--border)] bg-[var(--bg)] px-2.5 text-xs outline-none"
                        />
                        <input
                          required
                          value={addrLine1}
                          onChange={(e) => setAddrLine1(e.target.value)}
                          placeholder="Street address"
                          className="sm:col-span-5 h-9 border border-[var(--border)] bg-[var(--bg)] px-2.5 text-xs outline-none"
                        />
                        <input
                          required
                          value={addrCity}
                          onChange={(e) => setAddrCity(e.target.value)}
                          placeholder="City"
                          className="sm:col-span-3 h-9 border border-[var(--border)] bg-[var(--bg)] px-2.5 text-xs outline-none"
                        />
                        <button
                          type="submit"
                          className="sm:col-span-2 h-9 border border-[var(--border)] text-xs font-medium inline-flex items-center justify-center gap-1 hover:bg-[var(--surface-alt)] cursor-pointer"
                        >
                          <Plus className="h-3.5 w-3.5" /> Add
                        </button>
                      </form>
                    </div>
                  </div>
                )}
              </div>
            )}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
