// 방문자(브라우저 쿠키 하나)를 사람이 알아보는 이름으로 (관리자 화면, 베타 의견 2026-11-30).
// 이전: 쿠키 값(UUID) 앞 8자리 "0b8a5c7e"만 보여 무엇인지·누가 같은지 알기 어려웠다.
// 같은 쿠키는 늘 같은 별명·같은 색이 나온다 (쿠키 값에서 계산, 서버에 저장하지 않음).
// 별명은 겹칠 수 있어(16×16×8가지) 짧은 코드(쿠키 값 앞 4자리)를 함께 보여 준다. 관리자가 붙인 이름이 있으면 그것이 먼저

const ADJECTIVES = [
    '졸린',
    '신난',
    '수줍은',
    '용감한',
    '느긋한',
    '바쁜',
    '조용한',
    '씩씩한',
    '배고픈',
    '행복한',
    '엉뚱한',
    '차분한',
    '반짝이는',
    '부지런한',
    '다정한',
    '시끄러운',
] as const;

const NOUNS = [
    '드럼',
    '베이스',
    '기타',
    '키보드',
    '보컬',
    '카혼',
    '탬버린',
    '앰프',
    '피크',
    '메트로놈',
    '스틱',
    '마이크',
    '하모니카',
    '우쿨렐레',
    '심벌',
    '캐스터네츠',
] as const;

/** 별명 앞의 동그라미 색 (밝은·어두운 모드 모두 흰 바탕·검은 바탕에서 보이는 중간 밝기) */
const COLORS = [
    '#e5484d',
    '#f76b15',
    '#d6a700',
    '#30a46c',
    '#12a594',
    '#0090ff',
    '#6e56cf',
    '#d6409f',
] as const;

/** 문자열 → 32비트 해시 (FNV-1a). 같은 값이면 늘 같은 결과 */
function hash(value: string) {
    let h = 0x811c9dc5;
    for (let i = 0; i < value.length; i++) {
        h ^= value.charCodeAt(i);
        h = Math.imul(h, 0x01000193);
    }
    return h >>> 0;
}

export interface VisitorName {
    /** "졸린 드럼" */
    nickname: string;
    /** 동그라미 색 */
    color: string;
    /** 쿠키 값 앞 4자리 "0b8a" (별명이 겹칠 때 구분) */
    code: string;
}

export function visitorName(visitorId: string): VisitorName {
    const h = hash(visitorId);
    return {
        nickname: `${ADJECTIVES[h % 16]} ${NOUNS[(h >>> 4) % 16]}`,
        color: COLORS[(h >>> 8) % 8]!,
        code: visitorId.slice(0, 4),
    };
}
