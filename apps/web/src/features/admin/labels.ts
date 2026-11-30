// 관리자 화면에서 활동 기록을 사람이 읽을 말로 (백엔드 개편 B-7)
import dayjs from 'dayjs';
import type { Activity } from '@/api/admin';
import { days, idx2hour } from '@/constants/index';

const ACTION_LABELS: Record<string, string> = {
    visit: '방문',
    'team.create': '팀 만들기',
    'team.update': '팀 수정',
    'team.delete': '팀 삭제',
    // 서버의 정리 작업이 날짜가 지난 것을 지움 (백엔드 개편 B-9). 방문자 없음
    'team.expire': '팀 자동 삭제',
    'ensemble.create': '합주 잡기',
    'ensemble.update': '합주 수정',
    'ensemble.delete': '합주 삭제',
    'ensemble.expire': '합주 자동 삭제',
    'note.create': '날적이 남기기',
    'note.delete': '날적이 삭제',
    'notice.create': '공지 올리기',
    'notice.delete': '공지 삭제',
    'pin.check': 'PIN 확인',
    'admin.login': '관리자 로그인',
    'admin.master-pin': '마스터 PIN 바꾸기',
};

/** 거르기 목록 (동작 앞부분) */
// "-visit" = 방문 빼고 모두 (기본, 베타 의견 2026-11-30: 방문이 가장 많아 다른 일을 가린다. 방문은 방문자 탭에서 본다)
export const ACTION_FILTERS: [value: string, label: string][] = [
    ['-visit', '방문 빼고 모두'],
    ['', '모든 동작 (방문 포함)'],
    ['visit', '방문'],
    ['team', '팀'],
    ['ensemble', '합주'],
    ['note', '날적이'],
    ['notice', '공지'],
    ['pin', 'PIN 확인'],
    ['admin', '관리자'],
];

export const RESULT_LABELS: Record<string, string> = {
    ok: '성공',
    'wrong-pin': 'PIN 틀림',
    'not-found': '대상 없음',
    blocked: '막힘',
    error: '오류',
};

export const RESULT_FILTERS: [value: string, label: string][] = [
    ['', '모든 결과'],
    ...Object.entries(RESULT_LABELS),
];

export const actionLabel = (action: string) => ACTION_LABELS[action] ?? action;

/** 어떤 PIN으로: 팀 PIN·글 PIN(대상의 PIN) 또는 마스터 PIN. PIN 값은 서버도 모른다 */
export function pinLabel({ pin, target }: Pick<Activity, 'pin' | 'target'>) {
    if (pin === 'master') return '마스터 PIN';
    if (pin === 'own') return target?.kind === 'note' ? '글 PIN' : '팀 PIN';
    return undefined;
}

/** "11/27 14:03:22" (이 기기의 시간대: 한국) */
export const formatTime = (iso: string) => dayjs(iso).format('M/D HH:mm:ss');

/** 기록 줄의 시각 "14:03" (날짜는 묶음 머리에) */
export const formatClock = (iso: string) => dayjs(iso).format('HH:mm');

/** 날짜 묶음 머리: "오늘 · 11월 30일 (월)", "어제 · …", "11월 28일 (토)", 올해가 아니면 "2025년 …" */
export function formatDay(iso: string, now = dayjs()) {
    const day = dayjs(iso).startOf('day');
    const today = now.startOf('day');
    const date = `${day.year() === today.year() ? '' : `${day.year()}년 `}${day.month() + 1}월 ${day.date()}일 (${days[(day.day() + 6) % 7]})`;
    if (day.isSame(today)) return `오늘 · ${date}`;
    if (day.isSame(today.subtract(1, 'day'))) return `어제 · ${date}`;
    return date;
}

/** "마지막 3분 전" 같은 상대 시각 (방문자 목록) */
export function formatAgo(iso: string, now = dayjs()) {
    const minutes = now.diff(dayjs(iso), 'minute');
    if (minutes < 1) return '방금';
    if (minutes < 60) return `${minutes}분 전`;
    const hoursAgo = Math.floor(minutes / 60);
    if (hoursAgo < 24) return `${hoursAgo}시간 전`;
    const daysAgo = Math.floor(hoursAgo / 24);
    if (daysAgo < 30) return `${daysAgo}일 전`;
    return dayjs(iso).format('YYYY-MM-DD');
}

/** "모바일 · iOS 18.1 · Safari 18" */
export function formatDevice(device: Activity['device'] | null | undefined) {
    if (!device) return undefined;
    const kind = { mobile: '모바일', tablet: '태블릿', desktop: 'PC', bot: '봇' }[
        device.kind ?? ''
    ];
    return [kind, device.os, device.browser].filter(Boolean).join(' · ') || undefined;
}

/** 사람이 아니라 서버가 스스로 한 일 (정리 작업, B-9) */
export const isSystemAction = (action: string) => action.endsWith('.expire');

// 자세히 보기의 칸 이름·값 (베타 의견 2026-11-30, 이전: 서버 필드 이름 desc·startTime·nextDate와 값 그대로)
const FIELD_LABELS: Record<string, string> = {
    name: '팀명',
    type: '팀 종류',
    publishDate: '만든 날',
    teamName: '팀',
    teamId: '팀 id',
    day: '요일',
    startTime: '시작',
    endTime: '끝',
    repeat: '반복',
    nextDate: '날짜',
    text: '내용',
    content: '내용',
    ensembles: '함께 지운 합주',
};
/** 팀 desc 7칸 (팀 정보 Drawer와 같은 순서) */
const DESC_LABELS = ['보컬', '기타', '베이스', '드럼', '키보드', '매니저', '셋리스트'];
const HIDDEN_FIELDS = ['createdAt', 'updatedAt', 'id'];

const fieldLabel = (key: string, kind: string | undefined) => {
    const desc = /^desc\.(\d)$/.exec(key);
    if (desc) return DESC_LABELS[Number(desc[1])] ?? key;
    if (key === 'due') return kind === 'ensemble' ? '반복 종료' : '자동 삭제';
    return FIELD_LABELS[key] ?? key;
};

const show = (key: string, value: unknown) => {
    if (value === undefined || value === null || value === '') return '(없음)';
    if (key === 'startTime' && typeof value === 'number') return idx2hour[value] ?? String(value);
    if (key === 'endTime' && typeof value === 'number') return idx2hour[value + 1] ?? String(value);
    if (key === 'day' && typeof value === 'number') return `${days[value] ?? value}요일`;
    if (key === 'repeat' && typeof value === 'boolean') return value ? '매주 반복' : '한 번만';
    if (typeof value === 'string' && /^\d{4}-\d{2}-\d{2}/.test(value)) {
        const date = dayjs(value);
        if (key === 'due' && date.year() >= 2099) return '없음 (계속)';
        const weekday = days[(date.day() + 6) % 7];
        return key === 'due'
            ? `${date.format('YYYY-MM-DD')} (${weekday})`
            : `${date.format('YYYY-MM-DD')} (${weekday}) ${date.format('HH:mm')}`;
    }
    if (Array.isArray(value)) return value.map((v) => (v === '' ? '·' : String(v))).join(', ');
    if (typeof value === 'object') return JSON.stringify(value);
    return String(value);
};

/** 팀 desc(7칸 배열)를 칸마다 펼친다: "보컬: A → B"처럼 바뀐 칸만 보이게 */
function flatten(doc: Record<string, unknown>) {
    const out: Record<string, unknown> = {};
    for (const [key, value] of Object.entries(doc)) {
        if (HIDDEN_FIELDS.includes(key)) continue;
        if (key === 'desc' && Array.isArray(value)) {
            value.forEach((slot, i) => (out[`desc.${i}`] = slot));
        } else out[key] = value;
    }
    return out;
}

/** 수정 전·후에서 바뀐 것만 "칸 이름: 전 → 후" (kind: 대상 종류, team·ensemble 등) */
export function changes(before: Activity['before'], after: Activity['after'], kind?: string) {
    if (!before || !after) return [];
    const from = flatten(before);
    const to = flatten(after);
    const keys = [...new Set([...Object.keys(from), ...Object.keys(to)])];
    return keys
        .filter((key) => JSON.stringify(from[key]) !== JSON.stringify(to[key]))
        .map((key) => ({
            key,
            label: fieldLabel(key, kind),
            from: show(key, from[key]),
            to: show(key, to[key]),
        }));
}

/** 만든 내용·지운 내용을 "칸 이름: 값" 줄로 (빈 칸은 빼고, 목록 필드 ensembles 등은 개수만) */
export function fields(doc: Record<string, unknown> | undefined, kind?: string) {
    if (!doc) return [];
    return Object.entries(flatten(doc))
        .filter(([, value]) => value !== '' && value !== null && value !== undefined)
        .map(([key, value]) => ({
            key,
            label: fieldLabel(key, kind),
            value:
                Array.isArray(value) && value.some((v) => typeof v === 'object')
                    ? `${value.length}건`
                    : show(key, value),
        }));
}
