import { Bot } from 'lucide-react';
import { cn } from '@/lib/utils';
import { visitorCode, visitorColor } from './visitor-name';

// 방문자(브라우저 쿠키 하나) 표시 (관리자 화면, 베타 의견 2026-11-30): 색 동그라미 + 쿠키 값 앞 4자리.
// 같은 쿠키면 늘 같은 색·같은 4자리라 기록을 훑으며 같은 사람을 알아본다. 누르면 그 방문자의 기록으로
interface VisitorBadgeProps {
    visitorId: string | null | undefined;
    /** 서버가 스스로 한 일(정리 작업)이라 방문자가 없음 */
    system?: boolean;
    onVisitor?: (visitorId: string) => void;
    className?: string;
}

const VisitorBadge = ({ visitorId, system, onVisitor, className }: VisitorBadgeProps) => {
    if (!visitorId) {
        return (
            <span className={cn('inline-flex items-center gap-1.5 text-neutral-500', className)}>
                {system && <Bot className="size-4" aria-hidden />}
                {system ? '자동 (서버)' : '모름'}
            </span>
        );
    }
    const code = visitorCode(visitorId);
    const content = (
        <>
            <span
                aria-hidden
                className="size-2.5 shrink-0 rounded-full"
                style={{ backgroundColor: visitorColor(visitorId) }}
            />
            <span className="font-mono font-bold text-ink">{code}</span>
        </>
    );
    const base = cn('inline-flex shrink-0 items-center gap-1.5', className);
    if (!onVisitor) return <span className={base}>{content}</span>;
    return (
        <button
            type="button"
            aria-label={`방문자 ${code}의 기록`}
            className={cn(base, '-mx-1.5 rounded-full px-1.5 py-0.5 hover:bg-neutral-100')}
            onClick={() => onVisitor(visitorId)}
        >
            {content}
        </button>
    );
};

export default VisitorBadge;
