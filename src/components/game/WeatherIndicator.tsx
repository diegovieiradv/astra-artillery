'use client';

import { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { WeatherType, getWeatherConfig } from '@/game/data/weather';
import styles from './WeatherIndicator.module.css';

interface WeatherIndicatorProps {
  weather?: WeatherType;
}

export function WeatherIndicator({ weather = 'clear' }: WeatherIndicatorProps) {
  const [mounted, setMounted] = useState(false);
  const config = getWeatherConfig(weather);

  useEffect(() => { setMounted(true); }, []);

  if (!mounted) return null;

  return (
    <AnimatePresence>
      <motion.div
        className={styles.container}
        initial={{ opacity: 0, y: -10 }}
        animate={{ opacity: 1, y: 0 }}
        exit={{ opacity: 0, y: -10 }}
        transition={{ duration: 0.3 }}
        style={{ borderColor: config.color }}
      >
        <div className={styles.weatherInfo}>
          <span className={styles.icon}>{config.icon}</span>
          <div className={styles.details}>
            <span className={styles.name}>{config.name}</span>
            <span className={styles.desc}>{config.description}</span>
          </div>
        </div>

      </motion.div>
    </AnimatePresence>
  );
}
