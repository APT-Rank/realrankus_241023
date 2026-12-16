import React, { useState } from 'react';
import { Sparkles, Trees, Home, Cloud } from 'lucide-react';
import { AVATAR_LIST, MascotAvatar } from './MascotAvatar';

interface WelcomeScreenProps {
  onStartGuest: (nickname: string, avatarId: string) => Promise<void>;
  onStartGoogle: (nickname: string, avatarId: string) => Promise<void>;
  loading: boolean;
  error: string | null;
}

export const WelcomeScreen: React.FC<WelcomeScreenProps> = ({
  onStartGuest,
  onStartGoogle,
  loading,
  error,
}) => {
  const [nickname, setNickname] = useState('서울주민');
  const [avatarId, setAvatarId] = useState<string>('squirrel');

  const safeNick = nickname.trim() || '서울주민';

  return (
    <div className="min-h-screen flex items-center justify-center p-4 relative overflow-hidden">
      {/* Decorative pastel clouds & hills */}
      <div className="pointer-events-none fixed inset-0 overflow-hidden">
        <Cloud className="w-24 h-24 text-white/80 absolute top-10 left-[8%] animate-float-slow" fill="white" />
        <Cloud className="w-32 h-32 text-white/70 absolute top-16 right-[10%] animate-float-slow" fill="white" />
        <div className="absolute -bottom-24 -left-20 w-96 h-64 rounded-full bg-[#B7E4C7]/60" />
        <div className="absolute -bottom-28 -right-16 w-[460px] h-72 rounded-full bg-[#A8DF8E]/50" />
      </div>

      <div className="ac-card max-w-xl w-full p-6 sm:p-8 relative z-10">
        {/* Top Ribbon */}
        <div className="flex items-center justify-center gap-2 mb-3">
          <span className="inline-flex items-center gap-1.5 px-4 py-1 rounded-full bg-[#E8F8E2] border-2 border-[#7BC96F] text-[#357A3B] font-display text-sm">
            <Trees className="w-4 h-4" />
            리얼랭커스 PLAY · 시즌 1
          </span>
        </div>

        <h1 className="text-3xl sm:text-4xl font-display text-center text-[#4A3728] mb-2">
          서울 30년 마을에 어서 오세요!
        </h1>
        <p className="text-center text-[#7B624E] text-sm sm:text-base mb-6">
          30세 · 종잣돈 <strong>7억 원</strong> · 연봉 <strong>5,000만 원</strong>으로 시작해
          <br />
          서울 25개 자치구에 나만의 영역을 넓혀가는 아기자기한 인생·부동산 경영 게임
        </p>

        {/* Guide Speech Bubble */}
        <div className="ac-speech-bubble p-4 mb-6 flex items-center gap-4">
          <MascotAvatar avatarId={avatarId} mood="happy" size={64} />
          <div className="text-sm text-[#5D4037] leading-relaxed">
            <div className="font-display text-[#3F8F48] text-base mb-0.5">
              마을 안내원 다람이
            </div>
            “혼자서도 여유롭게 서울 25개 구를 임장하고 내 집을 가꿀 수 있어요!
            이웃들과 집을 사고팔며 60세 은퇴까지 멋진 스토리를 만들어 봐요~”
          </div>
        </div>

        {/* Avatar Picker */}
        <div className="mb-5">
          <label className="block font-display text-[#5D4037] text-sm mb-2">
            1. 나의 서울 캐릭터를 골라주세요
          </label>
          <div className="grid grid-cols-5 gap-2">
            {AVATAR_LIST.map((av) => {
              const selected = avatarId === av.id;
              return (
                <button
                  key={av.id}
                  type="button"
                  onClick={() => setAvatarId(av.id)}
                  className={`flex flex-col items-center p-2 rounded-2xl border-2 transition-all ${
                    selected
                      ? 'bg-[#FFF5CC] border-[#E0A11B] scale-105 shadow-ac-sm'
                      : 'bg-[#FFFDF5] border-[#E6D6BA] hover:bg-[#FAF1DB]'
                  }`}
                >
                  <MascotAvatar avatarId={av.id} size={46} />
                  <span className="text-xs font-display mt-1 text-[#5D4037]">{av.name}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Nickname Input */}
        <div className="mb-6">
          <label className="block font-display text-[#5D4037] text-sm mb-2">
            2. 마을에서 불릴 닉네임
          </label>
          <input
            type="text"
            maxLength={14}
            value={nickname}
            onChange={(e) => setNickname(e.target.value)}
            placeholder="예: 성수동다람이"
            className="w-full px-4 py-3 rounded-2xl bg-[#FDF6E3] border-2 border-[#D9C3A0] text-[#4A3728] font-bold focus:outline-none focus:border-[#66BB6A]"
          />
        </div>

        {error && (
          <div className="mb-4 p-3 rounded-2xl bg-[#FFE9E5] border-2 border-[#F47C7C] text-[#A93838] text-sm">
            {error}
          </div>
        )}

        {/* Action Buttons */}
        <div className="grid sm:grid-cols-2 gap-3">
          <button
            type="button"
            disabled={loading}
            onClick={() => onStartGuest(safeNick, avatarId)}
            className="ac-btn ac-btn-green py-3.5 px-5 text-base w-full"
          >
            <Home className="w-5 h-5" />
            {loading ? '마을 입주 중...' : '바로 서울 입주하기'}
          </button>
          <button
            type="button"
            disabled={loading}
            onClick={() => onStartGoogle(safeNick, avatarId)}
            className="ac-btn ac-btn-sun py-3.5 px-5 text-base w-full"
          >
            <Sparkles className="w-5 h-5" />
            Google로 이어하기
          </button>
        </div>

        <p className="text-center text-xs text-[#9A816B] mt-4">
          모든 플레이 기록과 서울 시장은 서버(Firebase)에 실시간 저장돼요.
        </p>
      </div>
    </div>
  );
};
