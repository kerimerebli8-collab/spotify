import React, { useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';

interface SplashScreenProps {
  children: React.ReactNode;
}

export const SplashScreen: React.FC<SplashScreenProps> = ({ children }) => {
  const [visible, setVisible] = useState(true);

  useEffect(() => {
    const timer = window.setTimeout(() => setVisible(false), 4000);
    return () => window.clearTimeout(timer);
  }, []);

  return (
    <>
      <AnimatePresence>
        {visible && (
          <motion.div
            initial={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.7, ease: 'easeInOut' }}
            className="fixed inset-0 z-[9999] flex flex-col items-center justify-center bg-[#020216]"
            aria-label="AETHRON"
          >
            <motion.img
              src={`${import.meta.env.BASE_URL}assets/aethron-logo.png`}
              alt="AETHRON loqosu"
              initial={{ opacity: 0, scale: 0.88 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ duration: 0.55, ease: [0.16, 1, 0.3, 1] }}
              className="w-36 h-36 sm:w-44 sm:h-44"
            />
            <motion.div
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.25, duration: 0.45 }}
              className="mt-2 text-[26px] sm:text-[30px] font-bold tracking-[0.38em] text-white"
            >
              AETHRON
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
      <div className={visible ? 'invisible' : 'visible'}>{children}</div>
    </>
  );
};
