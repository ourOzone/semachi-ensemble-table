import { useState } from 'react';
import { ChevronLeft } from 'lucide-react';
import { toast } from 'sonner';
import { useSetVisitorLabel, useVisitor } from '@/queries/admin';
import { ActivityGroups } from './activity-row';
import { Loading } from './activity-list';
import { formatDevice, formatTime } from './labels';
import VisitorBadge from './visitor-badge';
import { visitorName } from './visitor-name';

// 방문자 한 명 (관리자 화면, 백엔드 개편 B-7): 처음·마지막으로 본 때, 쓴 IP·기기, 기록,
// 같은 IP나 같은 기기를 쓴 다른 방문자 (쿠키를 지운 같은 사람일 수 있다: 짐작용 단서)
// 베타 의견 (2026-11-30): 이름 붙이기(이 브라우저가 누구인지), 쿠키 값에서 만든 별명·색, 기록은 날짜마다 묶음
const LABEL_MAX = 30;

interface VisitorDetailProps {
    visitorId: string;
    onVisitor: (visitorId: string) => void;
    onBack: () => void;
}

const VisitorDetail = ({ visitorId, onVisitor, onBack }: VisitorDetailProps) => {
    const { data, isPending, isError } = useVisitor(visitorId);
    const { nickname, color, code } = visitorName(visitorId);

    return (
        <section className="ui w-full rounded-card bg-surface p-4 shadow-card md:p-6">
            <div className="flex items-center gap-1">
                <button
                    type="button"
                    aria-label="뒤로"
                    className="-ml-2 inline-flex size-10 shrink-0 items-center justify-center rounded-full text-neutral-700 hover:bg-neutral-100"
                    onClick={onBack}
                >
                    <ChevronLeft className="size-6" aria-hidden />
                </button>
                <span
                    aria-hidden
                    className="mr-1 size-3.5 shrink-0 rounded-full"
                    style={{ backgroundColor: color }}
                />
                <h2 className="min-w-0 truncate text-[20px] font-bold text-ink">
                    {data?.label ?? nickname}
                </h2>
                <span className="ml-1.5 shrink-0 font-mono text-[13px] text-neutral-400">
                    #{code}
                </span>
            </div>
            {isPending ? (
                <Loading />
            ) : isError || !data ? (
                <p className="py-10 text-center text-[14px] text-neutral-500">기록이 없어요</p>
            ) : (
                <>
                    {/* 다시 불러와 이름이 바뀌면 입력칸도 새로 (key) */}
                    <LabelForm key={data.label ?? ''} visitorId={visitorId} label={data.label} />

                    <dl className="mt-4 grid grid-cols-[auto_1fr] gap-x-4 gap-y-1.5 text-[14px]">
                        <dt className="text-neutral-500">별명</dt>
                        <dd className="text-ink">
                            {nickname}{' '}
                            <span className="text-neutral-500">(쿠키 값에서 자동으로)</span>
                        </dd>
                        <dt className="text-neutral-500">처음 본 때</dt>
                        <dd className="text-ink">{formatTime(data.firstSeen)}</dd>
                        <dt className="text-neutral-500">마지막</dt>
                        <dd className="text-ink">{formatTime(data.lastSeen)}</dd>
                        <dt className="text-neutral-500">기록</dt>
                        <dd className="text-ink">{data.count}건</dd>
                        <dt className="text-neutral-500">IP</dt>
                        <dd className="break-all text-ink">{data.ips.join(', ') || '(모름)'}</dd>
                        <dt className="text-neutral-500">기기</dt>
                        <dd className="text-ink">
                            {data.devices.map(({ device, count }, i) => (
                                <div key={i}>
                                    {formatDevice(device) ?? '(모름)'} · {count}건
                                </div>
                            ))}
                        </dd>
                        <dt className="text-neutral-500">쿠키 값</dt>
                        <dd className="font-mono text-[13px] break-all text-neutral-500">
                            {visitorId}
                        </dd>
                    </dl>

                    <h3 className="mt-6 text-[16px] font-bold text-ink">
                        같은 IP·기기의 다른 방문자
                    </h3>
                    <p className="mt-0.5 text-[13px] break-keep text-neutral-500">
                        쿠키를 지웠거나 다른 브라우저로 연 같은 사람일 수 있어요. 학교 와이파이처럼
                        IP 하나를 여럿이 쓰기도 해서 확실하지는 않아요.
                    </p>
                    {data.related.length === 0 ? (
                        <p className="mt-1.5 text-[14px] text-neutral-500">없어요</p>
                    ) : (
                        <ul className="mt-1.5 flex flex-col gap-1.5 text-[14px]">
                            {data.related.map((other) => (
                                <li
                                    key={other.visitorId ?? 'none'}
                                    className="flex flex-wrap items-center gap-x-2"
                                >
                                    <VisitorBadge
                                        visitorId={other.visitorId}
                                        label={other.label}
                                        onVisitor={onVisitor}
                                    />
                                    <span className="text-[13px] text-neutral-500">
                                        {[
                                            other.sharedIps.length > 0 &&
                                                `같은 IP ${other.sharedIps.join(', ')}`,
                                            other.sameDevice && '같은 기기',
                                        ]
                                            .filter(Boolean)
                                            .join(' · ')}{' '}
                                        · {other.count}건 · 마지막 {formatTime(other.lastSeen)}
                                    </span>
                                </li>
                            ))}
                        </ul>
                    )}

                    <h3 className="mt-6 text-[16px] font-bold text-ink">기록 (최근 200건)</h3>
                    <ActivityGroups activities={data.activities} hideVisitor />
                </>
            )}
        </section>
    );
};

/** 이 방문자(브라우저)에 이름 붙이기. 비우고 저장하면 지운다 */
const LabelForm = ({ visitorId, label }: { visitorId: string; label?: string | null }) => {
    const [value, setValue] = useState(label ?? '');
    const save = useSetVisitorLabel();
    const changed = value.trim() !== (label ?? '');

    return (
        <form
            className="mt-3 flex gap-2"
            onSubmit={(e) => {
                e.preventDefault();
                if (!changed) return;
                save.mutate(
                    { visitorId, label: value.trim() },
                    {
                        onSuccess: () =>
                            toast.success(value.trim() ? '이름을 붙였어요.' : '이름을 지웠어요.'),
                        onError: () =>
                            toast.error('저장하지 못했어요. 잠시 후 다시 시도해 주세요.'),
                    },
                );
            }}
        >
            <input
                aria-label="이 방문자 이름"
                placeholder="이름 붙이기 (예: 홍길동 폰)"
                maxLength={LABEL_MAX}
                value={value}
                onChange={(e) => setValue(e.target.value)}
                className="h-10 min-w-0 flex-1 rounded-xl border border-neutral-200 bg-surface px-3 text-[14px] text-ink"
            />
            <button
                type="submit"
                disabled={!changed || save.isPending}
                className="h-10 shrink-0 rounded-xl bg-ink px-4 text-[14px] font-bold text-on-ink disabled:opacity-40"
            >
                저장
            </button>
        </form>
    );
};

export default VisitorDetail;
