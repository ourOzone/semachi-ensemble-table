import { useState, type ReactNode } from 'react';
import { ChevronDown } from 'lucide-react';
import type { Activity } from '@/api/admin';
import { cn } from '@/lib/utils';
import {
    actionLabel,
    changes,
    fields,
    formatClock,
    formatDay,
    formatDevice,
    isSystemAction,
    pinLabel,
    RESULT_LABELS,
} from './labels';
import VisitorBadge from './visitor-badge';

// 활동 기록 한 줄 (관리자 화면, 백엔드 개편 B-7). 누르면 자세히: 바뀐 것(수정), 만든·지운 내용, 기기·IP 원문
// 베타 의견 (2026-11-30, 이전: 시각·동작·결과 칩·쿠키 값 앞 8자리가 한 줄에 섞여 읽기 어려웠다):
//   첫 줄 = 무엇을 (동작·대상, 실패일 때만 결과 칩, 어떤 PIN) + 시각, 둘째 줄 = 누가 (방문자 이름·기기·IP)
interface ActivityRowProps {
    activity: Activity;
    /** 방문자를 누르면 그 방문자의 기록으로 */
    onVisitor?: (visitorId: string) => void;
    /** 방문자 한 명의 기록 안이면 "누가" 줄을 줄인다 (모두 같은 방문자) */
    hideVisitor?: boolean;
}

const ActivityRow = ({ activity, onVisitor, hideVisitor }: ActivityRowProps) => {
    const [open, setOpen] = useState(false);
    const pin = pinLabel(activity);
    const failed = activity.result !== 'ok';
    const kind = activity.target?.kind;
    const diff = changes(activity.before, activity.after, kind);
    const detail = diff.length > 0 ? [] : fields(activity.before ?? activity.after, kind);
    const device = formatDevice(activity.device);

    return (
        <li className="border-b border-neutral-100 last:border-b-0">
            <div className="flex items-start gap-2 py-2.5">
                <div className="min-w-0 flex-1">
                    <p className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[15px]">
                        <span className="font-bold text-ink">{actionLabel(activity.action)}</span>
                        {activity.target?.name && (
                            <span className="max-w-[16rem] truncate text-ink">
                                {activity.target.name}
                            </span>
                        )}
                        {failed && (
                            <Chip className="bg-red-50 text-red-600">
                                {RESULT_LABELS[activity.result] ?? activity.result}
                            </Chip>
                        )}
                        {pin && (
                            <Chip
                                className={
                                    activity.pin === 'master'
                                        ? 'bg-amber-100 text-amber-800'
                                        : 'bg-sky-50 text-sky-700'
                                }
                            >
                                {pin}
                            </Chip>
                        )}
                    </p>
                    {!hideVisitor && (
                        <p className="mt-0.5 flex min-w-0 flex-wrap items-center gap-x-2 text-[13px] text-neutral-500">
                            <VisitorBadge
                                visitorId={activity.visitorId}
                                label={activity.visitorLabel}
                                system={isSystemAction(activity.action)}
                                onVisitor={onVisitor}
                            />
                            {device && <span>{device}</span>}
                            {activity.ip && <span className="tabular-nums">{activity.ip}</span>}
                        </p>
                    )}
                </div>
                <span className="shrink-0 pt-0.5 text-[13px] text-neutral-500 tabular-nums">
                    {formatClock(activity.at)}
                </span>
                <button
                    type="button"
                    aria-expanded={open}
                    aria-label="자세히"
                    className="-mr-1 inline-flex size-7 shrink-0 items-center justify-center rounded-full hover:bg-neutral-100"
                    onClick={() => setOpen(!open)}
                >
                    <ChevronDown
                        className={cn('size-4 transition-transform', open && 'rotate-180')}
                        aria-hidden
                    />
                </button>
            </div>
            {open && (
                <dl className="mb-3 grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 rounded-xl bg-neutral-50 px-3 py-2.5 text-[13px] break-all">
                    {diff.map(({ key, label, from, to }) => (
                        <Line key={key} name={label}>
                            {from} → <b className="text-ink">{to}</b>
                        </Line>
                    ))}
                    {detail.map(({ key, label, value }) => (
                        <Line key={key} name={label}>
                            {value}
                        </Line>
                    ))}
                    <Line name="결과">{RESULT_LABELS[activity.result] ?? activity.result}</Line>
                    <Line name="기기">{device ?? '(모름)'}</Line>
                    <Line name="IP">{activity.ip ?? '(모름)'}</Line>
                    <Line name="서버">{activity.env ?? '(모름)'}</Line>
                    {activity.visitorId && <Line name="쿠키 값">{activity.visitorId}</Line>}
                    {activity.userAgent && <Line name="User-Agent">{activity.userAgent}</Line>}
                </dl>
            )}
        </li>
    );
};

const Chip = ({ className, children }: { className: string; children: ReactNode }) => (
    <span className={cn('rounded-full px-2 py-0.5 text-[12px] font-bold', className)}>
        {children}
    </span>
);

const Line = ({ name, children }: { name: string; children: ReactNode }) => (
    <>
        <dt className="text-neutral-500">{name}</dt>
        <dd className="text-neutral-700">{children}</dd>
    </>
);

/** 기록 목록을 날짜마다 묶어 보여 준다 ("오늘 · 11월 30일 (월)" 머리 아래 그날 기록) */
export const ActivityGroups = ({
    activities,
    onVisitor,
    hideVisitor,
}: {
    activities: Activity[];
    onVisitor?: (visitorId: string) => void;
    hideVisitor?: boolean;
}) => {
    const groups: { day: string; items: Activity[] }[] = [];
    for (const activity of activities) {
        const day = formatDay(activity.at);
        const last = groups[groups.length - 1];
        if (last?.day === day) last.items.push(activity);
        else groups.push({ day, items: [activity] });
    }
    return (
        <div className="flex flex-col">
            {groups.map(({ day, items }) => (
                <section key={day} aria-label={day} className="mt-3 first:mt-1">
                    <h3 className="sticky top-0 z-[1] -mx-1 bg-surface/95 px-1 py-1.5 text-[13px] font-bold text-neutral-500 backdrop-blur">
                        {day}
                    </h3>
                    <ul>
                        {items.map((activity) => (
                            <ActivityRow
                                key={activity._id}
                                activity={activity}
                                onVisitor={onVisitor}
                                hideVisitor={hideVisitor}
                            />
                        ))}
                    </ul>
                </section>
            ))}
        </div>
    );
};

export default ActivityRow;
