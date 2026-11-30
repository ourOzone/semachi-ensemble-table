import { Plus } from 'lucide-react';
import { cn } from '@/lib/utils';

// 카드 머리 줄의 추가 버튼 (V-3 1차): 옅은 회색 알약 + 왼쪽에 ink 원 안의 +. "팀 추가", "한마디 남기기"

interface AddPillProps {
    label: string;
    onClick: () => void;
    className?: string;
    /**
     * 모바일에서 글자를 숨기고 + 원만 (팀 목록을 좌우로 미는 동안, 베타 의견 2026-11-30). md 이상은 늘 글자.
     * 접근성 이름은 그대로 label
     */
    compact?: boolean;
}

export function AddPill({ label, onClick, className, compact = false }: AddPillProps) {
    return (
        <button
            type="button"
            aria-label={label}
            onClick={onClick}
            className={cn(
                'inline-flex h-8 shrink-0 items-center rounded-full bg-neutral-100 pl-1 text-[13px] font-bold whitespace-nowrap text-ink transition-[background-color,scale,padding] duration-200 hover:bg-neutral-200 active:scale-[0.97] md:h-9 md:pr-3.5 md:text-[14px]',
                compact ? 'pr-1 md:pr-3.5' : 'pr-3',
                className,
            )}
        >
            <span className="inline-flex size-6 items-center justify-center rounded-full bg-ink text-on-ink md:size-7">
                <Plus className="size-3.5 md:size-4" strokeWidth={2.75} aria-hidden />
            </span>
            <span
                aria-hidden
                className={cn(
                    'overflow-hidden transition-[max-width,opacity,margin] duration-200 md:ml-1.5 md:max-w-none md:opacity-100',
                    compact ? 'ml-0 max-w-0 opacity-0' : 'ml-1.5 max-w-28 opacity-100',
                )}
            >
                {label}
            </span>
        </button>
    );
}
