import { Bot } from 'lucide-react';
import { cn } from '@/lib/utils';
import { visitorName } from './visitor-name';

// 방문자(브라우저 쿠키 하나) 표시 (관리자 화면, 베타 의견 2026-11-30): 색 동그라미 + 이름 + 짧은 코드.
// 이름은 관리자가 붙인 이름(있으면, 굵게) → 없으면 쿠키 값에서 만든 별명. 누르면 그 방문자의 기록으로
interface VisitorBadgeProps {
    visitorId: string | null | undefined;
    label?: string | null;
    /** 서버가 스스로 한 일(정리 작업)이라 방문자가 없음 */
    system?: boolean;
    onVisitor?: (visitorId: string) => void;
    className?: string;
}

const VisitorBadge = ({ visitorId, label, system, onVisitor, className }: VisitorBadgeProps) => {
    if (!visitorId) {
        return (
            <span className={cn('inline-flex items-center gap-1.5 text-neutral-500', className)}>
                {system && <Bot className="size-4" aria-hidden />}
                {system ? '자동 (서버)' : '모름'}
            </span>
        );
    }
    const { nickname, color, code } = visitorName(visitorId);
    const content = (
        <>
            <span
                aria-hidden
                className="size-2.5 shrink-0 rounded-full"
                style={{ backgroundColor: color }}
            />
            <span className="min-w-0 truncate">
                {label ? (
                    <>
                        <b className="font-bold text-ink">{label}</b>
                        <span className="ml-1 text-neutral-500">{nickname}</span>
                    </>
                ) : (
                    <span className="font-medium text-ink">{nickname}</span>
                )}
            </span>
            <span className="shrink-0 font-mono text-[12px] text-neutral-400">#{code}</span>
        </>
    );
    const base = cn('inline-flex min-w-0 items-center gap-1.5', className);
    if (!onVisitor) return <span className={base}>{content}</span>;
    return (
        <button
            type="button"
            aria-label={`방문자 ${label ?? nickname}의 기록`}
            className={cn(
                base,
                '-mx-1.5 rounded-full px-1.5 py-0.5 text-left hover:bg-neutral-100',
            )}
            onClick={() => onVisitor(visitorId)}
        >
            {content}
        </button>
    );
};

export default VisitorBadge;
