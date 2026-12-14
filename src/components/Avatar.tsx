import { useEffect, useRef, useState } from 'react';
import { motion } from 'motion/react';
import type { UserProfile, UserStatus } from '../shared/types';
import { getInitials } from '../shared/validation';

interface AvatarProps {
  user: Pick<UserProfile, 'displayName' | 'avatarColor' | 'avatarUrl' | 'effectiveStatus'>;
  size?: 'xs' | 'sm' | 'md' | 'lg' | 'xl';
  showStatus?: boolean;
  borderColor?: string;
  pulseKey?: number;
}

export const STATUS_VISUAL_CONFIG: Record<
  UserStatus,
  {
    color: string;
    duration: number;
  }
> = {
  online: {
    color: '#23A55A',
    duration: 0.6,
  },
  idle: {
    color: '#F0B232',
    duration: 0.64,
  },
  dnd: {
    color: '#F23F43',
    duration: 0.57,
  },
  offline: {
    color: '#80848E',
    duration: 0.6,
  },
};

const SIZE_MAP = {
  xs: 'w-6 h-6 text-[10px]',
  sm: 'w-8 h-8 text-xs',
  md: 'w-9 h-9 text-xs',
  lg: 'w-11 h-11 text-sm',
  xl: 'w-20 h-20 text-2xl',
} as const;

const DOT_SIZE_MAP = {
  xs: 'w-2 h-2 border-[1.5px]',
  sm: 'w-3 h-3 border-[2px]',
  md: 'w-3.5 h-3.5 border-[2.5px]',
  lg: 'w-4 h-4 border-[2.5px]',
  xl: 'w-5 h-5 border-[3px]',
} as const;

export function StatusDot({
  status,
  className = '',
  style,
  pulseKey,
}: {
  status: UserStatus;
  className?: string;
  style?: React.CSSProperties;
  pulseKey?: number;
}) {
  const prevStatusRef = useRef<UserStatus>(status);
  const prevPulseKeyRef = useRef<number | undefined>(pulseKey);
  const [fxSeq, setFxSeq] = useState(0);

  useEffect(() => {
    const statusChanged = prevStatusRef.current !== status;
    const pulseChanged = pulseKey !== undefined && pulseKey !== prevPulseKeyRef.current;
    prevStatusRef.current = status;
    prevPulseKeyRef.current = pulseKey;
    if (statusChanged || pulseChanged) {
      setFxSeq((s) => s + 1);
    }
  }, [status, pulseKey]);

  const animateSync = fxSeq > 0;
  const cfg = STATUS_VISUAL_CONFIG[status];

  const renderInner = () => {
    if (status === 'dnd') {
      return (
        <motion.span
          key={`dnd-bar-${fxSeq}`}
          initial={animateSync ? { scaleX: 0 } : false}
          animate={animateSync ? { scaleX: [0, 1.2, 0.94, 1] } : { scaleX: 1 }}
          transition={{
            duration: cfg.duration,
            times: [0, 0.24, 0.45, 1],
            ease: 'easeOut',
          }}
          className="w-[55%] h-[2px] rounded-full bg-[#121214]"
        />
      );
    }
    if (status === 'offline') {
      return (
        <motion.span
          key={`off-core-${fxSeq}`}
          initial={animateSync ? { scale: 0.2 } : false}
          animate={animateSync ? { scale: [0.2, 1.22, 1] } : { scale: 1 }}
          transition={{
            duration: cfg.duration,
            times: [0, 0.34, 1],
            ease: 'easeOut',
          }}
          className="w-[48%] h-[48%] rounded-full bg-[#121214]"
        />
      );
    }
    return null;
  };

  const renderSonicRipple = () => {
    if (!animateSync) return null;

    if (status === 'online') {
      return (
        <>
          <motion.span
            key={`ripple-a-${fxSeq}`}
            initial={{ scale: 0.9, opacity: 0.85 }}
            animate={{ scale: 2.15, opacity: 0 }}
            transition={{ duration: 0.42, ease: 'easeOut' }}
            className="absolute inset-[-2px] rounded-full border-[1.5px] border-[#23A55A] pointer-events-none"
          />
          <motion.span
            key={`ripple-b-${fxSeq}`}
            initial={{ scale: 0.9, opacity: 0.7 }}
            animate={{ scale: 2.5, opacity: 0 }}
            transition={{ duration: 0.46, delay: 0.1, ease: 'easeOut' }}
            className="absolute inset-[-2px] rounded-full border border-[#57F287] pointer-events-none"
          />
        </>
      );
    }

    if (status === 'idle') {
      return (
        <motion.span
          key={`ripple-idle-${fxSeq}`}
          initial={{ scale: 0.9, opacity: 0 }}
          animate={{ scale: [0.9, 1.8, 2.2], opacity: [0, 0.8, 0] }}
          transition={{ duration: cfg.duration, times: [0, 0.48, 1], ease: 'easeOut' }}
          className="absolute inset-[-2px] rounded-full border-[1.5px] border-[#F0B232] pointer-events-none"
        />
      );
    }

    if (status === 'dnd') {
      return (
        <motion.span
          key={`ripple-dnd-${fxSeq}`}
          initial={{ scale: 0.9, opacity: 0 }}
          animate={{ scale: [0.9, 1.75, 2.15], opacity: [0, 0.85, 0] }}
          transition={{ duration: cfg.duration, times: [0, 0.22, 1], ease: 'easeOut' }}
          className="absolute inset-[-2px] rounded-full border-[1.5px] border-[#F23F43] pointer-events-none"
        />
      );
    }

    return (
      <motion.span
        key={`ripple-off-${fxSeq}`}
        initial={{ scale: 1.65, opacity: 0 }}
        animate={{ scale: [1.65, 1.3, 0.9], opacity: [0, 0.7, 0] }}
        transition={{ duration: cfg.duration, times: [0, 0.34, 1], ease: 'easeInOut' }}
        className="absolute inset-[-2px] rounded-full border border-[#80848E] pointer-events-none"
      />
    );
  };

  const bgClass =
    status === 'online'
      ? 'bg-[#23A55A]'
      : status === 'idle'
      ? 'bg-[#F0B232]'
      : status === 'dnd'
      ? 'bg-[#F23F43]'
      : 'bg-[#80848E]';

  const ariaLabel =
    status === 'online'
      ? 'Online'
      : status === 'idle'
      ? 'Idle'
      : status === 'dnd'
      ? 'Do Not Disturb'
      : 'Offline';

  const dotMotion =
    status === 'online'
      ? {
          initial: animateSync ? { scale: 0.65 } : false,
          animate: animateSync ? { scale: [0.65, 1.28, 0.92, 1.18, 1] } : { scale: 1 },
          transition: { duration: cfg.duration, times: [0, 0.14, 0.25, 0.36, 1], ease: 'easeOut' as const },
        }
      : status === 'idle'
      ? {
          initial: animateSync ? { scale: 0.7 } : false,
          animate: animateSync ? { scale: [0.7, 0.96, 1.22, 1] } : { scale: 1 },
          transition: { duration: cfg.duration, times: [0, 0.25, 0.48, 1], ease: [0.22, 1, 0.36, 1] as const },
        }
      : status === 'dnd'
      ? {
          initial: animateSync ? { scale: 0.8 } : false,
          animate: animateSync ? { scale: [0.8, 1.22, 0.94, 1.14, 1] } : { scale: 1 },
          transition: { duration: cfg.duration, times: [0, 0.22, 0.34, 0.45, 1], ease: 'easeOut' as const },
        }
      : {
          initial: animateSync ? { scale: 1.06, opacity: 0.75 } : false,
          animate: animateSync
            ? { scale: [1.06, 0.78, 1.08, 1], opacity: [0.75, 0.55, 0.95, 1] }
            : { scale: 1, opacity: 1 },
          transition: { duration: cfg.duration, times: [0, 0.22, 0.34, 1], ease: 'easeOut' as const },
        };

  return (
    <motion.span
      key={`dot-${status}-${fxSeq}`}
      initial={dotMotion.initial}
      animate={dotMotion.animate}
      transition={dotMotion.transition}
      className={`inline-flex items-center justify-center rounded-full shrink-0 ${bgClass} ${className}`}
      style={style}
      aria-label={ariaLabel}
    >
      {renderSonicRipple()}
      {renderInner()}
    </motion.span>
  );
}

export function Avatar({
  user,
  size = 'md',
  showStatus = true,
  borderColor = '#121214',
  pulseKey,
}: AvatarProps) {
  return (
    <div className="relative inline-flex shrink-0 select-none">
      <div
        className={`${SIZE_MAP[size]} rounded-full overflow-hidden flex items-center justify-center font-semibold text-white`}
        style={{ backgroundColor: user.avatarUrl ? '#1E1F22' : user.avatarColor }}
      >
        {user.avatarUrl ? (
          <img
            src={user.avatarUrl}
            alt={user.displayName}
            className="w-full h-full object-cover"
          />
        ) : (
          getInitials(user.displayName)
        )}
      </div>
      {showStatus && (
        <StatusDot
          status={user.effectiveStatus}
          pulseKey={pulseKey}
          className={`absolute -bottom-0.5 -right-0.5 ${DOT_SIZE_MAP[size]}`}
          style={{ borderColor }}
        />
      )}
    </div>
  );
}
