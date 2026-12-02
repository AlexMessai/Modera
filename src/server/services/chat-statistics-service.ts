import { prisma } from "@/server/db/prisma";
import { buildTrendSlots, periodMilliseconds, type DashboardPeriod } from "@/server/services/trend-utils";

const AUTOMOD_RULE_ACTIONS = [
  "AUTOMOD_LINK_DELETED",
  "AUTOMOD_TERM_DELETED",
  "AUTOMOD_MEDIA_DELETED",
  "AUTOMOD_MENTIONS_DELETED",
  "AUTOMOD_DUPLICATE_DELETED",
  "AUTOMOD_SPAM_DELETED"
] as const;

const AUTOMOD_RULE_LABELS: Record<(typeof AUTOMOD_RULE_ACTIONS)[number], string> = {
  AUTOMOD_LINK_DELETED: "Ссылки",
  AUTOMOD_TERM_DELETED: "Запрещённые слова",
  AUTOMOD_MEDIA_DELETED: "Медиа",
  AUTOMOD_MENTIONS_DELETED: "Упоминания",
  AUTOMOD_DUPLICATE_DELETED: "Повторы",
  AUTOMOD_SPAM_DELETED: "Флуд"
};

type TrendRow = { bucket: string; count: number; activeMembers?: number };
type ActivitySummaryRow = { messages: number; activeMembers: number; previousMessages: number; previousActiveMembers: number };
type HeatmapRow = { weekday: number; hour: number; count: number };
const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

async function loadMessageTrend(chatId: string, period: DashboardPeriod, from: Date) {
  if (period === "24H") {
    return prisma.$queryRaw<TrendRow[]>`
      SELECT
        to_char(date_trunc('hour', m."telegramDate" AT TIME ZONE 'UTC'), 'YYYY-MM-DD"T"HH24:00:00"Z"') AS bucket,
        COUNT(*)::int AS count,
        COUNT(DISTINCT m."senderUserId") FILTER (WHERE u."isBot" = false)::int AS "activeMembers"
      FROM "Message" m
      LEFT JOIN "TelegramUser" u ON u."id" = m."senderUserId"
      WHERE m."chatId" = ${chatId}::uuid AND m."telegramDate" >= ${from}
      GROUP BY 1
      ORDER BY 1
    `;
  }
  return prisma.$queryRaw<TrendRow[]>`
    SELECT
      (date_trunc('day', m."telegramDate" AT TIME ZONE 'UTC'))::date::text AS bucket,
      COUNT(*)::int AS count,
      COUNT(DISTINCT m."senderUserId") FILTER (WHERE u."isBot" = false)::int AS "activeMembers"
    FROM "Message" m
    LEFT JOIN "TelegramUser" u ON u."id" = m."senderUserId"
    WHERE m."chatId" = ${chatId}::uuid AND m."telegramDate" >= ${from}
    GROUP BY 1
    ORDER BY 1
  `;
}

async function loadActivitySummary(chatId: string, from: Date, previousFrom: Date, now: Date) {
  const rows = await prisma.$queryRaw<ActivitySummaryRow[]>`
    SELECT
      COUNT(*) FILTER (WHERE m."telegramDate" >= ${from})::int AS messages,
      COUNT(DISTINCT m."senderUserId") FILTER (WHERE m."telegramDate" >= ${from} AND u."isBot" = false)::int AS "activeMembers",
      COUNT(*) FILTER (WHERE m."telegramDate" < ${from})::int AS "previousMessages",
      COUNT(DISTINCT m."senderUserId") FILTER (WHERE m."telegramDate" < ${from} AND u."isBot" = false)::int AS "previousActiveMembers"
    FROM "Message" m
    LEFT JOIN "TelegramUser" u ON u."id" = m."senderUserId"
    WHERE m."chatId" = ${chatId}::uuid AND m."telegramDate" >= ${previousFrom} AND m."telegramDate" <= ${now}
  `;
  return rows[0] ?? { messages: 0, activeMembers: 0, previousMessages: 0, previousActiveMembers: 0 };
}

async function loadActivityHeatmap(chatId: string, from: Date, now: Date) {
  return prisma.$queryRaw<HeatmapRow[]>`
    SELECT
      EXTRACT(ISODOW FROM "telegramDate" AT TIME ZONE 'UTC')::int AS weekday,
      EXTRACT(HOUR FROM "telegramDate" AT TIME ZONE 'UTC')::int AS hour,
      COUNT(*)::int AS count
    FROM "Message"
    WHERE "chatId" = ${chatId}::uuid AND "telegramDate" >= ${from} AND "telegramDate" <= ${now}
    GROUP BY 1, 2
  `;
}

async function loadJoinTrend(chatId: string, period: DashboardPeriod, from: Date) {
  if (period === "24H") {
    return prisma.$queryRaw<TrendRow[]>`
      SELECT
        to_char(date_trunc('hour', "joinedAt" AT TIME ZONE 'UTC'), 'YYYY-MM-DD"T"HH24:00:00"Z"') AS bucket,
        COUNT(*)::int AS count
      FROM "ChatMember"
      WHERE "chatId" = ${chatId}::uuid AND "joinedAt" >= ${from}
      GROUP BY 1
      ORDER BY 1
    `;
  }
  return prisma.$queryRaw<TrendRow[]>`
    SELECT
      (date_trunc('day', "joinedAt" AT TIME ZONE 'UTC'))::date::text AS bucket,
      COUNT(*)::int AS count
    FROM "ChatMember"
    WHERE "chatId" = ${chatId}::uuid AND "joinedAt" >= ${from}
    GROUP BY 1
    ORDER BY 1
  `;
}

async function loadModerationTrend(chatId: string, period: DashboardPeriod, from: Date) {
  if (period === "24H") {
    return prisma.$queryRaw<TrendRow[]>`
      SELECT
        to_char(date_trunc('hour', "createdAt" AT TIME ZONE 'UTC'), 'YYYY-MM-DD"T"HH24:00:00"Z"') AS bucket,
        COUNT(*)::int AS count
      FROM "ModerationAction"
      WHERE "chatId" = ${chatId}::uuid AND "createdAt" >= ${from}
      GROUP BY 1
      ORDER BY 1
    `;
  }
  return prisma.$queryRaw<TrendRow[]>`
    SELECT
      (date_trunc('day', "createdAt" AT TIME ZONE 'UTC'))::date::text AS bucket,
      COUNT(*)::int AS count
    FROM "ModerationAction"
    WHERE "chatId" = ${chatId}::uuid AND "createdAt" >= ${from}
    GROUP BY 1
    ORDER BY 1
  `;
}

export async function getChatStatistics(chatId: string, period: DashboardPeriod) {
  if (!UUID_PATTERN.test(chatId)) return null;
  const chat = await prisma.chat.findUnique({ where: { id: chatId }, select: { id: true, firstSeenAt: true } });
  if (!chat) return null;

  const now = new Date();
  const from = new Date(now.getTime() - periodMilliseconds(period));
  const previousFrom = new Date(from.getTime() - periodMilliseconds(period));

  const [messageTrend, joinTrend, moderationTrend, topMembersRows, ruleBreakdownRows, activitySummary, previousJoins, previousModeration, heatmapRows, messageTypeRows] = await Promise.all([
    loadMessageTrend(chatId, period, from),
    loadJoinTrend(chatId, period, from),
    loadModerationTrend(chatId, period, from),
    prisma.$queryRaw<Array<{ membershipId: string; displayName: string; username: string | null; messages: number }>>`
      SELECT cm."id" AS "membershipId", u."displayName", u."username", COUNT(m."id")::int AS messages
      FROM "Message" m
      JOIN "TelegramUser" u ON u."id" = m."senderUserId"
      JOIN "ChatMember" cm ON cm."chatId" = m."chatId" AND cm."userId" = m."senderUserId"
      WHERE m."chatId" = ${chatId}::uuid AND m."telegramDate" >= ${from} AND u."isBot" = false
      GROUP BY cm."id", u."displayName", u."username"
      ORDER BY messages DESC
      LIMIT 10
    `,
    prisma.auditLog.groupBy({
      by: ["action"],
      where: { chatId, action: { in: [...AUTOMOD_RULE_ACTIONS] }, createdAt: { gte: from, lte: now } },
      _count: { _all: true }
    }),
    loadActivitySummary(chatId, from, previousFrom, now),
    prisma.chatMember.count({ where: { chatId, joinedAt: { gte: previousFrom, lt: from } } }),
    prisma.moderationAction.count({ where: { chatId, createdAt: { gte: previousFrom, lt: from } } }),
    loadActivityHeatmap(chatId, from, now),
    prisma.message.groupBy({ by: ["messageType"], where: { chatId, telegramDate: { gte: from, lte: now } }, _count: { _all: true }, orderBy: { _count: { messageType: "desc" } } })
  ]);

  const messageMap = new Map(messageTrend.map((row) => [row.bucket, Number(row.count)]));
  const activeMemberMap = new Map(messageTrend.map((row) => [row.bucket, Number(row.activeMembers ?? 0)]));
  const joinMap = new Map(joinTrend.map((row) => [row.bucket, Number(row.count)]));
  const moderationMap = new Map(moderationTrend.map((row) => [row.bucket, Number(row.count)]));
  const trend = buildTrendSlots(period, from, now).map((slot) => ({
    at: slot.at,
    label: slot.label,
    messages: messageMap.get(slot.key) ?? 0,
    activeMembers: activeMemberMap.get(slot.key) ?? 0,
    newMembers: joinMap.get(slot.key) ?? 0,
    moderationActions: moderationMap.get(slot.key) ?? 0
  }));

  const ruleBreakdownCounts = new Map(ruleBreakdownRows.map((row) => [row.action, row._count._all]));
  const ruleBreakdown = AUTOMOD_RULE_ACTIONS.map((action) => ({
    rule: AUTOMOD_RULE_LABELS[action],
    count: ruleBreakdownCounts.get(action) ?? 0
  })).filter((row) => row.count > 0);

  return {
    period,
    generatedAt: now.toISOString(),
    coverageSince: chat.firstSeenAt.toISOString(),
    comparisonAvailable: chat.firstSeenAt <= previousFrom,
    metrics: {
      messages: { current: Number(activitySummary.messages), previous: Number(activitySummary.previousMessages) },
      activeMembers: { current: Number(activitySummary.activeMembers), previous: Number(activitySummary.previousActiveMembers) },
      newMembers: { current: trend.reduce((sum, row) => sum + row.newMembers, 0), previous: previousJoins },
      moderationActions: { current: trend.reduce((sum, row) => sum + row.moderationActions, 0), previous: previousModeration }
    },
    trend,
    heatmap: heatmapRows.map((row) => ({ weekday: Number(row.weekday), hour: Number(row.hour), count: Number(row.count) })),
    messageTypes: messageTypeRows.map((row) => ({ type: row.messageType, count: row._count._all })),
    topMembers: topMembersRows.map((row) => ({
      membershipId: row.membershipId,
      displayName: row.displayName,
      username: row.username,
      messages: Number(row.messages)
    })),
    ruleBreakdown
  };
}
