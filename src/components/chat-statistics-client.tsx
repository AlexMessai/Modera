"use client";

import Link from "next/link";
import { useState } from "react";
import { ArrowDownRight, ArrowUpRight, Download, RefreshCw, ShieldAlert, UsersRound } from "lucide-react";

type Period = "24H" | "7D" | "30D";
type ChartMetric = "messages" | "activeMembers" | "newMembers" | "moderationActions";
type Comparison = { current: number; previous: number };

export type ChatStatisticsValue = {
  period: Period;
  generatedAt: string;
  coverageSince: string;
  comparisonAvailable: boolean;
  metrics: Record<ChartMetric, Comparison>;
  trend: Array<{
    at: string;
    label: string;
    messages: number;
    activeMembers: number;
    newMembers: number;
    moderationActions: number;
  }>;
  heatmap: Array<{ weekday: number; hour: number; count: number }>;
  messageTypes: Array<{ type: string; count: number }>;
  topMembers: Array<{ membershipId: string; displayName: string; username: string | null; messages: number }>;
  ruleBreakdown: Array<{ rule: string; count: number }>;
};

const periodLabels: Record<Period, string> = {
  "24H": "24 часа",
  "7D": "7 дней",
  "30D": "30 дней"
};

const chartLabels: Record<ChartMetric, string> = {
  messages: "Сообщения",
  activeMembers: "Активные авторы",
  newMembers: "Вступления",
  moderationActions: "Модерация"
};

const weekdays = ["Пн", "Вт", "Ср", "Чт", "Пт", "Сб", "Вс"];
const messageTypeLabels: Record<string, string> = {
  TEXT: "Текст", PHOTO: "Фото", VIDEO: "Видео", ANIMATION: "GIF", STICKER: "Стикеры",
  VOICE: "Голосовые", VIDEO_NOTE: "Видеосообщения", AUDIO: "Аудио", DOCUMENT: "Файлы",
  POLL: "Опросы", CONTACT: "Контакты", LOCATION: "Геолокация", OTHER: "Другое"
};

function MetricCard({ label, detail, metric, comparable }: { label: string; detail: string; metric: Comparison; comparable: boolean }) {
  const delta = comparable && metric.previous > 0 ? Math.round(((metric.current - metric.previous) / metric.previous) * 100) : null;
  const emptyComparison = comparable && metric.previous === 0 ? metric.current === 0 ? "Без изменений" : "Новый период" : "Нет полной базы";
  return (
    <article className="metric-card dashboard-metric-card">
      <span>{label}</span>
      <div className="dashboard-metric-value">
        <strong>{metric.current.toLocaleString("ru-RU")}</strong>
        {delta === null ? <span className="dashboard-delta dashboard-delta--neutral">{emptyComparison}</span> : delta === 0 ? <span className="dashboard-delta dashboard-delta--neutral">Без изменений</span> : (
          <span className={`dashboard-delta ${delta > 0 ? "dashboard-delta--up" : "dashboard-delta--down"}`}>
            {delta > 0 ? <ArrowUpRight size={13} /> : <ArrowDownRight size={13} />}{Math.abs(delta).toLocaleString("ru-RU")}%
          </span>
        )}
      </div>
      <small>{detail}</small>
    </article>
  );
}

function ActivityHeatmap({ rows }: { rows: ChatStatisticsValue["heatmap"] }) {
  const counts = new Map(rows.map((row) => [`${row.weekday}-${row.hour}`, row.count]));
  const max = Math.max(1, ...rows.map((row) => row.count));
  const total = rows.reduce((sum, row) => sum + row.count, 0);
  if (total === 0) return <div className="state-box state-box--compact">Пока нет сообщений за выбранный период.</div>;

  return (
    <div className="statistics-heatmap-scroll">
      <div className="statistics-heatmap" role="img" aria-label="Количество сообщений по дням недели и часам UTC">
        <span />
        {Array.from({ length: 24 }, (_, hour) => <span className="statistics-heatmap-hour" key={`h-${hour}`}>{hour % 3 === 0 ? String(hour).padStart(2, "0") : ""}</span>)}
        {weekdays.map((day, index) => (
          <div className="statistics-heatmap-row" key={day}>
            <span className="statistics-heatmap-day">{day}</span>
            {Array.from({ length: 24 }, (_, hour) => {
              const count = counts.get(`${index + 1}-${hour}`) ?? 0;
              return <span key={hour} className="statistics-heatmap-cell" style={{ backgroundColor: count ? `rgba(57, 99, 185, ${0.14 + 0.78 * count / max})` : undefined }} title={`${day}, ${String(hour).padStart(2, "0")}:00 UTC — ${count.toLocaleString("ru-RU")} сообщений`} />;
            })}
          </div>
        ))}
      </div>
    </div>
  );
}

function exportTrend(data: ChatStatisticsValue) {
  const header = ["Время UTC", "Сообщения", "Активные авторы", "Вступления", "Действия модерации"];
  const lines = data.trend.map((row) => [row.at, row.messages, row.activeMembers, row.newMembers, row.moderationActions].join(";"));
  const blob = new Blob(["\ufeff", header.join(";"), "\n", lines.join("\n")], { type: "text/csv;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = `modera-chat-statistics-${data.period.toLowerCase()}.csv`;
  link.click();
  URL.revokeObjectURL(url);
}

function TrendChart({ data, metric }: { data: ChatStatisticsValue["trend"]; metric: ChartMetric }) {
  const values = data.map((item) => item[metric]);
  const max = Math.max(1, ...values);
  const width = 800;
  const height = 200;
  const paddingX = 10;
  const paddingY = 18;
  const usableWidth = width - paddingX * 2;
  const usableHeight = height - paddingY * 2;
  const points = values.map((value, index) => {
    const x = paddingX + (data.length <= 1 ? 0 : (index / (data.length - 1)) * usableWidth);
    const y = paddingY + usableHeight - (value / max) * usableHeight;
    return `${x},${y}`;
  }).join(" ");

  return (
    <div className="dashboard-chart-wrap">
      <div className="dashboard-chart-scale"><span>{max.toLocaleString("ru-RU")}</span><span>0</span></div>
      <svg className="dashboard-chart" viewBox={`0 0 ${width} ${height}`} role="img" aria-label={`Динамика: ${chartLabels[metric]}`}>
        <line x1="10" y1="182" x2="790" y2="182" className="dashboard-chart-grid" />
        <line x1="10" y1="100" x2="790" y2="100" className="dashboard-chart-grid" />
        <polyline points={points} className="dashboard-chart-line" vectorEffect="non-scaling-stroke" />
        {values.map((value, index) => {
          const [x, y] = points.split(" ")[index].split(",");
          return <circle key={`${data[index].at}-${metric}`} cx={x} cy={y} r="3.2" className="dashboard-chart-point"><title>{`${data[index].label}: ${value}`}</title></circle>;
        })}
      </svg>
      <div className="dashboard-chart-labels">
        {data.map((item, index) => {
          const show = data.length <= 8 || index === 0 || index === data.length - 1 || index % Math.ceil(data.length / 6) === 0;
          return <span key={item.at} className={show ? "" : "dashboard-chart-label--hidden"}>{item.label}</span>;
        })}
      </div>
    </div>
  );
}

async function requestChatStatistics(chatId: string, period: Period) {
  const response = await fetch(`/api/chats/${chatId}/statistics?period=${period}`, { cache: "no-store" });
  const payload = await response.json().catch(() => null);
  if (!response.ok) throw new Error(payload?.error?.message ?? "Не удалось загрузить статистику.");
  return payload.data as ChatStatisticsValue;
}

export function ChatStatistics({ chatId, initial }: { chatId: string; initial: ChatStatisticsValue }) {
  const [data, setData] = useState(initial);
  const [period, setPeriod] = useState<Period>(initial.period);
  const [chartMetric, setChartMetric] = useState<ChartMetric>("messages");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function load(nextPeriod: Period) {
    setLoading(true);
    setError(null);
    try {
      const next = await requestChatStatistics(chatId, nextPeriod);
      setData(next);
      setPeriod(nextPeriod);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Не удалось загрузить статистику.");
    } finally {
      setLoading(false);
    }
  }

  const maxRuleCount = Math.max(1, ...data.ruleBreakdown.map((row) => row.count));
  const maxTypeCount = Math.max(1, ...data.messageTypes.map((row) => row.count));
  const messagesPerAuthor = data.metrics.activeMembers.current > 0 ? (data.metrics.messages.current / data.metrics.activeMembers.current).toFixed(1).replace(".", ",") : "0";

  return (
    <div className="dashboard-stack">
      <div className="dashboard-toolbar">
        <div className="dashboard-periods" aria-label="Период статистики">
          {(Object.keys(periodLabels) as Period[]).map((value) => (
            <button key={value} className={`dashboard-period ${period === value ? "dashboard-period--active" : ""}`} type="button" disabled={loading} onClick={() => void load(value)}>{periodLabels[value]}</button>
          ))}
        </div>
        <div className="statistics-toolbar-actions">
          <button className="button button--secondary" type="button" disabled={loading} onClick={() => void load(period)}><RefreshCw size={16} /> {loading ? "Обновляю…" : "Обновить"}</button>
          <button className="button button--secondary" type="button" onClick={() => exportTrend(data)}><Download size={16} /> CSV</button>
        </div>
      </div>

      {error ? <div className="state-box state-box--error">{error}</div> : null}

      <section className="statistics-intro" aria-label="Покрытие статистики">
        <span>Данные бота с {new Date(data.coverageSince).toLocaleDateString("ru-RU")}. Сравнение — с предыдущим таким же периодом.</span>
        <span>Время на карте активности — UTC. Telegram не передаёт боту полную историю чата до подключения.</span>
      </section>

      <section className="metrics-grid statistics-metrics" aria-label="Показатели чата">
        <MetricCard label="Сообщения" detail={`В среднем ${messagesPerAuthor} на активного автора`} metric={data.metrics.messages} comparable={data.comparisonAvailable} />
        <MetricCard label="Активные авторы" detail="Уникальные люди, написавшие в чат" metric={data.metrics.activeMembers} comparable={data.comparisonAvailable} />
        <MetricCard label="Вступления" detail="Зафиксированы ботом, по последней дате вступления" metric={data.metrics.newMembers} comparable={data.comparisonAvailable} />
        <MetricCard label="Действия модерации" detail="Созданные за период действия" metric={data.metrics.moderationActions} comparable={data.comparisonAvailable} />
      </section>

      <div className="dashboard-main-grid">
        <article className="panel dashboard-chart-panel">
          <div className="panel-header">
            <div><h2>Динамика</h2><p>Активность этого чата за выбранный период.</p></div>
            <div className="dashboard-chart-tabs">
              {(Object.keys(chartLabels) as ChartMetric[]).map((value) => <button type="button" key={value} onClick={() => setChartMetric(value)} className={chartMetric === value ? "dashboard-chart-tab--active" : ""}>{chartLabels[value]}</button>)}
            </div>
          </div>
          <TrendChart data={data.trend} metric={chartMetric} />
        </article>

        <article className="panel dashboard-attention">
          <div className="panel-header"><div><h2>Правила automod</h2><p>Что чаще всего срабатывает в этом чате.</p></div><ShieldAlert size={19} /></div>
          {data.ruleBreakdown.length === 0 ? <div className="state-box state-box--compact">За период срабатываний automod не было.</div> : (
            <div className="statistics-rule-list">
              {data.ruleBreakdown.map((row) => (
                <div className="statistics-rule-row" key={row.rule}>
                  <span>{row.rule}</span>
                  <div className="statistics-rule-bar-track"><div className="statistics-rule-bar-fill" style={{ width: `${(row.count / maxRuleCount) * 100}%` }} /></div>
                  <b>{row.count.toLocaleString("ru-RU")}</b>
                </div>
              ))}
            </div>
          )}
        </article>
      </div>

      <article className="panel statistics-heatmap-panel">
        <div className="panel-header"><div><h2>Когда чат активен</h2><p>Сообщения по дням недели и часам. Чем темнее ячейка, тем больше сообщений.</p></div></div>
        <ActivityHeatmap rows={data.heatmap} />
      </article>

      <div className="dashboard-lower-grid">
        <article className="panel">
          <div className="panel-header"><div><h2>Типы сообщений</h2><p>Из чего состоит общение в чате.</p></div></div>
          {data.messageTypes.length === 0 ? <div className="state-box state-box--compact">Пока нет сообщений за выбранный период.</div> : (
            <div className="statistics-rule-list">
              {data.messageTypes.map((row) => (
                <div className="statistics-rule-row" key={row.type}>
                  <span title={row.type}>{messageTypeLabels[row.type] ?? row.type}</span>
                  <div className="statistics-rule-bar-track"><div className="statistics-rule-bar-fill" style={{ width: `${row.count / maxTypeCount * 100}%` }} /></div>
                  <b>{row.count.toLocaleString("ru-RU")}</b>
                </div>
              ))}
            </div>
          )}
        </article>
        <article className="panel dashboard-ranking">
          <div className="panel-header"><div><h2>Топ активных участников</h2><p>По количеству сообщений за выбранный период.</p></div><UsersRound size={18} /></div>
          {data.topMembers.length === 0 ? <div className="state-box state-box--compact">Нет сообщений за выбранный период.</div> : (
            <div className="dashboard-ranking-list">
              {data.topMembers.map((member, index) => (
                <Link href={`/members/${member.membershipId}`} key={member.membershipId}>
                  <span className="dashboard-rank">{index + 1}</span>
                  <div><strong>{member.displayName}</strong><small>{member.username ? `@${member.username}` : ""}</small></div>
                  <b>{member.messages.toLocaleString("ru-RU")}</b>
                </Link>
              ))}
            </div>
          )}
        </article>
      </div>
    </div>
  );
}
