import React, { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';

export const AethronStudioSplash: React.FC<{ children: React.ReactNode }> = ({ children }) => {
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
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0, scale: 1.025 }}
            transition={{ duration: 0.7, ease: [0.16, 1, 0.3, 1] }}
            className="fixed inset-0 z-[9999] flex flex-col items-center justify-center overflow-hidden bg-[#05050a]"
          >
            <div className="absolute inset-0 bg-[radial-gradient(circle_at_50%_45%,rgba(124,92,255,0.22),transparent_28%),radial-gradient(circle_at_50%_55%,rgba(29,185,84,0.10),transparent_38%)]" />
            <motion.div
              initial={{ scale: 0.72, rotate: -8, opacity: 0 }}
              animate={{ scale: 1, rotate: 0, opacity: 1 }}
              transition={{ duration: 0.75, ease: [0.16, 1, 0.3, 1] }}
              className="relative"
            >
              <motion.div
                animate={{ boxShadow: ['0 0 0 rgba(29,185,84,0)', '0 0 42px rgba(29,185,84,.28)', '0 0 0 rgba(29,185,84,0)'] }}
                transition={{ repeat: Infinity, duration: 2.2 }}
                className="w-32 h-32 sm:w-40 sm:h-40 rounded-[38px] bg-[linear-gradient(135deg,#7c5cff,#39d0b0,#ffb64d)] p-[3px]"
              >
                <div className="w-full h-full rounded-[35px] bg-[#09090f] flex items-center justify-center">
                  <img src={`${import.meta.env.BASE_URL}icon.svg`} alt="" className="w-[82%] h-[82%] rounded-[28px]" />
                </div>
              </motion.div>
            </motion.div>
            <motion.div
              initial={{ opacity: 0, y: 18, letterSpacing: '0.15em' }}
              animate={{ opacity: 1, y: 0, letterSpacing: '0.38em' }}
              transition={{ delay: 0.32, duration: 0.7 }}
              className="relative mt-6 text-xl sm:text-2xl font-bold text-white"
            >
              AETHRON STUDIO
            </motion.div>
            <motion.div
              initial={{ width: 0 }}
              animate={{ width: 128 }}
              transition={{ delay: 0.55, duration: 2.7, ease: 'easeInOut' }}
              className="relative h-[2px] mt-5 rounded-full bg-gradient-to-r from-[#7c5cff] via-white to-[#39d0b0]"
            />
          </motion.div>
        )}
      </AnimatePresence>
      <div className={visible ? 'invisible' : 'visible'}>{children}</div>
    </>
  );
};
