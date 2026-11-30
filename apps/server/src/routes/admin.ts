// 관리자 API (B-6·B-7). 관리자 화면(웹 /admin)이 부른다. 마스터 PIN으로 로그인한다 (사용자 결정)
// - POST /admin/login { pin } → 맞으면 관리자 쿠키 (lib/admin-session, 12시간). 틀린 횟수는 "마스터"로 센다
// - GET /admin/session → { admin } (화면이 로그인 상태를 묻는다), POST /admin/logout
// - 로그인해야 하는 것: 활동 기록 찾기, 방문자 목록, 방문자 한 명의 기록과 같은 IP·기기의 다른 방문자, 방문자 이름 붙이기,
//   요약, 마스터 PIN 바꾸기
// - 방문자 = 브라우저 쿠키(semachi_vid, 1년) 하나. IP는 와이파이·데이터에 따라 바뀌지만 쿠키는 그 브라우저에서 그대로라
//   같은 사람을 이어 보는 기준이다. 관리자가 붙인 이름(visitor_labels)을 기록마다 visitorLabel로 함께 보낸다 (베타 의견 2026-11-30)
// 활동 기록에는 IP·기기 같은 사람을 짐작할 수 있는 정보가 있어 관리자만 본다
import express, { type RequestHandler } from 'express';
import type { RecordActivity } from '../lib/activity.ts';
import type { AdminSessions } from '../lib/admin-session.ts';
import { sendError } from '../lib/errors.ts';
import { MASTER_PIN_FORMAT, type PinAuth } from '../lib/pin-auth.ts';
import type { PinCheck } from '../lib/pin-check.ts';
import { pinTarget, type PinGuard } from '../lib/pin-guard.ts';
import { sendInvalid } from '../lib/validate.ts';
import { VISITOR_ID_RE } from '../middleware/visitor.ts';
import { Activity } from '../models/activity.ts';
import { labelsOf, VISITOR_LABEL_MAX, VisitorLabel } from '../models/visitor-label.ts';

const DAY = 24 * 60 * 60 * 1000;

/** 쿼리의 문자열 값만 (배열·객체로 오면 무시) */
const text = (value: unknown) => (typeof value === 'string' && value !== '' ? value : undefined);

/** 쿼리의 limit (기본·최대) */
const limitOf = (value: unknown, fallback: number, max: number) =>
    Math.min(Math.max(Number(text(value) ?? fallback) || fallback, 1), max);

/** 정규식 특수 문자를 글자 그대로 */
const escapeRegex = (value: string) => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/** 방문자 id가 있는 것들에 관리자가 붙인 이름(visitorLabel)을 더한다 */
async function withLabels<T extends { visitorId?: string | null }>(rows: T[]) {
    const labels = await labelsOf(rows.map((row) => row.visitorId));
    return rows.map((row) => ({
        ...row,
        visitorLabel: (row.visitorId && labels[row.visitorId]) || null,
    }));
}

export function adminRouter({
    pins,
    guard,
    pinCheck,
    activity,
    sessions,
}: {
    pins: PinAuth;
    guard: PinGuard;
    pinCheck: PinCheck;
    activity: RecordActivity;
    sessions: AdminSessions;
}) {
    const router = express.Router();

    const requireAdmin: RequestHandler = (req, res, next) => {
        if (sessions.isAdmin(req)) return next();
        sendError(res, 'ADMIN_LOGIN_REQUIRED');
    };

    router.get('/admin/session', (req, res) => {
        res.json({ admin: sessions.isAdmin(req) });
    });

    router.post('/admin/login', async (req, res) => {
        const entry = { action: 'admin.login', target: { kind: 'master' } } as const;
        if (guard.rejectIfBlocked(req, res, pinTarget.master)) {
            await activity(req, { ...entry, result: 'blocked' });
            return;
        }
        const ok = await pins.isMaster(req.body.pin);
        guard.record(req, res, pinTarget.master, ok);
        await activity(req, {
            ...entry,
            ...(ok && { pin: 'master' }),
            result: ok ? 'ok' : 'wrong-pin',
        });
        if (!ok) return sendError(res, 'WRONG_PIN');
        sessions.issue(res);
        res.json({ admin: true });
    });

    router.post('/admin/logout', (_req, res) => {
        sessions.clear(res);
        res.json({ admin: false });
    });

    // 활동 기록 찾기 (최근 것부터). 거르기: 방문자 id·IP·동작(앞부분 일치, 예: "team")·대상 id·결과·PIN 종류·서버,
    // exclude=visit: 그 동작 빼고 (방문은 기록이 가장 많아 다른 일을 가린다, 베타 의견 2026-11-30)
    // before(시각)보다 이전 것만 → 더 보기. limit 최대 200
    router.get('/admin/activities', requireAdmin, async (req, res) => {
        const q = req.query;
        const filter: Record<string, unknown> = {};
        for (const [param, field] of [
            ['visitorId', 'visitorId'],
            ['ip', 'ip'],
            ['targetId', 'target.id'],
            ['result', 'result'],
            ['pin', 'pin'],
            ['env', 'env'],
        ] as const) {
            const value = text(q[param]);
            if (value) filter[field] = value;
        }
        const action = text(q.action);
        const exclude = text(q.exclude);
        if (action || exclude) {
            filter.action = {
                ...(action && { $regex: `^${action.replace(/[^a-z.-]/gi, '')}` }),
                ...(exclude && { $ne: exclude }),
            };
        }
        const before = text(q.before);
        if (before && !Number.isNaN(Date.parse(before))) filter.at = { $lt: new Date(before) };
        const limit = limitOf(q.limit, 100, 200);

        const activities = await Activity.find(filter).sort({ at: -1 }).limit(limit).lean();
        res.json({ activities: await withLabels(activities) });
    });

    // 방문자 목록 (마지막으로 본 때가 최근인 것부터, 베타 의견 2026-11-30): 브라우저 쿠키 하나가 한 줄.
    // 처음·마지막으로 본 때, 기록 수, 마지막 IP와 쓴 IP 수, 마지막 기기, PIN 틀림·막힘 수, 관리자가 붙인 이름.
    // label=…: 붙인 이름에 그 글자가 들어간 방문자만. before(마지막으로 본 때)보다 이전 것만 → 더 보기. limit 최대 100
    // 활동 기록 전체(1년)를 방문자별로 묶는다: 동아리 규모(1년 수만 건)에서는 충분히 빠르다
    router.get('/admin/visitors', requireAdmin, async (req, res) => {
        const q = req.query;
        const limit = limitOf(q.limit, 50, 100);
        const match: Record<string, unknown> = { visitorId: { $ne: null } };
        const label = text(q.label)?.trim();
        if (label) {
            const ids = (
                await VisitorLabel.find({
                    label: { $regex: escapeRegex(label), $options: 'i' },
                }).lean()
            ).map((row) => row._id);
            match.visitorId = { $in: ids };
        }
        const before = text(q.before);
        const rows = await Activity.aggregate<{
            _id: string;
            firstSeen: Date;
            lastSeen: Date;
            count: number;
            lastIp: string | null;
            ips: (string | null)[];
            device: unknown;
            pinFailures: number;
        }>([
            { $match: match },
            { $sort: { at: -1 } },
            {
                $group: {
                    _id: '$visitorId',
                    firstSeen: { $min: '$at' },
                    lastSeen: { $first: '$at' },
                    count: { $sum: 1 },
                    lastIp: { $first: '$ip' },
                    ips: { $addToSet: '$ip' },
                    device: { $first: '$device' },
                    pinFailures: {
                        $sum: { $cond: [{ $in: ['$result', ['wrong-pin', 'blocked']] }, 1, 0] },
                    },
                },
            },
            ...(before && !Number.isNaN(Date.parse(before))
                ? [{ $match: { lastSeen: { $lt: new Date(before) } } }]
                : []),
            { $sort: { lastSeen: -1, _id: 1 } },
            { $limit: limit },
        ]);
        const labels = await labelsOf(rows.map((row) => row._id));
        res.json({
            visitors: rows.map(({ _id, ips, ...rest }) => ({
                visitorId: _id,
                label: labels[_id] ?? null,
                ...rest,
                ipCount: ips.filter(Boolean).length,
            })),
        });
    });

    // 방문자에 이름 붙이기 { label } (빈 글자면 지운다) → 204. 이름은 관리자 화면에서만 보인다
    router.put('/admin/visitors/:id/label', requireAdmin, async (req, res) => {
        const visitorId = String(req.params.id);
        if (!VISITOR_ID_RE.test(visitorId)) return sendInvalid(res, 'id', '방문자 id가 아니다');
        const { label } = req.body;
        if (typeof label !== 'string') return sendInvalid(res, 'label', '글자가 아니다');
        const trimmed = label.trim();
        if (trimmed.length > VISITOR_LABEL_MAX) {
            return sendInvalid(res, 'label', `${VISITOR_LABEL_MAX}자보다 길다`);
        }
        if (trimmed === '') await VisitorLabel.deleteOne({ _id: visitorId });
        else
            await VisitorLabel.updateOne(
                { _id: visitorId },
                { $set: { label: trimmed } },
                { upsert: true },
            );
        res.status(204).end();
    });

    // 방문자 한 명: 처음·마지막으로 본 때, 쓴 IP·기기, 그 기록(최근 200건),
    // 같은 IP나 같은 기기(User-Agent)를 쓴 다른 방문자 id (쿠키를 지운 같은 사람일 수 있다)
    router.get('/admin/visitors/:id', requireAdmin, async (req, res) => {
        const visitorId = String(req.params.id);
        const [summary] = await Activity.aggregate<{
            firstSeen: Date;
            lastSeen: Date;
            count: number;
            ips: string[];
            userAgents: string[];
        }>([
            { $match: { visitorId } },
            {
                $group: {
                    _id: null,
                    firstSeen: { $min: '$at' },
                    lastSeen: { $max: '$at' },
                    count: { $sum: 1 },
                    ips: { $addToSet: '$ip' },
                    userAgents: { $addToSet: '$userAgent' },
                },
            },
        ]);
        if (!summary) return sendError(res, 'NOT_FOUND', { message: '방문자 기록이 없습니다' });

        const ips = summary.ips.filter(Boolean);
        const userAgents = summary.userAgents.filter(Boolean);
        const related = await Activity.aggregate([
            {
                $match: {
                    visitorId: { $ne: visitorId },
                    $or: [{ ip: { $in: ips } }, { userAgent: { $in: userAgents } }],
                },
            },
            {
                $group: {
                    _id: '$visitorId',
                    lastSeen: { $max: '$at' },
                    count: { $sum: 1 },
                    sharedIps: { $addToSet: { $cond: [{ $in: ['$ip', ips] }, '$ip', null] } },
                    sameDevice: { $max: { $in: ['$userAgent', userAgents] } },
                },
            },
            { $sort: { lastSeen: -1 } },
            { $limit: 20 },
        ]);
        const devices = await Activity.aggregate([
            { $match: { visitorId } },
            {
                $group: {
                    _id: '$userAgent',
                    device: { $first: '$device' },
                    count: { $sum: 1 },
                },
            },
            { $sort: { count: -1 } },
        ]);
        const activities = await Activity.find({ visitorId }).sort({ at: -1 }).limit(200).lean();

        const labels = await labelsOf([visitorId, ...related.map(({ _id }) => _id as string)]);
        res.json({
            visitorId,
            label: labels[visitorId] ?? null,
            firstSeen: summary.firstSeen,
            lastSeen: summary.lastSeen,
            count: summary.count,
            ips,
            devices: devices.map(({ _id, device, count }) => ({
                userAgent: _id,
                device,
                count,
            })),
            related: related.map(({ _id, lastSeen, count, sharedIps, sameDevice }) => ({
                visitorId: _id,
                label: (_id && labels[_id as string]) || null,
                lastSeen,
                count,
                sharedIps: (sharedIps as (string | null)[]).filter(Boolean),
                sameDevice,
            })),
            activities: await withLabels(activities),
        });
    });

    // 요약: 최근 24시간 방문자 수, 최근 7일 PIN을 많이 틀린 방문자, 최근 마스터 PIN 사용
    router.get('/admin/overview', requireAdmin, async (_req, res) => {
        const now = Date.now();
        const visitors24h = (
            await Activity.distinct('visitorId', { at: { $gte: new Date(now - DAY) } })
        ).length;
        const pinFailures = await Activity.aggregate([
            {
                $match: {
                    at: { $gte: new Date(now - 7 * DAY) },
                    result: { $in: ['wrong-pin', 'blocked'] },
                },
            },
            {
                $group: {
                    _id: '$visitorId',
                    count: { $sum: 1 },
                    blocked: { $sum: { $cond: [{ $eq: ['$result', 'blocked'] }, 1, 0] } },
                    lastAt: { $max: '$at' },
                    ips: { $addToSet: '$ip' },
                },
            },
            { $sort: { count: -1 } },
            { $limit: 20 },
        ]);
        const masterUses = await Activity.find({ pin: 'master', result: 'ok' })
            .sort({ at: -1 })
            .limit(30)
            .lean();
        res.json({
            visitors24h,
            pinFailures: await withLabels(
                pinFailures.map(({ _id, ...rest }) => ({
                    visitorId: _id as string | null,
                    ...rest,
                })),
            ),
            masterUses: await withLabels(masterUses),
            masterPinSource: await pins.masterSource(),
        });
    });

    // 마스터 PIN 바꾸기 { currentPin, newPin }: 로그인한 뒤에도 지금 마스터 PIN을 한 번 더 넣는다 (틀린 횟수는 "마스터"로)
    // 바꾼 PIN은 DB(settings)에 해시로 남고, 같은 DB를 쓰는 새 서버(운영·베타)는 바로 따른다.
    // 옛 서버(api.js)는 계속 .env의 MASTER_PIN을 쓴다 (운영 전환 B-14 전까지)
    router.put('/admin/master-pin', requireAdmin, async (req, res) => {
        const { newPin } = req.body;

        if (typeof newPin !== 'string' || !MASTER_PIN_FORMAT.test(newPin)) {
            return sendInvalid(res, 'newPin', '숫자 4자리가 아니다');
        }

        const via = await pinCheck.require(req, res, {
            pin: req.body.currentPin,
            guardTarget: pinTarget.master,
            stored: null,
            entry: { action: 'admin.master-pin', target: { kind: 'master' } },
        });
        if (!via) return;

        await pins.changeMaster(newPin);
        await activity(req, {
            action: 'admin.master-pin',
            target: { kind: 'master' },
            pin: 'master',
            result: 'ok',
        });
        res.status(204).end();
    });

    return router;
}
