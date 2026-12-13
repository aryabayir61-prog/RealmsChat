import type { UserProfile, UserStatus } from '../shared/types';
import { getInitials } from '../shared/validation';

interface AvatarProps {
  user: Pick<UserProfile, 'displayName' | 'avatarColor' | 'avatarUrl' | 'effectiveStatus'>;
  size?: 'xs' | 'sm' | 'md' | 'lg' | 'xl';
  showStatus?: boolean;
  borderColor?: string;
}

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
}: {
  status: UserStatus;
  className?: string;
  style?: React.CSSProperties;
}) {
  if (status === 'online') {
    return (
      <span
        className={`inline-block rounded-full bg-[#23A55A] ${className}`}
        style={style}
        aria-label="Online"
      />
    );
  }
  if (status === 'idle') {
    return (
      <span
        className={`inline-block rounded-full bg-[#F0B232] ${className}`}
        style={style}
        aria-label="Idle"
      />
    );
  }
  if (status === 'dnd') {
    return (
      <span
        className={`inline-flex items-center justify-center rounded-full bg-[#F23F43] ${className}`}
        style={style}
        aria-label="Do Not Disturb"
      >
        <span className="w-[55%] h-[2px] rounded-full bg-[#121214]" />
      </span>
    );
  }
  return (
    <span
      className={`inline-flex items-center justify-center rounded-full bg-[#80848E] ${className}`}
      style={style}
      aria-label="Offline"
    >
      <span className="w-[48%] h-[48%] rounded-full bg-[#121214]" />
    </span>
  );
}

export function Avatar({
  user,
  size = 'md',
  showStatus = true,
  borderColor = '#121214',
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
          className={`absolute -bottom-0.5 -right-0.5 ${DOT_SIZE_MAP[size]}`}
          style={{ borderColor }}
        />
      )}
    </div>
  );
}
