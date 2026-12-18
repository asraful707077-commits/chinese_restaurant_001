import { motion } from 'framer-motion';
import { useState } from 'react';

const IMG_DUMPLINGS = '/src/assets/images/dish_soup_dumplings_1797610728337.jpg';

interface Pillar {
  id: string;
  index: string;
  title: string;
  chinese: string;
  summary: string;
  detail: string;
  angleDeg: number;
}

const PILLARS: Pillar[] = [
  {
    id: 'steam',
    index: '01',
    title: 'Dawn Steam',
    chinese: '晨蒸',
    summary: 'Eighteen-fold translucency at 6 AM',
    detail: 'Each jade dumpling skin is hand-rolled with cold-pressed spinach juice every morning so the broth glows gently inside the bamboo basket.',
    angleDeg: -90,
  },
  {
    id: 'flame',
    index: '02',
    title: 'Wok-Hei Flame',
    chinese: '烈火',
    summary: 'Carbon-steel breath and smoke',
    detail: 'High-BTU seasoning imparts fleeting smoky aroma to hand-pulled noodles and heirloom egg fried rice without excess oil or heaviness.',
    angleDeg: -30,
  },
  {
    id: 'celadon',
    index: '03',
    title: 'Celadon Craft',
    chinese: '青瓷',
    summary: 'Wheel-thrown vessels made to hold warmth',
    detail: 'Our plates are glazed in muted Suzhou ash-jade to reflect morning mist, warm afternoon sun, and evening lantern candlelight.',
    angleDeg: 30,
  },
  {
    id: 'vinegar',
    index: '04',
    title: 'Aged Vinegars',
    chinese: '陳醋',
    summary: 'Ten-year Zhenjiang depth',
    detail: 'Small-barrel rice vinegars replace refined sugar in glazes, lending crisp acidity and dark mahogany shine to our braised short rib.',
    angleDeg: 90,
  },
  {
    id: 'tea',
    index: '05',
    title: 'Mountain Teas',
    chinese: '高山茶',
    summary: 'Single-origin Alishan & West Lake leaves',
    detail: 'Charcoal-roasted oolong and first-flush Longjing are both poured tableside in Yixing clay and infused directly into savory sauces.',
    angleDeg: 150,
  },
  {
    id: 'clock',
    index: '06',
    title: 'Four-Hour Shifts',
    chinese: '四時',
    summary: 'A menu moving with the sun',
    detail: 'From bright dim sum tea house mornings to late-night baijiu supper service, our kitchen adapts ingredients, light, and pacing.',
    angleDeg: 210,
  },
];

export function RadialPhilosophy() {
  const [activeId, setActiveId] = useState<string>(PILLARS[0].id);
  const active = PILLARS.find((p) => p.id === activeId) ?? PILLARS[0];

  return (
    <div className="space-y-10">
      {/* Desktop Concentric Radial Composition */}
      <div className="hidden lg:flex relative mx-auto h-[580px] w-full max-w-[920px] items-center justify-center">
        {/* Outer & inner concentric rings */}
        <div
          className="absolute h-[520px] w-[520px] rounded-full border border-[var(--border)] opacity-70"
          aria-hidden="true"
        />
        <div
          className="absolute h-[390px] w-[390px] rounded-full border border-dashed border-[var(--accent)]/40"
          aria-hidden="true"
        />
        <div
          className="absolute h-[290px] w-[290px] rounded-full border border-[var(--border)]"
          aria-hidden="true"
        />

        {/* Rotating subtle circular stamp text around central plate */}
        <motion.svg
          viewBox="0 0 320 320"
          className="absolute h-[324px] w-[324px] pointer-events-none opacity-65"
          animate={{ rotate: 360 }}
          transition={{ duration: 85, repeat: Infinity, ease: 'linear' }}
          aria-hidden="true"
        >
          <defs>
            <path
              id="philosophyRingPath"
              d="M 160, 160 m -138, 0 a 138,138 0 1,1 276,0 a 138,138 0 1,1 -276,0"
            />
          </defs>
          <text
            fill="var(--muted)"
            fontSize="10"
            letterSpacing="4.5"
            style={{ fontFamily: "'Manrope', sans-serif" }}
          >
            <textPath href="#philosophyRingPath" startOffset="0%">
              QĪNG SHĪ · 青石 · SIX PILLARS OF THE COURTYARD · EST. SOHO ·
            </textPath>
          </text>
        </motion.svg>

        {/* Central Circular Plate Image */}
        <div className="relative z-10 h-[236px] w-[236px] rounded-full overflow-hidden border-4 border-[var(--surface)] elevated-float">
          <img
            src={IMG_DUMPLINGS}
            alt="Handmade emerald jade soup dumplings"
            referrerPolicy="no-referrer"
            className="h-full w-full object-cover themed-photo"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/15 to-transparent flex flex-col items-center justify-end pb-5 px-4 text-center text-white">
            <span className="font-display text-2xl font-medium leading-none">{active.chinese}</span>
            <span className="text-[11px] text-white/85 mt-1">{active.title}</span>
          </div>
        </div>

        {/* Radial Node Buttons arranged around perimeter */}
        {PILLARS.map((pillar) => {
          const rad = (pillar.angleDeg * Math.PI) / 180;
          const radiusPx = 262;
          const x = Math.cos(rad) * radiusPx;
          const y = Math.sin(rad) * radiusPx;
          const isActive = pillar.id === activeId;
          return (
            <button
              key={pillar.id}
              type="button"
              onClick={() => setActiveId(pillar.id)}
              onMouseEnter={() => setActiveId(pillar.id)}
              style={{
                transform: `translate(${x}px, ${y}px)`,
              }}
              className={`absolute z-20 w-44 rounded-full border px-4 py-2.5 text-center transition-all duration-300 cursor-pointer ${
                isActive
                  ? 'bg-[var(--cta)] text-[var(--cta-text)] border-[var(--cta)] scale-105 elevated-float'
                  : 'bg-[var(--surface)] text-[var(--text)] border-[var(--border)] hover:border-[var(--accent)]'
              }`}
            >
              <span className={`font-mono-num text-[10px] mr-1.5 ${isActive ? 'opacity-80' : 'text-[var(--muted)]'}`}>
                {pillar.index}
              </span>
              <span className="text-xs font-semibold">{pillar.title}</span>
            </button>
          );
        })}
      </div>

      {/* Active Pillar Explanation Card (centered pill surface) */}
      <div className="hidden lg:block mx-auto max-w-2xl rounded-[34px] border border-[var(--border)] bg-[var(--surface)] px-8 py-6 text-center elevated-float theme-transition">
        <p className="text-xs text-[var(--accent)] font-medium">
          {active.index} · {active.chinese} · {active.summary}
        </p>
        <p className="text-sm text-[var(--muted)] leading-relaxed mt-2">{active.detail}</p>
      </div>

      {/* Mobile / Tablet Friendly Circular Grid */}
      <div className="lg:hidden grid grid-cols-1 sm:grid-cols-2 gap-4">
        {PILLARS.map((pillar) => {
          const isActive = pillar.id === activeId;
          return (
            <button
              key={pillar.id}
              type="button"
              onClick={() => setActiveId(pillar.id)}
              className={`rounded-[28px] border p-5 text-left flex items-start gap-4 transition-colors cursor-pointer ${
                isActive
                  ? 'bg-[var(--surface-alt)] border-[var(--accent)]'
                  : 'bg-[var(--surface)] border-[var(--border)]'
              }`}
            >
              <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-[var(--cta)] text-[var(--cta-text)] font-display text-lg">
                {pillar.chinese.slice(0, 1)}
              </span>
              <div className="space-y-1">
                <p className="text-xs text-[var(--accent)] font-mono-num">{pillar.index} · {pillar.title}</p>
                <p className="text-xs text-[var(--muted)] leading-relaxed">{pillar.detail}</p>
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
}
