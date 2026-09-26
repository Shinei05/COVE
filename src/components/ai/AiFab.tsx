import { motion } from 'framer-motion';
import { SparklesIcon } from 'lucide-react';
import { useAi } from '../../contexts/AiContext';

/**
 * Floating action button in the bottom-right corner.
 * Only renders when AI is configured and enabled.
 */
export function AiFab() {
  const { isConfigured, openCommandBar } = useAi();

  if (!isConfigured) return null;

  return (
    <motion.button
      type="button"
      onClick={openCommandBar}
      aria-label="AI Assistant (Ctrl+K)"
      title="AI Assistant (Ctrl+K)"
      className="fixed bottom-6 right-6 z-40 grid h-12 w-12 place-items-center rounded-full bg-accent text-accent-ink shadow-lg transition-transform duration-150 ease-out hover:scale-110 hover:shadow-xl active:scale-95"
      initial={{ scale: 0, opacity: 0 }}
      animate={{ scale: 1, opacity: 1 }}
      transition={{ type: 'spring', stiffness: 350, damping: 22, delay: 0.4 }}
      whileHover={{ boxShadow: '0 0 24px rgba(var(--accent-rgb, 99 102 241) / 0.45)' }}
    >
      <SparklesIcon className="h-5 w-5" />
    </motion.button>
  );
}
