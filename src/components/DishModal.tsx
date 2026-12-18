import { AnimatePresence, motion } from 'framer-motion';
import { Flame, Heart, Minus, Plus, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import type { CartItem, CartSelection, Dish } from '../types';
import { DishVisual } from './DishVisual';

interface DishModalProps {
  dish: Dish | null;
  currency: string;
  isFavorite: boolean;
  onToggleFavorite: (dishId: string) => void;
  onClose: () => void;
  onAddToCart: (item: CartItem) => void;
}

const SPICE_LABELS = ['Mild', 'Gentle warmth', 'Medium spice', 'Bold Sichuan heat'];

export function DishModal({
  dish,
  currency,
  isFavorite,
  onToggleFavorite,
  onClose,
  onAddToCart,
}: DishModalProps) {
  const [quantity, setQuantity] = useState(1);
  const [note, setNote] = useState('');
  const [selectedMap, setSelectedMap] = useState<Record<string, string[]>>({});

  useEffect(() => {
    if (!dish) return;
    setQuantity(1);
    setNote('');
    const defaults: Record<string, string[]> = {};
    for (const group of dish.optionGroups) {
      if (group.required && !group.multi && group.options.length > 0) {
        defaults[group.id] = [group.options[0].id];
      } else {
        defaults[group.id] = [];
      }
    }
    setSelectedMap(defaults);
  }, [dish]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    if (dish) {
      window.addEventListener('keydown', onKey);
    }
    return () => window.removeEventListener('keydown', onKey);
  }, [dish, onClose]);

  const selections: CartSelection[] = [];
  if (dish) {
    for (const group of dish.optionGroups) {
      const pickedIds = selectedMap[group.id] ?? [];
      for (const optId of pickedIds) {
        const opt = group.options.find((o) => o.id === optId);
        if (opt) {
          selections.push({
            groupId: group.id,
            groupName: group.name,
            optionId: opt.id,
            label: opt.label,
            priceDelta: opt.priceDelta,
          });
        }
      }
    }
  }

  const extra = selections.reduce((sum, s) => sum + s.priceDelta, 0);
  const unitPrice = dish ? dish.price + extra : 0;
  const lineTotal = unitPrice * quantity;

  const toggleOption = (groupId: string, optionId: string, multi?: boolean) => {
    setSelectedMap((prev) => {
      const current = prev[groupId] ?? [];
      if (multi) {
        return {
          ...prev,
          [groupId]: current.includes(optionId)
            ? current.filter((id) => id !== optionId)
            : [...current, optionId],
        };
      }
      return { ...prev, [groupId]: [optionId] };
    });
  };

  const handleAdd = () => {
    if (!dish || !dish.available) return;
    const keyParts = selections
      .map((s) => `${s.groupId}:${s.optionId}`)
      .sort()
      .join('|');
    onAddToCart({
      cartKey: `${dish.id}__${keyParts}__${note.trim()}`,
      dishId: dish.id,
      name: dish.name,
      chineseName: dish.chineseName,
      image: dish.image,
      visualTone: dish.visualTone,
      basePrice: dish.price,
      unitPrice,
      quantity,
      selections,
      note: note.trim() || undefined,
    });
    onClose();
  };

  return (
    <AnimatePresence>
      {dish && (
        <motion.div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 md:p-8"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.2 }}
        >
          <div
            className="absolute inset-0 bg-black/65 backdrop-blur-sm"
            onClick={onClose}
            aria-hidden="true"
          />
          <motion.div
            role="dialog"
            aria-modal="true"
            aria-labelledby="dish-modal-title"
            className="relative z-10 grid w-full max-w-5xl max-h-[90vh] overflow-y-auto grid-cols-1 lg:grid-cols-12 rounded-[36px] border border-[var(--border)] bg-[var(--surface)] text-[var(--text)] elevated-float theme-transition"
            initial={{ opacity: 0, y: 20, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 12, scale: 0.98 }}
            transition={{ duration: 0.28, ease: [0.16, 1, 0.3, 1] }}
          >
            <button
              type="button"
              onClick={onClose}
              aria-label="Close dish details"
              className="absolute right-4 top-4 z-20 flex h-10 w-10 items-center justify-center rounded-full border border-[var(--border)] bg-[var(--surface)]/92 text-[var(--text)] hover:bg-[var(--surface-alt)] transition-colors cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>

            <div className="lg:col-span-6 lg:sticky lg:top-0">
              <DishVisual dish={dish} aspectClass="aspect-[4/3] lg:aspect-auto lg:h-full min-h-[280px]" />
            </div>

            <div className="lg:col-span-6 flex flex-col justify-between p-6 md:p-9 gap-6">
              <div className="space-y-5">
                <div className="flex items-start justify-between gap-4 pr-10">
                  <div>
                    <div className="flex flex-wrap items-center gap-2 text-xs text-[var(--muted)] mb-2">
                      <span>{dish.category}</span>
                      <span aria-hidden="true">·</span>
                      <span>{dish.prepMinutes} min</span>
                      {dish.chefSpecial && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="text-[var(--accent)]">Chef Signature</span>
                        </>
                      )}
                      {dish.seasonal && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span>Seasonal</span>
                        </>
                      )}
                    </div>
                    <h2 id="dish-modal-title" className="text-3xl md:text-4xl font-medium leading-tight tracking-tight">
                      {dish.name}
                    </h2>
                    <p className="mt-1 text-base text-[var(--muted)] font-display italic">
                      {dish.chineseName}
                    </p>
                  </div>
                </div>

                <div className="flex items-center justify-between border-y border-[var(--border)] py-3">
                  <div className="flex items-baseline gap-2.5">
                    <span className="font-mono-num text-2xl font-medium">
                      {currency}{dish.price.toFixed(2)}
                    </span>
                    {dish.compareAtPrice && (
                      <span className="font-mono-num text-sm line-through text-[var(--muted)]">
                        {currency}{dish.compareAtPrice.toFixed(2)}
                      </span>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() => onToggleFavorite(dish.id)}
                    className="inline-flex items-center gap-1.5 text-xs font-medium text-[var(--muted)] hover:text-[var(--accent)] transition-colors cursor-pointer whitespace-nowrap"
                  >
                    <Heart
                      className="h-4 w-4"
                      fill={isFavorite ? 'currentColor' : 'none'}
                      style={isFavorite ? { color: 'var(--accent)' } : undefined}
                    />
                    <span>{isFavorite ? 'Saved' : 'Save dish'}</span>
                  </button>
                </div>

                <p className="text-sm leading-relaxed text-[var(--muted)]">
                  {dish.description}
                </p>

                <div className="space-y-2 text-xs text-[var(--muted)]">
                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                    <span className="text-[var(--text)] font-medium">Spice:</span>
                    <span className="inline-flex items-center gap-1">
                      {dish.spiceLevel > 0 && (
                        <Flame className="h-3.5 w-3.5 text-[var(--accent)]" aria-hidden="true" />
                      )}
                      {SPICE_LABELS[dish.spiceLevel]}
                    </span>
                    {dish.dietary.length > 0 && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span>{dish.dietary.join(' · ')}</span>
                      </>
                    )}
                  </div>
                  <div>
                    <span className="text-[var(--text)] font-medium">Key ingredients: </span>
                    <span>{dish.ingredients.join(', ')}</span>
                  </div>
                </div>

                {dish.optionGroups.map((group) => (
                  <div key={group.id} className="space-y-2.5 pt-2 border-t border-[var(--border)]">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-semibold text-[var(--text)]">{group.name}</span>
                      <span className="text-[var(--muted)]">
                        {group.multi ? 'Optional · Choose any' : group.required ? 'Required' : 'Optional'}
                      </span>
                    </div>
                    <div className="grid grid-cols-1 gap-2">
                      {group.options.map((opt) => {
                        const checked = (selectedMap[group.id] ?? []).includes(opt.id);
                        return (
                          <button
                            key={opt.id}
                            type="button"
                            onClick={() => toggleOption(group.id, opt.id, group.multi)}
                            className={`flex items-center justify-between rounded-[18px] px-4 py-2.5 border text-left text-xs transition-colors cursor-pointer ${
                              checked
                                ? 'border-[var(--accent)] bg-[var(--surface-alt)] text-[var(--text)]'
                                : 'border-[var(--border)] text-[var(--muted)] hover:text-[var(--text)]'
                            }`}
                          >
                            <span className="font-medium">{opt.label}</span>
                            <span className="font-mono-num">
                              {opt.priceDelta > 0 ? `+${currency}${opt.priceDelta.toFixed(2)}` : 'Included'}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                ))}

                <div className="space-y-2 pt-2 border-t border-[var(--border)]">
                  <label htmlFor="dish-kitchen-note" className="block text-xs font-semibold text-[var(--text)]">
                    Kitchen preference
                  </label>
                  <textarea
                    id="dish-kitchen-note"
                    rows={2}
                    value={note}
                    onChange={(e) => setNote(e.target.value)}
                    placeholder="Allergies, reduced sauce, or pacing notes..."
                    className="w-full rounded-[18px] border border-[var(--border)] bg-[var(--bg)] px-3.5 py-2.5 text-xs text-[var(--text)] placeholder:text-[var(--muted)]/70 focus:border-[var(--accent)] outline-none resize-none"
                  />
                </div>
              </div>

              <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 pt-4 border-t border-[var(--border)]">
                <div className="inline-flex items-center justify-between rounded-full border border-[var(--border)] bg-[var(--bg)] px-2 h-11">
                  <button
                    type="button"
                    aria-label="Decrease quantity"
                    onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                    className="p-2 text-[var(--text)] hover:text-[var(--accent)] cursor-pointer"
                  >
                    <Minus className="h-3.5 w-3.5" />
                  </button>
                  <span className="font-mono-num text-sm w-8 text-center">{quantity}</span>
                  <button
                    type="button"
                    aria-label="Increase quantity"
                    onClick={() => setQuantity((q) => Math.min(20, q + 1))}
                    className="p-2 text-[var(--text)] hover:text-[var(--accent)] cursor-pointer"
                  >
                    <Plus className="h-3.5 w-3.5" />
                  </button>
                </div>

                <button
                  type="button"
                  disabled={!dish.available}
                  onClick={handleAdd}
                  className="flex-1 h-11 px-6 rounded-full bg-[var(--cta)] text-[var(--cta-text)] hover:bg-[var(--cta-hover)] disabled:opacity-50 text-xs font-semibold tracking-wide transition-colors cursor-pointer whitespace-nowrap"
                >
                  {dish.available
                    ? `Add to Bag · ${currency}${lineTotal.toFixed(2)}`
                    : 'Currently Unavailable'}
                </button>
              </div>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
