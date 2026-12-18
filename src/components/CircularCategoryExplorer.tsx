import { motion } from 'framer-motion';
import type { Dish } from '../types';
import { DishVisual } from './DishVisual';

interface CircularCategoryExplorerProps {
  categories: string[];
  menu: Dish[];
  selectedCategory: string;
  onSelectCategory: (cat: string) => void;
}

const CATEGORY_NOTES: Record<string, string> = {
  All: 'Complete seasonal ledger',
  'Signature Starters': 'Chilled & crisp preludes',
  'Traditional Soups': 'Double-boiled broths',
  'Handmade Dumplings': '18-fold dawn pleats',
  'Wok-Fried Noodles': 'High-flame pulled wheat',
  'Signature Fried Rice': 'Wok-hei heirloom grain',
  'Chinese Chicken': 'Sand-ginger & crisp skin',
  'Premium Beef': 'Clay-pot & aged vinegar',
  'Seafood Selection': 'West Lake & coastal catch',
  'Vegetarian Collection': 'Stone tofu & wild fungi',
  "Chef's Signature": 'Flagship courtyard plates',
  Desserts: 'Osmanthus & black sesame',
  Beverages: 'Gongfu teas & highballs',
};

export function CircularCategoryExplorer({
  categories,
  menu,
  selectedCategory,
  onSelectCategory,
}: CircularCategoryExplorerProps) {
  const allList = ['All', ...categories];

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-4 md:gap-5 overflow-x-auto no-scrollbar py-4 px-1">
        {allList.map((cat, idx) => {
          const active = selectedCategory === cat;
          const matching = cat === 'All' ? menu : menu.filter((d) => d.category === cat);
          const sample = matching.find((d) => d.image) ?? matching[0] ?? menu[0];
          const sizeClass =
            idx % 3 === 0
              ? 'h-24 w-24 md:h-28 md:w-28'
              : idx % 3 === 1
              ? 'h-20 w-20 md:h-24 md:w-24'
              : 'h-22 w-22 md:h-26 md:w-26';

          return (
            <motion.button
              key={cat}
              type="button"
              onClick={() => onSelectCategory(cat)}
              whileHover={{ y: -4 }}
              transition={{ duration: 0.25 }}
              className="group shrink-0 flex flex-col items-center text-center gap-2.5 w-28 md:w-32 cursor-pointer"
            >
              {/* Outer concentric ring */}
              <div
                className={`relative p-1.5 rounded-full border-2 transition-all duration-300 ${
                  active
                    ? 'border-[var(--accent)] scale-105 elevated-float'
                    : 'border-[var(--border)] group-hover:border-[var(--accent)]/60'
                }`}
              >
                <div className={`${sizeClass} rounded-full overflow-hidden bg-[var(--surface-alt)]`}>
                  {sample && (
                    <DishVisual dish={sample} aspectClass="aspect-square" showCaption={false} />
                  )}
                </div>

                {/* Circular dish count badge */}
                <span
                  className={`font-mono-num absolute -bottom-1 -right-1 flex h-7 min-w-7 items-center justify-center rounded-full px-1 text-[10px] font-semibold border transition-colors ${
                    active
                      ? 'bg-[var(--cta)] text-[var(--cta-text)] border-[var(--cta)]'
                      : 'bg-[var(--surface)] text-[var(--text)] border-[var(--border)]'
                  }`}
                >
                  {matching.length}
                </span>
              </div>

              <div className="space-y-0.5 px-1">
                <p
                  className={`text-xs font-semibold leading-tight line-clamp-1 transition-colors ${
                    active ? 'text-[var(--accent)]' : 'text-[var(--text)]'
                  }`}
                >
                  {cat}
                </p>
                <p className="text-[10px] text-[var(--muted)] line-clamp-1">
                  {CATEGORY_NOTES[cat] ?? 'Seasonal chapter'}
                </p>
              </div>
            </motion.button>
          );
        })}
      </div>
    </div>
  );
}
