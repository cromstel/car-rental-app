'use client';

import { motion } from 'motion/react';
import type { ReactNode } from 'react';

/**
 * Gentle page-load reveal — BRANDING.md §7: "a page-load reveal or
 * scroll-triggered moment is welcome; avoid scattering hover/tilt effects
 * on every element, which reads as templated rather than intentional."
 * Respects prefers-reduced-motion via Motion's built-in accessibility
 * handling (reduced-motion users get an instant, non-animated transition).
 */
export function HeroReveal({ children }: { children: ReactNode }) {
  return <motion.div
    initial={{ opacity: 0, y: 16 }}
    animate={{ opacity: 1, y: 0 }}
    transition={{ duration: 0.6, ease: [0.16, 1, 0.3, 1] }}
  >
    {children}
  </motion.div>
}
