// 방문자(브라우저 쿠키 하나)를 화면에 보여 주는 짧은 표시 (관리자 화면, 베타 의견 2026-11-30).
// 이전: 쿠키 값(UUID) 앞 8자리. → 앞 4자리 코드 + 같은 쿠키면 늘 같은 색 동그라미 (쿠키 값에서 계산, 서버에 저장하지 않음).
// 4자리는 겹칠 수 있다(16⁴ = 65,536가지): 확실히 하려면 자세히·방문자 화면의 쿠키 값 전체를 본다

/** 동그라미 색 (밝은·어두운 모드 모두 흰 바탕·검은 바탕에서 보이는 중간 밝기) */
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

/** 쿠키 값 앞 4자리 "0b8a" */
export const visitorCode = (visitorId: string) => visitorId.slice(0, 4);

/** 같은 쿠키는 늘 같은 색 */
export const visitorColor = (visitorId: string) => COLORS[hash(visitorId) % COLORS.length]!;
