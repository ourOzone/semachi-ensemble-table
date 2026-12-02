import { useEffect, useRef, useState, type ReactNode, type RefObject } from 'react';
import { LayoutGrid, Pin, X } from 'lucide-react';
import { AddPill } from '@/components/ui/add-pill';
import { cn } from '@/lib/utils';
import { EVENT_STRIPES } from '@/styles/patterns';
import { Skeleton } from '@/components/ui/skeleton';

/** 불러오는 동안의 회색 알약 폭 (팀 이름 길이처럼 들쭉날쭉하게) */
const SKELETON_WIDTHS = [64, 92, 58, 84, 70, 100, 60, 78];

// 팀 목록 (View 개편 V-2).
// - PC(md 이상): 모두 펼쳐 보여준다 ("전체" 버튼 없음)
// - 모바일: 한 줄을 좌우로 밀어 본다. 밀기 시작하면 "전체" 버튼이 아이콘만 남고, 맨 왼쪽까지 돌아오면 글자가 다시 나온다.
//   "전체"를 누르면 화면 폭 전체로 펼치고, 펼친 동안 버튼은 "닫기"가 된다. (높이만 부드럽게 바뀜. 투명도 애니메이션은 흰색으로 깜빡여 뺐다)
// - V-3 1차: "팀 추가"는 목록 맨 끝(펼치거나 끝까지 밀어야 보였다) → 머리 줄 오른쪽. 팀 아닌 일정은 묶음(소모임 / 회의 등)마다
//   새 줄에서 시작하고(펼쳤을 때·PC), 합주판 블록과 같은 줄무늬
// - 베타 의견 (2026-11-30): "팀" 제목을 지우고, 혼자 한 줄을 차지하던 "팀 추가"를 팀 목록 줄의 오른쪽 끝으로.
//   모바일에서 밀고 있는 동안은 "전체"처럼 + 원만 남는다. 펼치면 "닫기" 바로 뒤

export interface Chip {
    key: string;
    name: string;
    color: string;
    onClick: () => void;
    /** 팀 아닌 일정: 합주판 블록과 같은 줄무늬 */
    striped?: boolean;
    /** 맨 앞에 고정한 팀 (V-3 11차): 이름 앞에 작은 핀 */
    pinned?: boolean;
}

interface TeamChipsProps {
    teams: Chip[];
    /** 팀 아닌 일정 묶음 (소모임, 회의 등). 팀 뒤에 이어서, 펼쳤을 때(PC는 항상)는 묶음마다 새 줄에서 시작 */
    eventGroups: Chip[][];
    onAddTeam: () => void;
    /** 처음 불러오는 중: 칩 대신 회색 알약 (V-3 1차) */
    loading?: boolean;
}

// 누르는 느낌: 마우스를 올리면(마우스가 있는 기기만) 색이 살짝 진해지고, 누르면 살짝 작아진다
const pressable = 'transition-[filter,background-color,scale] duration-150 active:scale-[0.97]';

const chipBase = cn(
    'inline-flex h-8 shrink-0 items-center gap-1 rounded-full px-3 text-sm font-medium whitespace-nowrap md:h-9 md:px-4 md:text-[15px]',
    pressable,
);

const TeamChips = ({ teams, eventGroups, onAddTeam, loading = false }: TeamChipsProps) => {
    const [expanded, setExpanded] = useState(false);
    const [scrolled, setScrolled] = useState(false);
    const { innerRef, style: heightStyle } = useAnimatedHeight();
    // 팀을 고정하거나 풀면(V-3 11차) 맨 앞으로 옮겨 간 팀이 보이게 한 줄 목록을 처음부터 보여준다
    // (목록을 key로 새로 그려 밀어 둔 위치를 버린다. 왼쪽 흐림도 함께 끈다)
    const pinnedKey = teams
        .filter((chip) => chip.pinned)
        .map((chip) => chip.key)
        .join(',');
    const [prevPinnedKey, setPrevPinnedKey] = useState(pinnedKey);
    if (pinnedKey !== prevPinnedKey) {
        setPrevPinnedKey(pinnedKey);
        setScrolled(false);
    }

    const allButton = (
        <button
            type="button"
            aria-expanded={expanded}
            onClick={() => {
                setExpanded((prev) => !prev);
                setScrolled(false);
            }}
            className={cn(
                'inline-flex h-8 shrink-0 items-center rounded-full border border-neutral-300 bg-neutral-100 px-2.5 text-sm font-medium text-ink hover:bg-neutral-200 md:hidden',
                pressable,
            )}
        >
            {expanded ? (
                <>
                    <X className="size-3.5 shrink-0" aria-hidden />
                    <span className="ml-1 whitespace-nowrap">닫기</span>
                </>
            ) : (
                <>
                    <LayoutGrid className="size-3.5 shrink-0" aria-hidden />
                    {/* 밀고 있는 동안은 아이콘만 (글자는 폭을 0으로 줄여 숨긴다: 접근성 이름은 그대로) */}
                    <span
                        className={cn(
                            'overflow-hidden whitespace-nowrap transition-[max-width,opacity,margin] duration-200',
                            scrolled ? 'ml-0 max-w-0 opacity-0' : 'ml-1 max-w-24 opacity-100',
                        )}
                    >
                        전체 <span className="text-neutral-500">{teams.length}</span>
                    </span>
                </>
            )}
        </button>
    );

    const chips: ReactNode = (
        <>
            {teams.map((chip) => (
                <ChipButton key={chip.key} chip={chip} />
            ))}
            {eventGroups.map((group, idx) => (
                <div key={idx} className="contents">
                    {/* 펼쳤을 때(PC는 항상)는 묶음마다 새 줄에서 시작 */}
                    <div
                        aria-hidden
                        className={cn('hidden basis-full md:block', expanded && 'block')}
                    />
                    {group.map((chip) => (
                        <ChipButton key={chip.key} chip={chip} />
                    ))}
                </div>
            ))}
        </>
    );

    // 모바일은 "전체" 버튼과 같은 테두리 (베타 의견 2026-12-02). PC는 "전체"가 없어 테두리 없이 (크기는 같게 투명 테두리)
    const addButton = (
        <AddPill
            label="팀 추가"
            onClick={onAddTeam}
            compact={scrolled}
            className="border border-neutral-300 md:border-transparent"
        />
    );

    return (
        <>
            {/*
              팀 목록 판 (V-3 2차): 다크 모드에서 쨍한 팀 색이 아주 어두운 카드 바로 위에 있으면 강해 보여, 한 단계 밝은 바탕을 깐다.
              밝은 모드도 카드보다 흐린 회색 판으로 묶는다 (9차, 사용자 요청). 음수 여백 = 안쪽 여백이라 판이 칩 줄과 맞는다
            */}
            <div className="-mx-2 rounded-[20px] bg-chip-panel p-2 md:-mx-3 md:p-3">
                <TeamList heightStyle={heightStyle} innerRef={innerRef}>
                    {loading ? (
                        <div aria-busy className="flex gap-1.5 overflow-hidden md:flex-wrap">
                            {SKELETON_WIDTHS.map((width, idx) => (
                                <Skeleton
                                    key={idx}
                                    className="h-8 shrink-0 rounded-full md:h-9"
                                    style={{ width }}
                                />
                            ))}
                        </div>
                    ) : expanded ? (
                        // 펼침: "전체" 버튼도 같은 줄에 두어 버튼 아래까지 화면 폭 전체로 줄바꿈
                        <div className="flex flex-wrap gap-1.5">
                            {allButton}
                            {addButton}
                            {chips}
                        </div>
                    ) : (
                        <div className="flex items-center gap-1.5">
                            {allButton}
                            <div
                                key={pinnedKey}
                                onScroll={(e) => setScrolled(e.currentTarget.scrollLeft > 0)}
                                className={cn(
                                    'flex min-w-0 flex-1 gap-1.5 overflow-x-auto [scrollbar-width:none] mask-r-from-88% mask-r-to-100% md:flex-wrap md:overflow-visible md:mask-none [&::-webkit-scrollbar]:hidden',
                                    // 밀어서 왼쪽이 "전체" 버튼 밑으로 들어가는 동안은 왼쪽도 같은 폭으로 흐리게
                                    scrolled && 'mask-l-from-88% mask-l-to-100%',
                                )}
                            >
                                {chips}
                            </div>
                            {/* 오른쪽 끝 (PC는 여러 줄로 펼쳐지므로 첫 줄 높이에 맞춰 위로) */}
                            <div className="shrink-0 self-start">{addButton}</div>
                        </div>
                    )}
                </TeamList>
            </div>
        </>
    );
};

/** 펼침·접힘에 높이가 부드럽게 바뀌는 바깥 틀. 안쪽이 "팀 목록" 묶음 (테스트·읽기 프로그램용 이름) */
function TeamList({
    heightStyle,
    innerRef,
    children,
}: {
    heightStyle: { height: number } | undefined;
    innerRef: RefObject<HTMLDivElement | null>;
    children: ReactNode;
}) {
    return (
        <div
            className="overflow-hidden transition-[height] duration-300 ease-out"
            style={heightStyle}
        >
            <div ref={innerRef} role="group" aria-label="팀 목록">
                {children}
            </div>
        </div>
    );
}

function ChipButton({ chip }: { chip: Chip }) {
    return (
        <button
            type="button"
            onClick={chip.onClick}
            className={cn(chipBase, 'text-white hover:brightness-90')}
            style={{
                backgroundColor: chip.color,
                ...(chip.striped && { backgroundImage: EVENT_STRIPES }),
            }}
        >
            {chip.pinned && (
                <Pin className="-ml-0.5 size-3.5 shrink-0 fill-current" aria-label="고정" />
            )}
            {chip.name}
        </button>
    );
}

/**
 * 안쪽 내용의 높이를 재서 바깥 요소에 픽셀 높이로 준다 (height: auto는 transition이 안 되므로).
 * ResizeObserver가 없는 환경(테스트의 jsdom)에서는 높이를 정하지 않는다
 */
function useAnimatedHeight() {
    const innerRef = useRef<HTMLDivElement>(null);
    const [height, setHeight] = useState<number>();

    useEffect(() => {
        const inner = innerRef.current;
        if (!inner || typeof ResizeObserver === 'undefined') return;
        const observer = new ResizeObserver(() => setHeight(inner.offsetHeight));
        observer.observe(inner);
        return () => observer.disconnect();
    }, []);

    return { innerRef, style: height === undefined ? undefined : { height } };
}

export default TeamChips;
