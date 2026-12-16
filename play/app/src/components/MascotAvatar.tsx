import React from 'react';
import type { ConditionGrade } from '../engine/types';

export const AVATAR_LIST = [
  { id: 'squirrel', name: '다람이', body: '#D9915B', ear: '#B56B39', belly: '#FFF2DC', cheek: '#FF9EAA' },
  { id: 'bear', name: '곰돌이', body: '#C68B59', ear: '#9E6538', belly: '#F7E3C6', cheek: '#FF9F87' },
  { id: 'bunny', name: '토끼', body: '#FFF7EB', ear: '#FFD0DC', belly: '#FFFFFF', cheek: '#FFB0C4' },
  { id: 'fox', name: '여우', body: '#F4975A', ear: '#D46E2F', belly: '#FFF6E8', cheek: '#FF9C91' },
  { id: 'cat', name: '고양이', body: '#F7D08A', ear: '#E0AC58', belly: '#FFF8E6', cheek: '#FFA6B8' },
] as const;

export const MascotAvatar: React.FC<{
  avatarId?: string;
  mood?: 'happy' | 'normal' | 'tired' | 'burnout';
  size?: number;
  className?: string;
}> = ({ avatarId = 'squirrel', mood = 'happy', size = 56, className = '' }) => {
  const theme = AVATAR_LIST.find((a) => a.id === avatarId) ?? AVATAR_LIST[0];

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 80 80"
      className={`shrink-0 select-none ${className}`}
      aria-label={theme.name}
    >
      {/* Background badge */}
      <circle cx="40" cy="40" r="37" fill="#FFF8E1" stroke="#D9C3A0" strokeWidth="3" />
      {/* Ears */}
      {avatarId === 'bunny' ? (
        <>
          <ellipse cx="27" cy="18" rx="7" ry="15" fill={theme.body} stroke="#6E4E37" strokeWidth="2.5" />
          <ellipse cx="27" cy="19" rx="3.5" ry="9" fill={theme.ear} />
          <ellipse cx="53" cy="18" rx="7" ry="15" fill={theme.body} stroke="#6E4E37" strokeWidth="2.5" />
          <ellipse cx="53" cy="19" rx="3.5" ry="9" fill={theme.ear} />
        </>
      ) : avatarId === 'cat' || avatarId === 'fox' ? (
        <>
          <polygon points="18,34 22,12 36,24" fill={theme.body} stroke="#6E4E37" strokeWidth="2.5" strokeLinejoin="round" />
          <polygon points="62,34 58,12 44,24" fill={theme.body} stroke="#6E4E37" strokeWidth="2.5" strokeLinejoin="round" />
          <polygon points="22,30 24,18 32,25" fill={theme.ear} />
          <polygon points="58,30 56,18 48,25" fill={theme.ear} />
        </>
      ) : (
        <>
          <circle cx="23" cy="23" r="10" fill={theme.body} stroke="#6E4E37" strokeWidth="2.5" />
          <circle cx="23" cy="23" r="5" fill={theme.ear} />
          <circle cx="57" cy="23" r="10" fill={theme.body} stroke="#6E4E37" strokeWidth="2.5" />
          <circle cx="57" cy="23" r="5" fill={theme.ear} />
        </>
      )}

      {/* Head */}
      <ellipse cx="40" cy="45" rx="23" ry="20" fill={theme.body} stroke="#6E4E37" strokeWidth="2.5" />
      {/* Snout */}
      <ellipse cx="40" cy="51" rx="12" ry="9" fill={theme.belly} />
      {/* Cheeks */}
      <ellipse cx="24" cy="49" rx="4.5" ry="3" fill={theme.cheek} opacity="0.75" />
      <ellipse cx="56" cy="49" rx="4.5" ry="3" fill={theme.cheek} opacity="0.75" />

      {/* Eyes */}
      {mood === 'burnout' ? (
        <>
          <path d="M27 40 L33 44 M33 40 L27 44" stroke="#4A3728" strokeWidth="2.5" strokeLinecap="round" />
          <path d="M47 40 L53 44 M53 40 L47 44" stroke="#4A3728" strokeWidth="2.5" strokeLinecap="round" />
        </>
      ) : mood === 'tired' ? (
        <>
          <path d="M26 42 Q30 45 34 42" fill="none" stroke="#4A3728" strokeWidth="2.5" strokeLinecap="round" />
          <path d="M46 42 Q50 45 54 42" fill="none" stroke="#4A3728" strokeWidth="2.5" strokeLinecap="round" />
        </>
      ) : (
        <>
          <circle cx="30" cy="42" r="3.4" fill="#3D2B1F" />
          <circle cx="29" cy="40.8" r="1.1" fill="#FFFFFF" />
          <circle cx="50" cy="42" r="3.4" fill="#3D2B1F" />
          <circle cx="49" cy="40.8" r="1.1" fill="#FFFFFF" />
        </>
      )}

      {/* Nose & Mouth */}
      <ellipse cx="40" cy="47.5" rx="2.6" ry="2" fill="#5D4037" />
      {mood === 'happy' ? (
        <path d="M35.5 51.5 Q40 56 44.5 51.5" fill="none" stroke="#5D4037" strokeWidth="2.2" strokeLinecap="round" />
      ) : mood === 'burnout' ? (
        <path d="M36 54 Q40 50.5 44 54" fill="none" stroke="#5D4037" strokeWidth="2.2" strokeLinecap="round" />
      ) : (
        <path d="M37 52.5 Q40 54 43 52.5" fill="none" stroke="#5D4037" strokeWidth="2.2" strokeLinecap="round" />
      )}

      {/* Little leaf on top for Animal Crossing charm */}
      <path d="M40 24 Q47 16 52 22 Q45 26 40 24 Z" fill="#66BB6A" stroke="#3B7A40" strokeWidth="1.5" />
    </svg>
  );
};

export const AptBuildingSvg: React.FC<{
  grade?: ConditionGrade;
  isOwned?: boolean;
  size?: number;
}> = ({ grade = 'A', isOwned = false, size = 54 }) => {
  const roofColor = isOwned
    ? '#FFC947'
    : grade === 'S'
    ? '#FF9F87'
    : grade === 'A'
    ? '#7BC96F'
    : grade === 'B'
    ? '#7EC8E3'
    : '#C4B5A0';

  const wallColor = grade === 'S' ? '#FFF9EC' : grade === 'A' ? '#FFFDF5' : '#F4ECDD';

  return (
    <svg width={size} height={size} viewBox="0 0 64 64" className="shrink-0">
      {/* Ground grass */}
      <ellipse cx="32" cy="57" rx="24" ry="5" fill="#A8DF8E" />
      {/* Building body */}
      <rect x="14" y="22" width="36" height="34" rx="5" fill={wallColor} stroke="#7B5E47" strokeWidth="2.4" />
      {/* Cute pitched roof */}
      <path d="M10 24 L32 9 L54 24 Z" fill={roofColor} stroke="#7B5E47" strokeWidth="2.4" strokeLinejoin="round" />
      {/* Windows */}
      <rect x="20" y="28" width="8" height="8" rx="2" fill="#A9DEF9" stroke="#7B5E47" strokeWidth="1.6" />
      <rect x="36" y="28" width="8" height="8" rx="2" fill="#A9DEF9" stroke="#7B5E47" strokeWidth="1.6" />
      <rect x="20" y="40" width="8" height="8" rx="2" fill="#FFE699" stroke="#7B5E47" strokeWidth="1.6" />
      {/* Door */}
      <path d="M36 56 L36 43 Q40 40 44 43 L44 56 Z" fill="#C89F78" stroke="#7B5E47" strokeWidth="1.8" />
      {/* Sparkles for S grade or owned */}
      {(grade === 'S' || isOwned) && (
        <>
          <circle cx="53" cy="13" r="2.5" fill="#FFD966" />
          <circle cx="11" cy="15" r="2" fill="#FFD966" />
        </>
      )}
    </svg>
  );
};
