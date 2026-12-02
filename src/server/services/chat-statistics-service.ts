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
type AudienceRow = { firstTimeAuthors: number; returningFromPrevious: number };
const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

async function loadMessageTrend(chatId: string, period: DashboardPeriod, from: Date, until: Date) {
  if (period === "24H") {
    return prisma.$queryRaw<TrendRow[]>`
      SELECT
        to_char(date_trunc('hour', m."telegramDate" AT TIME ZONE 'UTC'), 'YYYY-MM-DD"T"HH24:00:00"Z"') AS bucket,
        COUNT(*)::int AS count,
        COUNT(DISTINCT m."senderUserId") FILTER (WHERE u."isBot" = false)::int AS "activeMembers"
      FROM "Message" m
      LEFT JOIN "TelegramUser" u ON u."id" = m."senderUserId"
      WHERE m."chatId" = ${chatId}::uuid AND m."telegramDate" >= ${from} AND m."telegramDate" < ${until}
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
    WHERE m."chatId" = ${chatId}::uuid AND m."telegramDate" >= ${from} AND m."telegramDate" < ${until}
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

async function loadAudience(chatId: string, from: Date, previousFrom: Date, now: Date) {
  const rows = await prisma.$queryRaw<AudienceRow[]>`
    WITH current_authors AS (
      SELECT DISTINCT m."senderUserId" AS id
      FROM "Message" m
      JOIN "TelegramUser" u ON u."id" = m."senderUserId"
      WHERE m."chatId" = ${chatId}::uuid AND m."telegramDate" >= ${from}
        AND m."telegramDate" <= ${now} AND u."isBot" = false
    ), authors_with_history AS (
      SELECT
        NOT EXISTS (
          SELECT 1 FROM "Message" old
          WHERE old."chatId" = ${chatId}::uuid AND old."senderUserId" = a.id
            AND old."telegramDate" < ${from}
        ) AS first_time,
        EXISTS (
          SELECT 1 FROM "Message" old
          WHERE old."chatId" = ${chatId}::uuid AND old."senderUserId" = a.id
            AND old."telegramDate" >= ${previousFrom} AND old."telegramDate" < ${from}
        ) AS returned
      FROM current_authors a
    )
    SELECT
      COUNT(*) FILTER (WHERE first_time)::int AS "firstTimeAuthors",
      COUNT(*) FILTER (WHERE returned)::int AS "returningFromPrevious"
    FROM authors_with_history
  `;
  return rows[0] ?? { firstTimeAuthors: 0, returningFromPrevious: 0 };
}

async function loadJoinTrend(chatId: string, period: DashboardPeriod, from: Date, until: Date) {
  if (period === "24H") {
    return prisma.$queryRaw<TrendRow[]>`
      SELECT
        to_char(date_trunc('hour', "joinedAt" AT TIME ZONE 'UTC'), 'YYYY-MM-DD"T"HH24:00:00"Z"') AS bucket,
        COUNT(*)::int AS count
      FROM "ChatMember"
      WHERE "chatId" = ${chatId}::uuid AND "joinedAt" >= ${from} AND "joinedAt" < ${until}
      GROUP BY 1
      ORDER BY 1
    `;
  }
  return prisma.$queryRaw<TrendRow[]>`
    SELECT
      (date_trunc('day', "joinedAt" AT TIME ZONE 'UTC'))::date::text AS bucket,
      COUNT(*)::int AS count
    FROM "ChatMember"
    WHERE "chatId" = ${chatId}::uuid AND "joinedAt" >= ${from} AND "joinedAt" < ${until}
    GROUP BY 1
    ORDER BY 1
  `;
}

async function loadModerationTrend(chatId: string, period: DashboardPeriod, from: Date, until: Date) {
  if (period === "24H") {
    return prisma.$queryRaw<TrendRow[]>`
      SELECT
        to_char(date_trunc('hour', "createdAt" AT TIME ZONE 'UTC'), 'YYYY-MM-DD"T"HH24:00:00"Z"') AS bucket,
        COUNT(*)::int AS count
      FROM "ModerationAction"
      WHERE "chatId" = ${chatId}::uuid AND "createdAt" >= ${from} AND "createdAt" < ${until}
      GROUP BY 1
      ORDER BY 1
    `;
  }
  return prisma.$queryRaw<TrendRow[]>`
    SELECT
      (date_trunc('day', "createdAt" AT TIME ZONE 'UTC'))::date::text AS bucket,
      COUNT(*)::int AS count
    FROM "ModerationAction"
    WHERE "chatId" = ${chatId}::uuid AND "createdAt" >= ${from} AND "createdAt" < ${until}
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
  const until = new Date(now.getTime() + 1);

  const [messageTrend, joinTrend, moderationTrend, topMembersRows, ruleBreakdownRows, activitySummary, previousJoins, previousModeration, heatmapRows, messageTypeRows, audienceRows, moderationTypeRows, joinRequestCount, reportCount, lastRecordedMessage, firstRecordedMessage, previousMessageTrend, previousJoinTrend, previousModerationTrend] = await Promise.all([
    loadMessageTrend(chatId, period, from, until),
    loadJoinTrend(chatId, period, from, until),
    loadModerationTrend(chatId, period, from, until),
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
    prisma.message.groupBy({ by: ["messageType"], where: { chatId, telegramDate: { gte: from, lte: now } }, _count: { _all: true }, orderBy: { _count: { messageType: "desc" } } }),
    loadAudience(chatId, from, previousFrom, now),
    prisma.moderationAction.groupBy({ by: ["type", "status"], where: { chatId, createdAt: { gte: from, lte: now } }, _count: { _all: true } }),
    prisma.joinRequest.count({ where: { chatId, requestedAt: { gte: from, lte: now } } }),
    prisma.report.count({ where: { chatId, createdAt: { gte: from, lte: now } } }),
    prisma.message.findFirst({ where: { chatId }, orderBy: { telegramDate: "desc" }, select: { telegramDate: true } }),
    prisma.message.findFirst({ where: { chatId }, orderBy: { telegramDate: "asc" }, select: { telegramDate: true } }),
    loadMessageTrend(chatId, period, previousFrom, from),
    loadJoinTrend(chatId, period, previousFrom, from),
    loadModerationTrend(chatId, period, previousFrom, from)
  ]);

  const slotData = (slot: { at: string; label: string; key: string }, messages: Map<string, TrendRow>, joins: Map<string, TrendRow>, moderation: Map<string, TrendRow>) => ({
    at: slot.at,
    label: slot.label,
    messages: Number(messages.get(slot.key)?.count ?? 0),
    activeMembers: Number(messages.get(slot.key)?.activeMembers ?? 0),
    newMembers: Number(joins.get(slot.key)?.count ?? 0),
    moderationActions: Number(moderation.get(slot.key)?.count ?? 0)
  });
  const mapRows = (rows: TrendRow[]) => new Map(rows.map((row) => [row.bucket, row]));
  const currentMaps = [mapRows(messageTrend), mapRows(joinTrend), mapRows(moderationTrend)] as const;
  const previousMaps = [mapRows(previousMessageTrend), mapRows(previousJoinTrend), mapRows(previousModerationTrend)] as const;
  const trend = buildTrendSlots(period, from, now).map((slot) => slotData(slot, ...currentMaps));
  const previousTrend = buildTrendSlots(period, previousFrom, new Date(from.getTime() - 1)).map((slot) => slotData(slot, ...previousMaps));

  const ruleBreakdownCounts = new Map(ruleBreakdownRows.map((row) => [row.action, row._count._all]));
  const ruleBreakdown = AUTOMOD_RULE_ACTIONS.map((action) => ({
    rule: AUTOMOD_RULE_LABELS[action],
    count: ruleBreakdownCounts.get(action) ?? 0
  })).filter((row) => row.count > 0);

  return {
    period,
    generatedAt: now.toISOString(),
    coverageSince: chat.firstSeenAt.toISOString(),
    firstRecordedMessageAt: firstRecordedMessage?.telegramDate.toISOString() ?? null,
    lastRecordedMessageAt: lastRecordedMessage?.telegramDate.toISOString() ?? null,
    comparisonAvailable: chat.firstSeenAt <= previousFrom && Boolean(firstRecordedMessage && firstRecordedMessage.telegramDate <= previousFrom),
    metrics: {
      messages: { current: Number(activitySummary.messages), previous: Number(activitySummary.previousMessages) },
      activeMembers: { current: Number(activitySummary.activeMembers), previous: Number(activitySummary.previousActiveMembers) },
      newMembers: { current: trend.reduce((sum, row) => sum + row.newMembers, 0), previous: previousJoins },
      moderationActions: { current: trend.reduce((sum, row) => sum + row.moderationActions, 0), previous: previousModeration }
    },
    trend,
    previousTrend,
    audience: {
      firstTimeAuthors: Number(audienceRows.firstTimeAuthors),
      returningFromPrevious: Number(audienceRows.returningFromPrevious)
    },
    moderationTypes: moderationTypeRows.map((row) => ({ type: row.type, status: row.status, count: row._count._all })),
    signals: { joinRequests: joinRequestCount, reports: reportCount },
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
