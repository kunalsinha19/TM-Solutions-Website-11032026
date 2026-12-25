"use client";

import { MotionConfig, motion } from "framer-motion";
import type { PropsWithChildren } from "react";

export function Reveal(props: PropsWithChildren<{ delay?: number; className?: string }>) {
  const { children, delay = 0, className = "" } = props;
  return (
    <MotionConfig reducedMotion="user">
      <motion.div
        initial={{ opacity: 0, y: 16 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true, amount: 0.15 }}
        transition={{ type: "spring", duration: 0.6, bounce: 0, delay }}
        className={className}
      >
        {children}
      </motion.div>
    </MotionConfig>
  );
}
