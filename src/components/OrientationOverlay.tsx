import React from 'react';
import { motion } from 'framer-motion';
import { Maximize2, Smartphone } from 'lucide-react';

interface OrientationOverlayProps {
  onEnterFullscreenAndRotate: () => void;
}

export const OrientationOverlay: React.FC<OrientationOverlayProps> = ({
  onEnterFullscreenAndRotate,
}) => {
  return (
    <div className="fixed inset-0 z-[9999] flex flex-col items-center justify-center bg-[#0D0F14]/95 backdrop-blur-2xl p-6 text-center select-none">
      <div className="glass-panel max-w-xs w-full rounded-3xl p-7 border border-white/15 flex flex-col items-center">
        <motion.div
          animate={{ rotate: [0, -90, -90, 0] }}
          transition={{ duration: 2.4, repeat: Infinity, ease: 'easeInOut', repeatDelay: 0.6 }}
          className="w-16 h-16 rounded-2xl bg-gradient-to-br from-[#C81D11] to-[#E5A913] border-2 border-black shadow-[4px_4px_0px_#000] flex items-center justify-center text-white mb-5"
        >
          <Smartphone className="w-8 h-8" />
        </motion.div>

        <h2 className="font-display text-xl font-black text-white leading-snug">
          Rotate Your Phone to Landscape to Play UKNOW
        </h2>
        <p className="mt-2 text-xs text-slate-400 leading-relaxed">
          The 3D card table and fanned hand are designed for wide landscape play with zero scrolling.
        </p>

        <button
          type="button"
          onClick={onEnterFullscreenAndRotate}
          className="mt-5 w-full inline-flex items-center justify-center gap-2 px-4 py-3 rounded-2xl bg-white text-[#0D0F14] font-display font-extrabold text-sm hover:bg-slate-200 transition-colors shadow-lg"
        >
          <Maximize2 className="w-4 h-4" />
          Enter Fullscreen &amp; Rotate
        </button>
      </div>
    </div>
  );
};
