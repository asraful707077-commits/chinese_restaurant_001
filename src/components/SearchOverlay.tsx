import { AnimatePresence, motion } from 'framer-motion';
import { ArrowUpRight, Plus, Search, X } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { COPY, type AppLang } from '../lib/i18n';
import type { Dish } from '../types';
import { DishVisual } from './DishVisual';

interface SearchOverlayProps {
  open: boolean;
  lang: AppLang;
  menu: Dish[];
  categories: string[];
  currency: string;
  onClose: () => void;
  onSelectDish: (dish: Dish) => void;
  onQuickAdd: (dish: Dish) => void;
  onJumpCategory: (category: string) => void;
}

const POPULAR_TERMS = ['Duck', 'Dumplings', 'Noodles', 'Wagyu', 'Sea Bass', 'Oolong', 'Vegan', 'Truffle'];

export function SearchOverlay({
  open,
  lang,
  menu,
  categories,
  currency,
  onClose,
  onSelectDish,
  onQuickAdd,
  onJumpCategory,
}: SearchOverlayProps) {
  const [query, setQuery] = useState('');
  const inputRef = useRef<HTMLInputElement>(null);
  const t = COPY[lang];

  useEffect(() => {
    if (!open) return;
    setQuery('');
    const timer = window.setTimeout(() => inputRef.current?.focus(), 120);
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener('keydown', onKey);
    };
  }, [open, onClose]);

  const results = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) {
      return menu.filter((d) => d.featured || d.popular).slice(0, 6);
    }
    return menu
      .filter((d) =>
        `${d.name} ${d.chineseName} ${d.category} ${d.description} ${d.ingredients.join(' ')} ${d.dietary.join(' ')}`
          .toLowerCase()
          .includes(q)
      )
      .slice(0, 8);
  }, [menu, query]);

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          className="fixed inset-0 z-[70] flex items-start justify-center p-4 pt-14 md:pt-20 overflow-y-auto"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.22 }}
        >
          <div
            className="fixed inset-0 bg-black/55 backdrop-blur-md"
            onClick={onClose}
            aria-hidden="true"
          />

          <motion.div
            role="dialog"
            aria-modal="true"
            aria-label={t.search.title}
            className="relative z-10 w-full max-w-4xl rounded-[36px] border border-[var(--border)] bg-[var(--surface)] text-[var(--text)] p-6 md:p-9 elevated-float theme-transition"
            initial={{ opacity: 0, y: -18, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -12, scale: 0.97 }}
            transition={{ duration: 0.3, ease: [0.16, 1, 0.3, 1] }}
          >
            {/* Top Search Input Capsule */}
            <div className="flex items-center gap-3">
              <div className="relative flex-1">
                <Search
                  className="absolute left-5 top-1/2 -translate-y-1/2 h-4.5 w-4.5 text-[var(--muted)] pointer-events-none"
                  aria-hidden="true"
                />
                <input
                  ref={inputRef}
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder={t.nav.searchPlaceholder}
                  className="w-full h-13 rounded-full border border-[var(--border)] bg-[var(--bg)] pl-13 pr-5 text-sm text-[var(--text)] placeholder:text-[var(--muted)]/80 outline-none focus:border-[var(--accent)] transition-colors"
                />
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="Close search"
                className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full border border-[var(--border)] bg-[var(--bg)] text-[var(--text)] hover:bg-[var(--surface-alt)] transition-colors cursor-pointer"
              >
                <X className="h-4.5 w-4.5" />
              </button>
            </div>

            {/* Popular search capsules */}
            <div className="mt-6 flex flex-wrap items-center gap-2">
              <span className="text-xs text-[var(--muted)] mr-1">{t.search.popularLabel}:</span>
              {POPULAR_TERMS.map((term) => (
                <button
                  key={term}
                  type="button"
                  onClick={() => setQuery(term)}
                  className={`rounded-full px-3.5 py-1.5 text-xs font-medium border transition-colors cursor-pointer ${
                    query.toLowerCase() === term.toLowerCase()
                      ? 'border-[var(--cta)] bg-[var(--cta)] text-[var(--cta-text)]'
                      : 'border-[var(--border)] bg-[var(--bg)] text-[var(--muted)] hover:text-[var(--text)] hover:border-[var(--accent)]'
                  }`}
                >
                  {term}
                </button>
              ))}
            </div>

            {/* Category shortcuts */}
            <div className="mt-6 pt-5 border-t border-[var(--border)]">
              <p className="text-xs text-[var(--muted)] mb-3">{t.search.categoriesLabel}</p>
              <div className="flex flex-wrap gap-2">
                {categories.slice(0, 8).map((cat) => (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => {
                      onClose();
                      onJumpCategory(cat);
                    }}
                    className="inline-flex items-center gap-1 rounded-full bg-[var(--surface-alt)] px-3.5 py-1.5 text-xs font-medium text-[var(--text)] hover:bg-[var(--cta)] hover:text-[var(--cta-text)] transition-colors cursor-pointer"
                  >
                    <span>{cat}</span>
                    <ArrowUpRight className="h-3 w-3" />
                  </button>
                ))}
              </div>
            </div>

            {/* Live Suggested / Filtered Dishes */}
            <div className="mt-7 pt-5 border-t border-[var(--border)]">
              <p className="text-xs text-[var(--muted)] mb-4">
                {query.trim() ? `${results.length} results` : t.search.suggestionsLabel}
              </p>

              {results.length === 0 ? (
                <div className="rounded-[24px] border border-[var(--border)] bg-[var(--bg)] py-10 text-center text-sm text-[var(--muted)]">
                  {t.search.noResults}
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  {results.map((dish) => (
                    <div
                      key={dish.id}
                      className="group flex items-center gap-4 rounded-[26px] border border-[var(--border)] bg-[var(--bg)]/70 p-2.5 pr-4 hover:bg-[var(--surface-alt)] transition-colors"
                    >
                      <button
                        type="button"
                        onClick={() => {
                          onClose();
                          onSelectDish(dish);
                        }}
                        className="shrink-0 h-16 w-16 rounded-full overflow-hidden border border-[var(--border)] cursor-pointer"
                      >
                        <DishVisual dish={dish} aspectClass="aspect-square" showCaption={false} />
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          onClose();
                          onSelectDish(dish);
                        }}
                        className="min-w-0 flex-1 text-left cursor-pointer"
                      >
                        <p className="text-sm font-semibold truncate group-hover:text-[var(--accent)] transition-colors">
                          {dish.name}
                        </p>
                        <p className="text-[11px] text-[var(--muted)] truncate mt-0.5">
                          {dish.category} · {dish.chineseName}
                        </p>
                        <p className="font-mono-num text-xs font-medium mt-1">
                          {currency}{dish.price.toFixed(2)}
                        </p>
                      </button>

                      <button
                        type="button"
                        disabled={!dish.available}
                        onClick={() => onQuickAdd(dish)}
                        aria-label={`${t.search.quickAdd} ${dish.name}`}
                        className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[var(--cta)] text-[var(--cta-text)] hover:bg-[var(--cta-hover)] disabled:opacity-40 transition-transform active:scale-95 cursor-pointer"
                      >
                        <Plus className="h-4 w-4" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
