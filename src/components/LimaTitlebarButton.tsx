import React from 'react';
import { motion } from 'framer-motion';
import { HardDrive } from 'lucide-react';
import { cn } from '@/lib/utils';
import { TITLEBAR_LABEL } from '@/lib/titlebar';
import { useLimaStats } from '@/hooks/useLimaStats';

export const LimaTitlebarButton: React.FC<{ onClick: () => void }> = ({ onClick }) => {
  const issues = useLimaStats()?.issues ?? [];
  const critical = issues.some((i) => i.severity === 'critical');
  return (
    <motion.button
      onClick={onClick}
      whileTap={{ scale: 0.97 }}
      transition={{ duration: 0.15 }}
      title={['Lima', ...issues.map((i) => i.message)].join('\n')}
      className="relative inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium hover:bg-accent hover:text-accent-foreground transition-colors app-no-drag"
    >
      <HardDrive size={16} />
      <span className={TITLEBAR_LABEL}>Lima</span>
      {issues.length > 0 && (
        <span
          data-testid="lima-issue-badge"
          className={cn(
            'absolute -top-0.5 -right-0.5 inline-flex items-center justify-center min-w-[14px] h-[14px] px-1 rounded-full text-[9px] font-bold',
            critical ? 'bg-red-500 text-red-950' : 'bg-amber-500 text-amber-950',
          )}
        >
          {issues.length}
        </span>
      )}
    </motion.button>
  );
};
