import mongoose from 'mongoose';

// 방문자(브라우저 쿠키 semachi_vid 하나)에 관리자가 붙인 이름 (베타 의견 2026-11-30).
// _id가 방문자 id(UUID). 예: "홍길동 폰", "동방 PC". 관리자 화면의 모든 기록에 이 이름이 함께 보인다.
// 옛 서버(api.js)는 이 컬렉션을 모른다 (새로 생기는 것이라 같은 DB를 써도 문제없다)
export const VISITOR_LABEL_MAX = 30;

const visitorLabelSchema = new mongoose.Schema(
    {
        _id: String,
        label: String,
    },
    { timestamps: true, collection: 'visitor_labels' },
);

export const VisitorLabel = mongoose.model('VisitorLabel', visitorLabelSchema);

/** 방문자 id들 → { id: 이름 } (이름이 없는 방문자는 빠진다) */
export async function labelsOf(visitorIds: Iterable<string | null | undefined>) {
    const ids = [...new Set([...visitorIds].filter((id): id is string => !!id))];
    if (ids.length === 0) return {} as Record<string, string>;
    const rows = await VisitorLabel.find({ _id: { $in: ids } }).lean();
    return Object.fromEntries(rows.map((row) => [row._id, row.label ?? ''])) as Record<
        string,
        string
    >;
}
