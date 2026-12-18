import { AnimatePresence, motion } from 'framer-motion';
import {
  ArrowRight,
  CheckCircle2,
  ChevronDown,
  Clock,
  Copy,
  Eye,
  Flame,
  Heart,
  Plus,
  Star,
  Users,
} from 'lucide-react';
import { useState } from 'react';
import type { Coupon, Dish } from '../../types';
import { DishVisual } from '../DishVisual';

const SPICE_NAMES = ['Mild', 'Gentle', 'Medium', 'Bold'];

function isVegDish(dish: Dish): boolean {
  return dish.dietary.includes('Vegan') || dish.dietary.includes('Vegetarian');
}

function getDiscountPercent(dish: Dish): number | null {
  if (!dish.compareAtPrice || dish.compareAtPrice <= dish.price) return null;
  return Math.round(((dish.compareAtPrice - dish.price) / dish.compareAtPrice) * 100);
}

/* =========================================================
   1. SIGNATURE FOOD CARD (Informative, overlapping badges, expandable notes)
   ========================================================= */
interface DishCardProps {
  dish: Dish;
  currency: string;
  isFavorite: boolean;
  onToggleFavorite: (id: string) => void;
  onSelect: (dish: Dish) => void;
  onQuickAdd: (dish: Dish) => void;
  shapeClass?: string;
}

export function SignatureFoodCard({
  dish,
  currency,
  isFavorite,
  onToggleFavorite,
  onSelect,
  onQuickAdd,
  shapeClass = 'shape-organic-c',
}: DishCardProps) {
  const [expanded, setExpanded] = useState(false);
  const discountPct = getDiscountPercent(dish);
  const veg = isVegDish(dish);

  return (
    <article className="group rounded-[34px] border border-[var(--border)] bg-[var(--surface)] p-4 flex flex-col justify-between transition-all duration-300 hover:-translate-y-1 hover:shadow-[var(--soft-shadow)] theme-transition">
      <div>
        <div className="relative">
          <button
            type="button"
            onClick={() => onSelect(dish)}
            className={`block w-full ${shapeClass} overflow-hidden border border-[var(--border)] cursor-pointer`}
          >
            <DishVisual dish={dish} aspectClass="aspect-[4/3.1]" />
          </button>

          {/* Overlapping circular discount seal */}
          {discountPct && (
            <div className="absolute -top-2 -left-2 flex h-12 w-12 flex-col items-center justify-center rounded-full bg-[var(--accent)] text-white elevated-float font-mono-num leading-none">
              <span className="text-[11px] font-bold">-{discountPct}%</span>
              <span className="text-[8px] opacity-90">OFF</span>
            </div>
          )}

          {/* Overlapping circular rating seal */}
          {dish.rating && (
            <div className="absolute top-3 right-3 flex items-center gap-1 rounded-full bg-[var(--surface)]/95 border border-[var(--border)] px-2.5 py-1 text-[11px] font-mono-num font-semibold shadow-sm backdrop-blur-sm">
              <Star className="h-3 w-3 text-[var(--accent)]" fill="currentColor" />
              <span>{dish.rating.toFixed(1)}</span>
              {dish.reviewCount && (
                <span className="text-[var(--muted)] font-normal">({dish.reviewCount})</span>
              )}
            </div>
          )}

          {/* Floating circular action cluster */}
          <div className="absolute bottom-3 left-3 flex items-center gap-2">
            <button
              type="button"
              onClick={() => onToggleFavorite(dish.id)}
              aria-label={isFavorite ? 'Remove from saved' : 'Save dish'}
              className="flex h-9 w-9 items-center justify-center rounded-full bg-[var(--surface)]/92 border border-[var(--border)] hover:text-[var(--accent)] transition-colors cursor-pointer backdrop-blur-sm"
            >
              <Heart
                className="h-3.5 w-3.5"
                fill={isFavorite ? 'currentColor' : 'none'}
                style={isFavorite ? { color: 'var(--accent)' } : undefined}
              />
            </button>
            <button
              type="button"
              onClick={() => onSelect(dish)}
              aria-label={`Quick view ${dish.name}`}
              className="flex h-9 w-9 items-center justify-center rounded-full bg-[var(--surface)]/92 border border-[var(--border)] hover:text-[var(--accent)] transition-colors cursor-pointer backdrop-blur-sm"
            >
              <Eye className="h-3.5 w-3.5" />
            </button>
          </div>

          {/* Floating circular quick-add */}
          <button
            type="button"
            disabled={!dish.available}
            onClick={() => (dish.optionGroups.length > 0 ? onSelect(dish) : onQuickAdd(dish))}
            aria-label={`Add ${dish.name} to bag`}
            className="absolute bottom-3 right-3 flex h-11 w-11 items-center justify-center rounded-full bg-[var(--cta)] text-[var(--cta-text)] hover:bg-[var(--cta-hover)] hover:scale-105 active:scale-95 disabled:opacity-40 transition-all cursor-pointer elevated-float"
          >
            <Plus className="h-4.5 w-4.5" />
          </button>
        </div>

        {/* Informative body */}
        <div className="pt-4 px-1 space-y-2">
          <div className="flex items-center justify-between gap-2 text-[11px] text-[var(--muted)]">
            <span className="inline-flex items-center gap-1.5 truncate">
              <span
                className={`inline-block h-2 w-2 rounded-full shrink-0 ${
                  veg ? 'bg-emerald-600' : 'bg-[var(--accent)]'
                }`}
                title={veg ? 'Vegetarian / Plant-forward' : 'Contains meat or seafood'}
              />
              <span className="truncate">{dish.category}</span>
              <span aria-hidden="true">·</span>
              <span className="inline-flex items-center gap-0.5 whitespace-nowrap">
                <Clock className="h-3 w-3" /> {dish.prepMinutes}m
              </span>
            </span>
            {dish.popular && <span className="text-[var(--accent)] font-medium shrink-0">Popular</span>}
          </div>

          <h3 className="text-2xl font-medium leading-snug">
            <button
              type="button"
              onClick={() => onSelect(dish)}
              className="text-left hover:text-[var(--accent)] transition-colors cursor-pointer"
            >
              {dish.name}
            </button>
          </h3>

          <p className="text-xs text-[var(--muted)] line-clamp-2 leading-relaxed">{dish.description}</p>

          {/* Price + spice + dietary row */}
          <div className="flex items-center justify-between pt-1">
            <div className="flex items-baseline gap-2">
              <span className="font-mono-num text-base font-semibold">
                {currency}{dish.price.toFixed(2)}
              </span>
              {dish.compareAtPrice && (
                <span className="font-mono-num text-xs line-through text-[var(--muted)]">
                  {currency}{dish.compareAtPrice.toFixed(2)}
                </span>
              )}
            </div>
            <span className="inline-flex items-center gap-1 text-[11px] text-[var(--muted)]">
              <Flame className={`h-3 w-3 ${dish.spiceLevel > 0 ? 'text-[var(--accent)]' : 'opacity-40'}`} />
              <span>{SPICE_NAMES[dish.spiceLevel]}</span>
            </span>
          </div>

          {/* Expandable secondary notes */}
          <button
            type="button"
            onClick={() => setExpanded((v) => !v)}
            className="inline-flex items-center gap-1 text-[11px] font-medium text-[var(--muted)] hover:text-[var(--text)] pt-1 cursor-pointer"
          >
            <span>{expanded ? 'Hide kitchen notes' : 'Ingredients & tasting notes'}</span>
            <ChevronDown className={`h-3 w-3 transition-transform ${expanded ? 'rotate-180' : ''}`} />
          </button>

          <AnimatePresence initial={false}>
            {expanded && (
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                className="rounded-[20px] bg-[var(--surface-alt)] p-3 text-[11px] text-[var(--muted)] space-y-1.5"
              >
                {dish.flavorProfile && (
                  <p>
                    <strong className="text-[var(--text)]">Profile:</strong> {dish.flavorProfile}
                  </p>
                )}
                <p>
                  <strong className="text-[var(--text)]">Key ingredients:</strong> {dish.ingredients.join(', ')}
                </p>
                {dish.dietary.length > 0 && (
                  <p>
                    <strong className="text-[var(--text)]">Dietary:</strong> {dish.dietary.join(' · ')}
                  </p>
                )}
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>
    </article>
  );
}

/* =========================================================
   2. EDITORIAL FEATURED FOOD CARD (Asymmetric, concentric halo, full technique)
   ========================================================= */
export function EditorialFoodCard({
  dish,
  currency,
  reverse = false,
  onSelect,
  onQuickAdd,
}: {
  dish: Dish;
  currency: string;
  reverse?: boolean;
  onSelect: (dish: Dish) => void;
  onQuickAdd: (dish: Dish) => void;
}) {
  const discountPct = getDiscountPercent(dish);
  return (
    <motion.article
      initial={{ opacity: 0, y: 22 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.2 }}
      transition={{ duration: 0.6 }}
      className="rounded-[44px] border border-[var(--border)] bg-[var(--surface)] p-6 md:p-10 grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-center elevated-float theme-transition overflow-hidden"
    >
      {/* Layered Circular Dish Composition with Concentric Halo */}
      <div
        className={`lg:col-span-5 relative flex items-center justify-center py-6 ${
          reverse ? 'lg:order-2' : ''
        }`}
      >
        <div
          className="absolute h-72 w-72 sm:h-84 sm:w-84 rounded-full border border-[var(--border)]"
          aria-hidden="true"
        />
        <div
          className="absolute h-64 w-64 sm:h-74 sm:w-74 rounded-full border border-dashed border-[var(--accent)]/40"
          aria-hidden="true"
        />
        <button
          type="button"
          onClick={() => onSelect(dish)}
          className="relative z-10 h-56 w-56 sm:h-64 sm:w-64 rounded-full overflow-hidden border-4 border-[var(--surface)] elevated-float cursor-pointer group"
        >
          <DishVisual dish={dish} aspectClass="aspect-square" showCaption={false} />
        </button>

        {/* Circular price & discount badges */}
        <div className="absolute z-20 bottom-5 right-4 sm:right-10 flex flex-col items-center justify-center h-20 w-20 rounded-full bg-[var(--cta)] text-[var(--cta-text)] elevated-float font-mono-num">
          <span className="text-sm font-semibold">{currency}{dish.price.toFixed(0)}</span>
          {discountPct && <span className="text-[10px] opacity-85">Save {discountPct}%</span>}
        </div>
      </div>

      {/* Editorial Narrative */}
      <div className={`lg:col-span-7 space-y-5 ${reverse ? 'lg:order-1' : ''}`}>
        <div className="flex flex-wrap items-center gap-2 text-xs text-[var(--muted)]">
          <span className="text-[var(--accent)] font-semibold">Chef Recommendation</span>
          <span aria-hidden="true">·</span>
          <span>{dish.chineseName}</span>
          {dish.rating && (
            <>
              <span aria-hidden="true">·</span>
              <span className="inline-flex items-center gap-1 font-mono-num text-[var(--text)]">
                <Star className="h-3.5 w-3.5 text-[var(--accent)]" fill="currentColor" />
                {dish.rating.toFixed(1)} ({dish.reviewCount ?? 90})
              </span>
            </>
          )}
        </div>

        <h3 className="text-3xl md:text-5xl font-medium leading-[1.06] tracking-tight">
          {dish.name}
        </h3>

        <p className="text-sm md:text-base text-[var(--muted)] leading-relaxed max-w-xl">
          {dish.description}
        </p>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 border-y border-[var(--border)] py-4 text-xs">
          <div>
            <p className="text-[var(--muted)]">Technique</p>
            <p className="font-medium text-[var(--text)] mt-0.5">
              {dish.technique ?? `${dish.prepMinutes}-minute courtyard preparation`}
            </p>
          </div>
          <div>
            <p className="text-[var(--muted)]">Flavor profile</p>
            <p className="font-medium text-[var(--text)] mt-0.5">
              {dish.flavorProfile ?? 'Balanced · Aromatic · Savory'}
            </p>
          </div>
        </div>

        <p className="text-xs text-[var(--muted)]">
          <span className="text-[var(--text)] font-medium">Main ingredients: </span>
          {dish.ingredients.join(' · ')}
        </p>

        <div className="flex flex-wrap items-center gap-3 pt-1">
          <button
            type="button"
            onClick={() => onQuickAdd(dish)}
            className="inline-flex items-center gap-2 rounded-full bg-[var(--cta)] text-[var(--cta-text)] hover:bg-[var(--cta-hover)] px-6 py-3 text-xs font-semibold cursor-pointer"
          >
            <Plus className="h-4 w-4" />
            <span>Add to bag · {currency}{dish.price.toFixed(2)}</span>
          </button>
          <button
            type="button"
            onClick={() => onSelect(dish)}
            className="inline-flex items-center gap-1.5 rounded-full border border-[var(--border)] px-5 py-3 text-xs font-semibold hover:bg-[var(--surface-alt)] cursor-pointer"
          >
            <span>View dish details</span>
            <ArrowRight className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>
    </motion.article>
  );
}

/* =========================================================
   3. CIRCULAR FOOD CARD (Porcelain plate portrait + floating ring)
   ========================================================= */
export function CircularFoodCard({
  dish,
  currency,
  isFavorite,
  onToggleFavorite,
  onSelect,
  onQuickAdd,
}: Omit<DishCardProps, 'shapeClass'>) {
  return (
    <article className="group flex flex-col items-center text-center rounded-[36px] border border-[var(--border)] bg-[var(--bg)]/80 p-6 hover:bg-[var(--surface)] transition-all">
      <div className="relative p-2.5 rounded-full border border-dashed border-[var(--border)] group-hover:border-[var(--accent)] transition-colors">
        <button
          type="button"
          onClick={() => onSelect(dish)}
          className="block h-44 w-44 rounded-full overflow-hidden border border-[var(--border)] cursor-pointer"
        >
          <DishVisual dish={dish} aspectClass="aspect-square" showCaption={false} />
        </button>

        <button
          type="button"
          onClick={() => onToggleFavorite(dish.id)}
          aria-label="Save dish"
          className="absolute top-2 left-2 flex h-8 w-8 items-center justify-center rounded-full bg-[var(--surface)] border border-[var(--border)] hover:text-[var(--accent)] cursor-pointer"
        >
          <Heart
            className="h-3.5 w-3.5"
            fill={isFavorite ? 'currentColor' : 'none'}
            style={isFavorite ? { color: 'var(--accent)' } : undefined}
          />
        </button>

        <span className="font-mono-num absolute top-2 right-1 rounded-full bg-[var(--surface)] border border-[var(--border)] px-2.5 py-1 text-[11px] font-semibold">
          {currency}{dish.price.toFixed(0)}
        </span>

        <button
          type="button"
          disabled={!dish.available}
          onClick={() => (dish.optionGroups.length > 0 ? onSelect(dish) : onQuickAdd(dish))}
          aria-label={`Add ${dish.name}`}
          className="absolute bottom-1 right-2 flex h-10 w-10 items-center justify-center rounded-full bg-[var(--cta)] text-[var(--cta-text)] hover:scale-105 transition-transform cursor-pointer elevated-float disabled:opacity-40"
        >
          <Plus className="h-4 w-4" />
        </button>
      </div>

      <div className="mt-4 space-y-1 max-w-[230px]">
        <p className="text-[11px] text-[var(--muted)]">
          {dish.chineseName} · {dish.prepMinutes}m
        </p>
        <h3 className="font-display text-2xl font-medium leading-tight">
          <button type="button" onClick={() => onSelect(dish)} className="hover:text-[var(--accent)] cursor-pointer">
            {dish.name}
          </button>
        </h3>
        <p className="text-xs text-[var(--muted)] line-clamp-2">{dish.description}</p>
      </div>
    </article>
  );
}

/* =========================================================
   4. COMPACT MENU CARD (Efficient horizontal rounded card)
   ========================================================= */
export function CompactMenuCard({
  dish,
  currency,
  isFavorite,
  onToggleFavorite,
  onSelect,
  onQuickAdd,
}: Omit<DishCardProps, 'shapeClass'>) {
  const veg = isVegDish(dish);
  return (
    <article className="group rounded-[28px] border border-[var(--border)] bg-[var(--surface)] p-3.5 flex items-center gap-4 hover:border-[var(--accent)]/60 transition-colors">
      <button
        type="button"
        onClick={() => onSelect(dish)}
        className="shrink-0 h-22 w-22 rounded-full overflow-hidden border border-[var(--border)] cursor-pointer"
      >
        <DishVisual dish={dish} aspectClass="aspect-square" showCaption={false} />
      </button>

      <div className="min-w-0 flex-1 space-y-1">
        <div className="flex items-center justify-between gap-2 text-[10px] text-[var(--muted)]">
          <span className="inline-flex items-center gap-1.5 truncate">
            <span
              className={`h-2 w-2 rounded-full shrink-0 ${veg ? 'bg-emerald-600' : 'bg-[var(--accent)]'}`}
            />
            <span>{veg ? 'Vegetarian' : 'House Protein'}</span>
            <span aria-hidden="true">·</span>
            <span>{dish.prepMinutes}m</span>
          </span>
          <button
            type="button"
            onClick={() => onToggleFavorite(dish.id)}
            aria-label="Save dish"
            className="hover:text-[var(--accent)] cursor-pointer shrink-0"
          >
            <Heart
              className="h-3.5 w-3.5"
              fill={isFavorite ? 'currentColor' : 'none'}
              style={isFavorite ? { color: 'var(--accent)' } : undefined}
            />
          </button>
        </div>

        <h3 className="font-display text-lg font-semibold leading-tight truncate">
          <button type="button" onClick={() => onSelect(dish)} className="hover:text-[var(--accent)] cursor-pointer">
            {dish.name}
          </button>
        </h3>
        <p className="text-[11px] text-[var(--muted)] line-clamp-1">{dish.description}</p>

        <div className="flex items-center justify-between pt-1">
          <div className="flex items-center gap-2">
            <span className="font-mono-num text-xs font-semibold">
              {currency}{dish.price.toFixed(2)}
            </span>
            {dish.spiceLevel > 0 && (
              <span className="inline-flex items-center gap-0.5 text-[10px] text-[var(--muted)]">
                <Flame className="h-3 w-3 text-[var(--accent)]" />
                {SPICE_NAMES[dish.spiceLevel]}
              </span>
            )}
            {!dish.available && <span className="text-[10px] text-[var(--badge-danger)]">Sold out</span>}
          </div>

          <button
            type="button"
            disabled={!dish.available}
            onClick={() => (dish.optionGroups.length > 0 ? onSelect(dish) : onQuickAdd(dish))}
            aria-label={`Add ${dish.name}`}
            className="flex h-8 w-8 items-center justify-center rounded-full bg-[var(--cta)] text-[var(--cta-text)] hover:scale-105 disabled:opacity-40 transition-transform cursor-pointer"
          >
            <Plus className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>
    </article>
  );
}

/* =========================================================
   5. PROMOTIONAL CARD (Concentric circles, discount medallion, terms)
   ========================================================= */
export function PromotionalCard({
  coupon,
  currency,
  copied,
  onCopy,
  onApplyJump,
}: {
  coupon: Coupon;
  currency: string;
  copied: boolean;
  onCopy: (code: string) => void;
  onApplyJump: () => void;
}) {
  const [showTerms, setShowTerms] = useState(false);
  return (
    <article className="relative overflow-hidden rounded-[36px] border border-[var(--border)] bg-[var(--surface)] p-6 md:p-7 flex flex-col justify-between gap-5 elevated-float">
      {/* Subtle oversized concentric corner circles */}
      <div
        className="pointer-events-none absolute -top-12 -right-12 h-40 w-40 rounded-full border border-[var(--accent)]/20"
        aria-hidden="true"
      />
      <div
        className="pointer-events-none absolute -top-6 -right-6 h-28 w-28 rounded-full bg-[var(--surface-alt)]"
        aria-hidden="true"
      />

      <div className="relative z-10 flex items-start justify-between gap-4">
        <div className="space-y-1.5">
          <p className="text-[11px] text-[var(--muted)]">Valid until {coupon.expiresAt}</p>
          <h3 className="font-display text-2xl md:text-3xl font-medium leading-tight">{coupon.title}</h3>
        </div>
        <div className="flex h-16 w-16 shrink-0 flex-col items-center justify-center rounded-full bg-[var(--cta)] text-[var(--cta-text)] font-mono-num leading-none text-center">
          <span className="text-sm font-bold">
            {coupon.type === 'percent' ? `${coupon.value}%` : `${currency}${coupon.value}`}
          </span>
          <span className="text-[9px] mt-0.5 opacity-90">OFF</span>
        </div>
      </div>

      <p className="relative z-10 text-xs text-[var(--muted)] leading-relaxed">{coupon.description}</p>

      <div className="relative z-10 space-y-3">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => onCopy(coupon.code)}
            className="flex-1 inline-flex items-center justify-between rounded-full border border-dashed border-[var(--accent)] px-4 py-2 text-xs font-mono-num font-semibold text-[var(--accent)] hover:bg-[var(--surface-alt)] cursor-pointer"
          >
            <span>{copied ? 'Copied to clipboard' : coupon.code}</span>
            <Copy className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={onApplyJump}
            className="rounded-full bg-[var(--surface-alt)] hover:bg-[var(--cta)] hover:text-[var(--cta-text)] px-4 py-2 text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap"
          >
            Order
          </button>
        </div>

        <button
          type="button"
          onClick={() => setShowTerms((v) => !v)}
          className="text-[11px] text-[var(--muted)] underline underline-offset-4 cursor-pointer"
        >
          {showTerms ? 'Hide terms' : 'Terms & eligibility'}
        </button>
        {showTerms && (
          <p className="text-[11px] text-[var(--muted)] leading-relaxed">
            Minimum order {currency}{coupon.minOrder.toFixed(0)} required.
            {coupon.maxDiscount ? ` Maximum reduction ${currency}${coupon.maxDiscount}.` : ''} Valid across all
            online pickup and delivery categories.
          </p>
        )}
      </div>
    </article>
  );
}

/* =========================================================
   6. RESTAURANT EXPERIENCE CARD
   ========================================================= */
export interface ExperienceItem {
  id: string;
  title: string;
  chinese: string;
  detail: string;
  capacity: string;
  image: string;
  actionLabel: string;
  target: 'reservations' | 'menu';
}

export function ExperienceCard({
  item,
  shape,
  onAction,
}: {
  item: ExperienceItem;
  shape: 'ellipse' | 'circle' | 'organic';
  onAction: (target: 'reservations' | 'menu') => void;
}) {
  const radius =
    shape === 'ellipse' ? 'rounded-full' : shape === 'circle' ? 'rounded-full aspect-square' : 'shape-organic-a';

  return (
    <article className="group rounded-[34px] border border-[var(--border)] bg-[var(--surface)] p-5 flex flex-col justify-between gap-4 hover:-translate-y-1 transition-transform">
      <div className="space-y-4">
        <div
          className={`overflow-hidden border border-[var(--border)] mx-auto ${
            shape === 'circle' ? 'w-44 h-44 rounded-full' : `w-full aspect-[4/3] ${radius}`
          }`}
        >
          <img
            src={item.image}
            alt={item.title}
            referrerPolicy="no-referrer"
            className="h-full w-full object-cover themed-photo group-hover:scale-105 transition-transform duration-700"
          />
        </div>
        <div className="space-y-1.5 text-center sm:text-left">
          <div className="flex items-center justify-center sm:justify-between gap-2 text-[11px] text-[var(--muted)]">
            <span>{item.chinese}</span>
            <span className="inline-flex items-center gap-1 font-mono-num">
              <Users className="h-3 w-3" /> {item.capacity}
            </span>
          </div>
          <h3 className="font-display text-2xl font-medium">{item.title}</h3>
          <p className="text-xs text-[var(--muted)] leading-relaxed">{item.detail}</p>
        </div>
      </div>
      <button
        type="button"
        onClick={() => onAction(item.target)}
        className="w-full inline-flex items-center justify-between rounded-full border border-[var(--border)] px-4 py-2.5 text-xs font-semibold hover:bg-[var(--cta)] hover:text-[var(--cta-text)] hover:border-[var(--cta)] transition-colors cursor-pointer"
      >
        <span>{item.actionLabel}</span>
        <ArrowRight className="h-3.5 w-3.5" />
      </button>
    </article>
  );
}

/* =========================================================
   7. CHEF PROFILE CARD (Circular portrait + expandable bio)
   ========================================================= */
export interface ChefInfo {
  id: string;
  name: string;
  title: string;
  experience: string;
  specialization: string;
  bio: string;
  fullBio: string;
  signatureDishId: string;
  signatureDishName: string;
  image?: string;
  initials: string;
}

export function ChefProfileCard({
  chef,
  featured = false,
  onSelectDish,
}: {
  chef: ChefInfo;
  featured?: boolean;
  onSelectDish: (dishId: string) => void;
}) {
  const [expanded, setExpanded] = useState(false);

  return (
    <article
      className={`rounded-[38px] border border-[var(--border)] bg-[var(--surface)] p-6 md:p-8 flex flex-col justify-between gap-5 ${
        featured ? 'lg:flex-row lg:items-center lg:gap-10 elevated-float' : ''
      }`}
    >
      <div className={`relative flex justify-center shrink-0 ${featured ? 'lg:w-72' : ''}`}>
        <div
          className={`p-2 rounded-full border border-dashed border-[var(--accent)]/45 ${
            featured ? 'h-64 w-64' : 'h-36 w-36'
          }`}
        >
          <div className="h-full w-full rounded-full overflow-hidden bg-[var(--surface-alt)] flex items-center justify-center">
            {chef.image ? (
              <img
                src={chef.image}
                alt={chef.name}
                referrerPolicy="no-referrer"
                className="h-full w-full object-cover object-top themed-photo"
              />
            ) : (
              <span className="font-display text-3xl text-[var(--primary)]">{chef.initials}</span>
            )}
          </div>
        </div>
        <span className="font-mono-num absolute bottom-1 right-4 rounded-full bg-[var(--cta)] text-[var(--cta-text)] px-3 py-1 text-[10px] font-semibold">
          {chef.experience}
        </span>
      </div>

      <div className="space-y-3 flex-1">
        <div>
          <p className="text-xs text-[var(--accent)] font-medium">{chef.title}</p>
          <h3 className={`font-display font-medium ${featured ? 'text-4xl' : 'text-2xl'}`}>
            {chef.name}
          </h3>
          <p className="text-xs text-[var(--muted)] mt-0.5">{chef.specialization}</p>
        </div>

        <p className="text-sm text-[var(--muted)] leading-relaxed">
          {expanded ? chef.fullBio : chef.bio}
        </p>

        <div className="flex flex-wrap items-center gap-2.5 pt-1">
          <button
            type="button"
            onClick={() => onSelectDish(chef.signatureDishId)}
            className="inline-flex items-center gap-1.5 rounded-full bg-[var(--surface-alt)] hover:bg-[var(--cta)] hover:text-[var(--cta-text)] px-4 py-2 text-xs font-semibold transition-colors cursor-pointer"
          >
            <span>Signature: {chef.signatureDishName}</span>
          </button>
          <button
            type="button"
            onClick={() => setExpanded((v) => !v)}
            className="rounded-full border border-[var(--border)] px-4 py-2 text-xs font-medium hover:bg-[var(--surface-alt)] cursor-pointer"
          >
            {expanded ? 'Show less' : 'Read full profile'}
          </button>
        </div>
      </div>
    </article>
  );
}

/* =========================================================
   8. CUSTOMER TESTIMONIAL CARD (Circular avatar, verified note, ordered dish link)
   ========================================================= */
export interface RichReview {
  id: string;
  author: string;
  initials: string;
  role: string;
  date: string;
  rating: number;
  verified: boolean;
  dishId: string;
  dishName: string;
  quote: string;
}

export function TestimonialCard({
  review,
  variantClass,
  onSelectDish,
}: {
  review: RichReview;
  variantClass: string;
  onSelectDish: (dishId: string) => void;
}) {
  return (
    <blockquote
      className={`${variantClass} border border-[var(--border)] bg-[var(--surface)] p-7 flex flex-col justify-between gap-5 elevated-float`}
    >
      <div className="space-y-4">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-[var(--surface-alt)] border border-[var(--border)] font-display text-lg font-semibold text-[var(--primary)]">
              {review.initials}
            </div>
            <div>
              <p className="text-sm font-semibold flex items-center gap-1.5">
                <span>{review.author}</span>
                {review.verified && (
                  <CheckCircle2 className="h-3.5 w-3.5 text-[var(--accent)]" aria-label="Verified guest" />
                )}
              </p>
              <p className="text-[11px] text-[var(--muted)]">{review.role}</p>
            </div>
          </div>

          <div className="inline-flex items-center gap-1 rounded-full bg-[var(--surface-alt)] px-2.5 py-1 font-mono-num text-xs font-semibold">
            <Star className="h-3 w-3 text-[var(--accent)]" fill="currentColor" />
            <span>{review.rating.toFixed(1)}</span>
          </div>
        </div>

        <p className="font-display text-xl italic leading-snug text-[var(--text)]">
          &ldquo;{review.quote}&rdquo;
        </p>
      </div>

      <footer className="flex items-center justify-between gap-2 border-t border-[var(--border)] pt-3 text-[11px] text-[var(--muted)]">
        <button
          type="button"
          onClick={() => onSelectDish(review.dishId)}
          className="underline underline-offset-4 hover:text-[var(--accent)] cursor-pointer truncate"
        >
          Ordered: {review.dishName}
        </button>
        <span className="shrink-0 font-mono-num">{review.date}</span>
      </footer>
    </blockquote>
  );
}
