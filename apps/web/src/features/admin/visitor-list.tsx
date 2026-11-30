import { useState } from 'react';
import { useVisitors } from '@/queries/admin';
import { Loading } from './activity-list';
import { formatAgo, formatDevice } from './labels';
import VisitorBadge from './visitor-badge';

// 방문자 목록 (관리자 화면, 베타 의견 2026-11-30): 브라우저(쿠키) 하나가 한 줄, 마지막으로 본 때가 최근인 것부터 50명씩.
// 쿠키 값(화면의 4글자)이나 IP 앞부분으로 찾는다. 누르면 그 방문자의 기록·같은 IP나 기기의 다른 방문자
const VisitorList = ({ onVisitor }: { onVisitor: (visitorId: string) => void }) => {
    const [search, setSearch] = useState('');
    const query = useVisitors(search.trim());
    const visitors = query.data?.pages.flat() ?? [];

    return (
        <section className="ui w-full rounded-card bg-surface p-4 shadow-card md:p-6">
            <h2 className="sr-only">방문자</h2>
            <input
                aria-label="방문자 찾기"
                placeholder="쿠키 4글자 또는 IP로 찾기"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="h-10 w-full max-w-60 rounded-xl border border-neutral-200 bg-surface px-3 text-[14px] text-ink"
            />
            {query.isPending ? (
                <Loading />
            ) : visitors.length === 0 ? (
                <p className="py-10 text-center text-[14px] text-neutral-500">방문자가 없어요</p>
            ) : (
                <ul className="mt-2">
                    {visitors.map((row) => (
                        <li
                            key={row.visitorId}
                            className="flex items-start gap-3 border-b border-neutral-100 py-2.5 last:border-b-0"
                        >
                            <div className="min-w-0 flex-1">
                                <VisitorBadge
                                    visitorId={row.visitorId}
                                    onVisitor={onVisitor}
                                    className="text-[15px]"
                                />
                                <p className="mt-0.5 flex flex-wrap gap-x-2 text-[13px] text-neutral-500">
                                    <span>{formatDevice(row.device) ?? '기기 모름'}</span>
                                    {row.lastIp && (
                                        <span className="tabular-nums">
                                            {row.lastIp}
                                            {row.ipCount > 1 && ` 외 IP ${row.ipCount - 1}개`}
                                        </span>
                                    )}
                                    <span>기록 {row.count}건</span>
                                    {row.pinFailures > 0 && (
                                        <span className="font-bold text-red-600">
                                            PIN 틀림 {row.pinFailures}번
                                        </span>
                                    )}
                                </p>
                            </div>
                            <span className="shrink-0 pt-0.5 text-[13px] text-neutral-500">
                                {formatAgo(row.lastSeen)}
                            </span>
                        </li>
                    ))}
                </ul>
            )}
            {query.hasNextPage && (
                <button
                    type="button"
                    disabled={query.isFetchingNextPage}
                    className="mt-3 h-11 w-full rounded-xl bg-neutral-100 text-[14px] font-bold text-neutral-700 hover:bg-neutral-200"
                    onClick={() => void query.fetchNextPage()}
                >
                    {query.isFetchingNextPage ? '불러오는 중…' : '더 보기 (50명씩)'}
                </button>
            )}
        </section>
    );
};

export default VisitorList;
