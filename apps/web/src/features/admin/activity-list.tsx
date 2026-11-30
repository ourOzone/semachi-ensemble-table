import { useState } from 'react';
import { LoaderCircle } from 'lucide-react';
import { useActivities } from '@/queries/admin';
import { ActivityGroups } from './activity-row';
import { ACTION_FILTERS, RESULT_FILTERS } from './labels';

// 활동 기록 찾기 (관리자 화면, 백엔드 개편 B-7): 동작·결과·IP로 거르고 50건씩 "더 보기"
// 베타 의견 (2026-11-30): 날짜마다 묶음, 기본은 방문 빼고 (방문은 방문자 탭), 누가 = 방문자 이름
const ActivityList = ({ onVisitor }: { onVisitor: (visitorId: string) => void }) => {
    const [action, setAction] = useState('-visit');
    const [result, setResult] = useState('');
    const [ip, setIp] = useState('');
    const query = useActivities(
        action === '-visit'
            ? { exclude: 'visit', result, ip: ip.trim() }
            : { action, result, ip: ip.trim() },
    );
    const activities = query.data?.pages.flat() ?? [];

    return (
        <section className="ui w-full rounded-card bg-surface p-4 shadow-card md:p-6">
            <h2 className="sr-only">활동 기록</h2>
            <div className="flex flex-wrap gap-2">
                <Select label="동작" value={action} options={ACTION_FILTERS} onChange={setAction} />
                <Select label="결과" value={result} options={RESULT_FILTERS} onChange={setResult} />
                <input
                    aria-label="IP"
                    placeholder="IP"
                    value={ip}
                    onChange={(e) => setIp(e.target.value)}
                    className="h-10 w-40 rounded-xl border border-neutral-200 bg-surface px-3 text-[14px] text-ink"
                />
            </div>
            {query.isPending ? (
                <Loading />
            ) : activities.length === 0 ? (
                <p className="py-10 text-center text-[14px] text-neutral-500">기록이 없어요</p>
            ) : (
                <ActivityGroups activities={activities} onVisitor={onVisitor} />
            )}
            {query.hasNextPage && (
                <button
                    type="button"
                    disabled={query.isFetchingNextPage}
                    className="mt-3 h-11 w-full rounded-xl bg-neutral-100 text-[14px] font-bold text-neutral-700 hover:bg-neutral-200"
                    onClick={() => void query.fetchNextPage()}
                >
                    {query.isFetchingNextPage ? '불러오는 중…' : '더 보기 (50건씩)'}
                </button>
            )}
            {activities.length > 0 && !query.hasNextPage && (
                <p className="mt-3 text-center text-[13px] text-neutral-400">
                    끝이에요. 기록은 1년 동안 남아요
                </p>
            )}
        </section>
    );
};

export const Select = ({
    label,
    value,
    options,
    onChange,
}: {
    label: string;
    value: string;
    options: [string, string][];
    onChange: (value: string) => void;
}) => (
    <select
        aria-label={label}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="h-10 rounded-xl border border-neutral-200 bg-surface px-3 text-[14px] text-ink"
    >
        {options.map(([optionValue, optionLabel]) => (
            <option key={optionValue} value={optionValue}>
                {optionLabel}
            </option>
        ))}
    </select>
);

export const Loading = () => (
    <p className="flex items-center justify-center gap-1.5 py-10 text-[14px] text-neutral-500">
        <LoaderCircle className="size-4 animate-spin" aria-hidden />
        불러오는 중…
    </p>
);

export default ActivityList;
