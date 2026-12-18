import { motion } from 'framer-motion';

interface BrandMarkProps {
  size?: number;
  className?: string;
}

/**
 * Custom animated concentric full-circle crest for Qīng Shī (青石).
 * Built exclusively from complete, overlapping full circles.
 */
export function BrandMark({ size = 38, className = '' }: BrandMarkProps) {
  return (
    <motion.svg
      width={size}
      height={size}
      viewBox="0 0 48 48"
      fill="none"
      aria-hidden="true"
      className={`shrink-0 ${className}`}
      whileHover={{ rotate: 18, scale: 1.05 }}
      transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
    >
      {/* Outer continuous full circle */}
      <circle
        cx="24"
        cy="24"
        r="20.5"
        stroke="currentColor"
        strokeWidth="1.25"
        opacity="0.45"
      />
      {/* Concentric inner full circle */}
      <circle
        cx="24"
        cy="24"
        r="13.5"
        stroke="currentColor"
        strokeWidth="1.3"
        opacity="0.82"
      />
      {/* Overlapping celadon stone orb */}
      <circle cx="28" cy="20" r="5" fill="var(--accent)" opacity="0.92" />
      {/* Balanced counterpoint circle */}
      <circle cx="19" cy="28.5" r="2.6" fill="currentColor" opacity="0.88" />
    </motion.svg>
  );
}
