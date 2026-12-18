import { CheckCircle2, Users } from 'lucide-react';
import { useEffect, useState } from 'react';
import { apiRequest } from '../lib/api';
import type { PublicUser, Reservation, RestaurantSettings } from '../types';

interface ReservationSectionProps {
  settings: RestaurantSettings;
  user: PublicUser | null;
}

interface SlotAvailability {
  timeSlot: string;
  available: boolean;
  openCount: number;
  zones: string[];
}

const SEATING_ZONES = [
  'Courtyard Pool',
  'Main Salon',
  'Moon Gate Alcove',
  'Tea Counter',
  'Private Room',
];

export function ReservationSection({ settings, user }: ReservationSectionProps) {
  const today = new Date().toISOString().slice(0, 10);
  const [date, setDate] = useState(today);
  const [guests, setGuests] = useState(2);
  const [seatingPreference, setSeatingPreference] = useState('Courtyard Pool');
  const [slots, setSlots] = useState<SlotAvailability[]>([]);
  const [timeSlot, setTimeSlot] = useState('');
  const [loadingSlots, setLoadingSlots] = useState(false);

  const [guestName, setGuestName] = useState(user?.name ?? '');
  const [guestEmail, setGuestEmail] = useState(user?.email ?? '');
  const [guestPhone, setGuestPhone] = useState(user?.phone ?? '');
  const [specialRequests, setSpecialRequests] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [confirmed, setConfirmed] = useState<Reservation | null>(null);

  useEffect(() => {
    if (user) {
      if (!guestName) setGuestName(user.name);
      if (!guestEmail) setGuestEmail(user.email);
      if (!guestPhone) setGuestPhone(user.phone);
    }
  }, [user, guestName, guestEmail, guestPhone]);

  useEffect(() => {
    let cancelled = false;
    setLoadingSlots(true);
    apiRequest<{ slots: SlotAvailability[] }>(
      `/api/reservations/availability?date=${encodeURIComponent(date)}&guests=${guests}`
    )
      .then((res) => {
        if (cancelled) return;
        setSlots(res.slots);
        if (!res.slots.some((s) => s.timeSlot === timeSlot && s.available)) {
          const firstOpen = res.slots.find((s) => s.available);
          setTimeSlot(firstOpen ? firstOpen.timeSlot : '');
        }
      })
      .catch(() => {
        if (!cancelled) setSlots([]);
      })
      .finally(() => {
        if (!cancelled) setLoadingSlots(false);
      });
    return () => {
      cancelled = true;
    };
  }, [date, guests]);

  const handleBook = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!timeSlot) {
      setError('Please select an available seating time.');
      return;
    }
    setSubmitting(true);
    setError('');
    try {
      const res = await apiRequest<{ reservation: Reservation }>('/api/reservations', {
        method: 'POST',
        auth: user ? 'customer' : 'none',
        body: JSON.stringify({
          guestName,
          guestEmail,
          guestPhone,
          date,
          timeSlot,
          guests,
          seatingPreference,
          specialRequests,
        }),
      });
      setConfirmed(res.reservation);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to confirm reservation.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <section
      id="reservations"
      className="border-t border-[var(--border)] bg-[var(--surface-alt)]/55 py-20 md:py-28 theme-transition"
    >
      <div className="mx-auto max-w-[1320px] px-6 md:px-10 grid grid-cols-1 lg:grid-cols-12 gap-12 lg:gap-16 items-stretch">
        <div className="lg:col-span-5 flex flex-col justify-between space-y-8">
          <div className="space-y-4">
            <p className="text-xs text-[var(--muted)]">Table Reservations</p>
            <h2 className="text-4xl md:text-5xl font-medium leading-[1.08] tracking-tight">
              Reserve your seating by the reflection pool
            </h2>
            <p className="text-sm leading-relaxed text-[var(--muted)] max-w-md">
              Availability updates live against our ten architectural tables, spanning morning tea service through
              late-night supper. Parties larger than eight may request the Private Room.
            </p>
          </div>

          <div className="space-y-4 border-t border-[var(--border)] pt-6 text-xs">
            <div className="grid grid-cols-2 gap-4">
              <div>
                <p className="text-[var(--muted)]">Morning Tea</p>
                <p className="font-mono-num mt-0.5 text-[var(--text)]">{settings.hours.morning}</p>
              </div>
              <div>
                <p className="text-[var(--muted)]">Midday Courtyard</p>
                <p className="font-mono-num mt-0.5 text-[var(--text)]">{settings.hours.afternoon}</p>
              </div>
              <div>
                <p className="text-[var(--muted)]">Evening Salon</p>
                <p className="font-mono-num mt-0.5 text-[var(--text)]">{settings.hours.evening}</p>
              </div>
              <div>
                <p className="text-[var(--muted)]">Night Supper</p>
                <p className="font-mono-num mt-0.5 text-[var(--text)]">{settings.hours.night}</p>
              </div>
            </div>
            <p className="text-[var(--muted)] pt-2">
              {settings.address} · {settings.phone}
            </p>
          </div>
        </div>

        <div className="lg:col-span-7 rounded-[36px] border border-[var(--border)] bg-[var(--surface)] p-6 md:p-10 elevated-float theme-transition">
          {confirmed ? (
            <div className="py-10 space-y-5">
              <CheckCircle2 className="h-9 w-9 text-[var(--accent)]" />
              <h3 className="text-3xl md:text-4xl font-medium">
                Reservation confirmed
              </h3>
              <p className="text-sm text-[var(--muted)] max-w-lg">
                We look forward to welcoming {confirmed.guestName} on{' '}
                <span className="text-[var(--text)] font-medium">{confirmed.date}</span> at{' '}
                <span className="text-[var(--text)] font-medium">{confirmed.timeSlot}</span>.
              </p>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 border-y border-[var(--border)] py-5 text-xs">
                <div>
                  <p className="text-[var(--muted)]">Code</p>
                  <p className="font-mono-num text-sm font-semibold mt-0.5">{confirmed.confirmationCode}</p>
                </div>
                <div>
                  <p className="text-[var(--muted)]">Guests</p>
                  <p className="font-mono-num text-sm font-semibold mt-0.5">{confirmed.guests}</p>
                </div>
                <div>
                  <p className="text-[var(--muted)]">Table</p>
                  <p className="font-mono-num text-sm font-semibold mt-0.5">{confirmed.tableLabel}</p>
                </div>
                <div>
                  <p className="text-[var(--muted)]">Zone</p>
                  <p className="text-sm font-medium mt-0.5">{confirmed.seatingPreference}</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setConfirmed(null)}
                className="px-6 py-2.5 border border-[var(--border)] text-xs font-medium hover:bg-[var(--surface-alt)] transition-colors cursor-pointer"
              >
                Book Another Table
              </button>
            </div>
          ) : (
            <form onSubmit={handleBook} className="space-y-6">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label htmlFor="res-date" className="block text-xs font-medium mb-1.5">
                    Date
                  </label>
                  <input
                    id="res-date"
                    type="date"
                    min={today}
                    value={date}
                    onChange={(e) => setDate(e.target.value)}
                    className="w-full h-11 border border-[var(--border)] bg-[var(--bg)] px-3 text-sm outline-none focus:border-[var(--accent)]"
                  />
                </div>
                <div>
                  <label htmlFor="res-guests" className="block text-xs font-medium mb-1.5">
                    Guests
                  </label>
                  <div className="relative">
                    <Users className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-[var(--muted)] pointer-events-none" />
                    <select
                      id="res-guests"
                      value={guests}
                      onChange={(e) => setGuests(Number(e.target.value))}
                      className="w-full h-11 border border-[var(--border)] bg-[var(--bg)] pl-9 pr-3 text-sm outline-none focus:border-[var(--accent)]"
                    >
                      {[1, 2, 3, 4, 5, 6, 8, 10].map((n) => (
                        <option key={n} value={n}>
                          {n} {n === 1 ? 'Guest' : 'Guests'}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
                <div>
                  <label htmlFor="res-zone" className="block text-xs font-medium mb-1.5">
                    Preferred seating
                  </label>
                  <select
                    id="res-zone"
                    value={seatingPreference}
                    onChange={(e) => setSeatingPreference(e.target.value)}
                    className="w-full h-11 border border-[var(--border)] bg-[var(--bg)] px-3 text-sm outline-none focus:border-[var(--accent)]"
                  >
                    {SEATING_ZONES.map((z) => (
                      <option key={z} value={z}>
                        {z}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between mb-2">
                  <span className="text-xs font-medium">Available seatings</span>
                  {loadingSlots && <span className="text-xs text-[var(--muted)]">Checking live tables...</span>}
                </div>
                <div className="grid grid-cols-3 sm:grid-cols-4 gap-2">
                  {slots.map((slot) => (
                    <button
                      key={slot.timeSlot}
                      type="button"
                      disabled={!slot.available}
                      onClick={() => setTimeSlot(slot.timeSlot)}
                      className={`py-2.5 px-2 rounded-full border text-xs font-mono-num transition-colors cursor-pointer disabled:opacity-35 disabled:cursor-not-allowed ${
                        timeSlot === slot.timeSlot
                          ? 'border-[var(--cta)] bg-[var(--cta)] text-[var(--cta-text)]'
                          : 'border-[var(--border)] hover:border-[var(--accent)] text-[var(--text)]'
                      }`}
                    >
                      {slot.timeSlot}
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 border-t border-[var(--border)] pt-5">
                <div>
                  <label className="block text-xs font-medium mb-1.5">Full name</label>
                  <input
                    required
                    value={guestName}
                    onChange={(e) => setGuestName(e.target.value)}
                    placeholder="Your name"
                    className="w-full h-10 border border-[var(--border)] bg-[var(--bg)] px-3 text-sm outline-none focus:border-[var(--accent)]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium mb-1.5">Email</label>
                  <input
                    required
                    type="email"
                    value={guestEmail}
                    onChange={(e) => setGuestEmail(e.target.value)}
                    placeholder="name@example.com"
                    className="w-full h-10 border border-[var(--border)] bg-[var(--bg)] px-3 text-sm outline-none focus:border-[var(--accent)]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium mb-1.5">Phone</label>
                  <input
                    required
                    type="tel"
                    value={guestPhone}
                    onChange={(e) => setGuestPhone(e.target.value)}
                    placeholder="+1 212 555 0100"
                    className="w-full h-10 border border-[var(--border)] bg-[var(--bg)] px-3 text-sm outline-none focus:border-[var(--accent)]"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium mb-1.5">Occasion or dietary notes</label>
                <textarea
                  rows={2}
                  value={specialRequests}
                  onChange={(e) => setSpecialRequests(e.target.value)}
                  placeholder="Celebration notes, allergies, or tea pairing interest..."
                  className="w-full border border-[var(--border)] bg-[var(--bg)] px-3 py-2 text-xs outline-none focus:border-[var(--accent)] resize-none"
                />
              </div>

              {error && <p className="text-xs text-[var(--badge-danger)]">{error}</p>}

              <button
                type="submit"
                disabled={submitting || !timeSlot}
                className="w-full h-12 rounded-full bg-[var(--cta)] text-[var(--cta-text)] hover:bg-[var(--cta-hover)] disabled:opacity-50 text-xs font-semibold tracking-wide transition-colors cursor-pointer"
              >
                {submitting ? 'Reserving Table...' : `Confirm Reservation${timeSlot ? ` · ${timeSlot}` : ''}`}
              </button>
            </form>
          )}
        </div>
      </div>
    </section>
  );
}
