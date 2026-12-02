"use client";

import Link from "next/link";
import { useState } from "react";
import { AreaChart, Area, BarChart, Bar, Brush, CartesianGrid, Cell, Legend, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { ArrowDownRight, ArrowUpRight, Download, RefreshCw, ShieldAlert, UsersRound } from "lucide-react";

type Period = "24H" | "7D" | "30D";
type ChartMetric = "messages" | "activeMembers" | "newMembers" | "moderationActions";
type Comparison = { current: number; previous: number };

export type ChatStatisticsValue = {
  period: Period;
  generatedAt: string;
  coverageSince: string;
  firstRecordedMessageAt: string | null;
  lastRecordedMessageAt: string | null;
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
  previousTrend: ChatStatisticsValue["trend"];
  audience: { firstTimeAuthors: number; returningFromPrevious: number };
  moderationTypes: Array<{ type: string; status: string; count: number }>;
  signals: { joinRequests: number; reports: number };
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
const moderationTypeLabels: Record<string, string> = {
  WARNING: "Предупреждения", MUTE: "Муты", UNMUTE: "Снятие мута", BAN: "Баны", UNBAN: "Разблокировки", KICK: "Исключения"
};
const chartColors = ["#4865d9", "#16a6a0", "#f59e0b", "#ae69d7", "#ee6c63", "#6e94b4", "#7d8b54"];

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
  const [selectedDay, setSelectedDay] = useState<number | null>(null);
  const counts = new Map(rows.map((row) => [`${row.weekday}-${row.hour}`, row.count]));
  const max = Math.max(1, ...rows.map((row) => row.count));
  const total = rows.reduce((sum, row) => sum + row.count, 0);
  if (total === 0) return <div className="state-box state-box--compact">Пока нет сообщений за выбранный период.</div>;
  const dayTotals = weekdays.map((_, index) => Array.from({ length: 24 }, (_, hour) => counts.get(`${index + 1}-${hour}`) ?? 0).reduce((sum, count) => sum + count, 0));
  const activeDay = selectedDay ?? dayTotals.indexOf(Math.max(...dayTotals)) + 1;
  const hourly = Array.from({ length: 24 }, (_, hour) => ({ hour: String(hour).padStart(2, "0"), messages: counts.get(`${activeDay}-${hour}`) ?? 0 }));

  return (
    <div className="statistics-heatmap-layout">
      <div className="statistics-heatmap-scroll">
      <div className="statistics-heatmap" aria-label="Количество сообщений по дням недели и часам UTC">
        <span />
        {Array.from({ length: 24 }, (_, hour) => <span className="statistics-heatmap-hour" key={`h-${hour}`}>{hour % 3 === 0 ? String(hour).padStart(2, "0") : ""}</span>)}
        {weekdays.map((day, index) => (
          <div className="statistics-heatmap-row" key={day}>
            <button type="button" className={`statistics-heatmap-day ${activeDay === index + 1 ? "is-selected" : ""}`} onClick={() => setSelectedDay(index + 1)}>{day}</button>
            {Array.from({ length: 24 }, (_, hour) => {
              const count = counts.get(`${index + 1}-${hour}`) ?? 0;
              return <button type="button" key={hour} className="statistics-heatmap-cell" style={{ backgroundColor: count ? `rgba(57, 99, 185, ${0.14 + 0.78 * count / max})` : undefined }} aria-label={`${day}, ${String(hour).padStart(2, "0")}:00 UTC — ${count} сообщений`} title={`${day}, ${String(hour).padStart(2, "0")}:00 UTC — ${count.toLocaleString("ru-RU")} сообщений`} onClick={() => setSelectedDay(index + 1)} />;
            })}
          </div>
        ))}
      </div>
      </div>
      <div className="statistics-hour-detail">
        <strong>{weekdays[activeDay - 1]} · {dayTotals[activeDay - 1].toLocaleString("ru-RU")} сообщений</strong>
        <small>Сумма по этому дню недели за выбранный период. Нажмите другой день для сравнения.</small>
        <ResponsiveContainer width="100%" height={170}>
          <BarChart data={hourly} margin={{ top: 10, right: 4, bottom: 0, left: -30 }}>
            <CartesianGrid strokeDasharray="3 3" vertical={false} />
            <XAxis dataKey="hour" interval={3} tickLine={false} axisLine={false} fontSize={10} />
            <YAxis allowDecimals={false} tickLine={false} axisLine={false} fontSize={10} />
            <Tooltip formatter={(value) => [Number(value).toLocaleString("ru-RU"), "Сообщения"]} labelFormatter={(label) => String(label) + ":00 UTC"} />
            <Bar dataKey="messages" fill="#4865d9" radius={[4, 4, 0, 0]} />
          </BarChart>
        </ResponsiveContainer>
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

function TrendChart({ data, previous, metric, compare }: { data: ChatStatisticsValue["trend"]; previous: ChatStatisticsValue["previousTrend"]; metric: ChartMetric; compare: boolean }) {
  const rows = data.map((item, index) => ({
    label: item.label,
    current: item[metric],
    previous: previous[index]?.[metric] ?? 0,
    at: item.at,
    previousAt: previous[index]?.at
  }));
  return (
    <div className="statistics-chart" aria-label={`Динамика показателя: ${chartLabels[metric]}`}>
      <ResponsiveContainer width="100%" height={335}>
        <AreaChart data={rows} margin={{ top: 16, right: 12, bottom: 0, left: -20 }}>
          <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e9edf4" />
          <XAxis dataKey="label" minTickGap={20} tickLine={false} axisLine={false} fontSize={11} />
          <YAxis allowDecimals={false} tickLine={false} axisLine={false} fontSize={11} />
          <Tooltip formatter={(value, name) => [Number(value).toLocaleString("ru-RU"), name === "current" ? "Текущий период" : "Предыдущий период"]} labelFormatter={(label, payload) => payload?.[0]?.payload?.at ? new Date(String(payload[0].payload.at)).toLocaleString("ru-RU", { timeZone: "UTC" }) + " UTC" : String(label)} />
          <Legend formatter={(value) => value === "current" ? "Текущий период" : "Предыдущий период"} />
          <Area type="monotone" dataKey="current" stroke="#4865d9" fill="#dfe7ff" fillOpacity={0.75} strokeWidth={2.5} activeDot={{ r: 6 }} isAnimationActive={false} />
          {compare ? <Area type="monotone" dataKey="previous" stroke="#16a6a0" fill="transparent" strokeDasharray="5 4" strokeWidth={2} activeDot={{ r: 5 }} isAnimationActive={false} /> : null}
          <Brush dataKey="label" height={26} stroke="#4865d9" travellerWidth={8} />
        </AreaChart>
      </ResponsiveContainer>
      <small>Наведите на график для точного значения. Потяните края шкалы под ним, чтобы приблизить участок.</small>
    </div>
  );
}

function MessageTypesChart({ rows }: { rows: ChatStatisticsValue["messageTypes"] }) {
  const [selectedType, setSelectedType] = useState<string | null>(null);
  const total = rows.reduce((sum, row) => sum + row.count, 0);
  if (total === 0) return <div className="state-box state-box--compact">За период нет сохранённых сообщений.</div>;
  const selected = rows.find((row) => row.type === selectedType);
  const chartData = rows.map((row) => ({ ...row, label: messageTypeLabels[row.type] ?? row.type }));
  return (
    <div className="statistics-composition">
      <div className="statistics-donut">
        <ResponsiveContainer width="100%" height={225}>
          <PieChart>
            <Pie data={chartData} dataKey="count" nameKey="label" innerRadius={65} outerRadius={94} paddingAngle={2} stroke="none" onClick={(_entry, index) => setSelectedType(rows[index]?.type ?? null)}>
              {rows.map((row, index) => <Cell key={row.type} fill={chartColors[index % chartColors.length]} fillOpacity={selectedType && selectedType !== row.type ? 0.3 : 1} />)}
            </Pie>
            <Tooltip formatter={(value) => [Number(value).toLocaleString("ru-RU"), "Сообщения"]} />
          </PieChart>
        </ResponsiveContainer>
        <div className="statistics-donut-center"><strong>{selected ? Math.round(selected.count / total * 100) + "%" : total.toLocaleString("ru-RU")}</strong><span>{selected ? messageTypeLabels[selected.type] ?? selected.type : "сообщений"}</span></div>
      </div>
      <div className="statistics-type-legend">
        {rows.map((row, index) => <button type="button" className={selectedType === row.type ? "is-selected" : ""} key={row.type} onClick={() => setSelectedType(selectedType === row.type ? null : row.type)}><i style={{ background: chartColors[index % chartColors.length] }} /><span>{messageTypeLabels[row.type] ?? row.type}</span><b>{row.count.toLocaleString("ru-RU")}</b></button>)}
      </div>
    </div>
  );
}

function ModerationTypesChart({ rows }: { rows: ChatStatisticsValue["moderationTypes"] }) {
  const types = [...new Set(rows.map((row) => row.type))];
  if (types.length === 0) return <div className="state-box state-box--compact">За период не было действий модерации.</div>;
  const data = types.map((type) => ({
    label: moderationTypeLabels[type] ?? type,
    succeeded: rows.filter((row) => row.type === type && row.status === "SUCCEEDED").reduce((sum, row) => sum + row.count, 0),
    pending: rows.filter((row) => row.type === type && row.status === "PENDING").reduce((sum, row) => sum + row.count, 0),
    failed: rows.filter((row) => row.type === type && row.status === "FAILED").reduce((sum, row) => sum + row.count, 0)
  }));
  return (
    <div className="statistics-chart">
      <ResponsiveContainer width="100%" height={280}>
        <BarChart data={data} margin={{ top: 10, right: 12, bottom: 5, left: -20 }}>
          <CartesianGrid strokeDasharray="3 3" vertical={false} />
          <XAxis dataKey="label" tickLine={false} axisLine={false} fontSize={11} />
          <YAxis allowDecimals={false} tickLine={false} axisLine={false} fontSize={11} />
          <Tooltip formatter={(value) => Number(value).toLocaleString("ru-RU")} />
          <Legend />
          <Bar dataKey="succeeded" name="Выполнено" stackId="status" fill="#16a6a0" radius={[0, 0, 0, 0]} />
          <Bar dataKey="pending" name="В ожидании" stackId="status" fill="#f59e0b" />
          <Bar dataKey="failed" name="Ошибка" stackId="status" fill="#ee6c63" radius={[4, 4, 0, 0]} />
        </BarChart>
      </ResponsiveContainer>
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
  const [section, setSection] = useState<"activity" | "audience" | "moderation">("activity");
  const [compare, setCompare] = useState(false);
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
  const messagesPerAuthor = data.metrics.activeMembers.current > 0 ? (data.metrics.messages.current / data.metrics.activeMembers.current).toFixed(1).replace(".", ",") : "0";
  const topShare = data.metrics.messages.current > 0 ? Math.round(data.topMembers.reduce((sum, row) => sum + row.messages, 0) / data.metrics.messages.current * 100) : 0;
  const failedActions = data.moderationTypes.filter((row) => row.status === "FAILED").reduce((sum, row) => sum + row.count, 0);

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
        <strong>Данные этой группы с {new Date(data.coverageSince).toLocaleDateString("ru-RU")}</strong>
        <span>Сообщения: {data.firstRecordedMessageAt ? new Date(data.firstRecordedMessageAt).toLocaleDateString("ru-RU", { timeZone: "UTC" }) : "пока нет"} — {data.lastRecordedMessageAt ? new Date(data.lastRecordedMessageAt).toLocaleString("ru-RU", { timeZone: "UTC" }) + " UTC" : "пока нет"}. Время на графиках — UTC.</span>
        <span>Telegram не передаёт боту сообщения и полную историю участников до его подключения.</span>
      </section>

      <nav className="statistics-sections" aria-label="Разделы статистики группы">
        <button type="button" className={section === "activity" ? "is-active" : ""} onClick={() => setSection("activity")}>Активность</button>
        <button type="button" className={section === "audience" ? "is-active" : ""} onClick={() => setSection("audience")}>Аудитория</button>
        <button type="button" className={section === "moderation" ? "is-active" : ""} onClick={() => setSection("moderation")}>Модерация</button>
      </nav>

      <section className="metrics-grid statistics-metrics" aria-label="Показатели чата">
        <MetricCard label="Сообщения" detail={`В среднем ${messagesPerAuthor} на активного автора`} metric={data.metrics.messages} comparable={data.comparisonAvailable} />
        <MetricCard label="Активные авторы" detail="Уникальные люди, написавшие в чат" metric={data.metrics.activeMembers} comparable={data.comparisonAvailable} />
        <MetricCard label="Вступления" detail="Зафиксированы ботом, по последней дате вступления" metric={data.metrics.newMembers} comparable={data.comparisonAvailable} />
        <MetricCard label="Действия модерации" detail="Созданные за период действия" metric={data.metrics.moderationActions} comparable={data.comparisonAvailable} />
      </section>

      {section === "activity" ? <>
        <article className="panel dashboard-chart-panel statistics-main-chart">
          <div className="panel-header"><div><h2>Динамика группы</h2><p>Точные значения при наведении, масштабирование шкалой под графиком.</p></div></div>
          <div className="statistics-chart-controls">
            <div className="dashboard-chart-tabs">
              {(Object.keys(chartLabels) as ChartMetric[]).map((value) => <button type="button" key={value} onClick={() => setChartMetric(value)} className={chartMetric === value ? "dashboard-chart-tab--active" : ""}>{chartLabels[value]}</button>)}
            </div>
            <label className="statistics-compare"><input type="checkbox" checked={compare && data.comparisonAvailable} disabled={!data.comparisonAvailable} onChange={(event) => setCompare(event.target.checked)} /> Сравнить с прошлым периодом</label>
          </div>
          {!data.comparisonAvailable ? <small className="statistics-note">Полный предыдущий период ещё не накоплен.</small> : null}
          <TrendChart key={period + chartMetric} data={data.trend} previous={data.previousTrend} metric={chartMetric} compare={compare && data.comparisonAvailable} />
        </article>
        <article className="panel statistics-heatmap-panel">
          <div className="panel-header"><div><h2>Когда группа активна</h2><p>Выберите день или ячейку, чтобы раскрыть активность по часам.</p></div></div>
          <ActivityHeatmap rows={data.heatmap} />
        </article>
        <article className="panel">
          <div className="panel-header"><div><h2>Состав сообщений</h2><p>Наведите на сегмент или выберите тип в списке.</p></div></div>
          <MessageTypesChart rows={data.messageTypes} />
        </article>
      </> : null}

      {section === "audience" ? <>
        <section className="statistics-summary-grid" aria-label="Показатели аудитории">
          <article className="metric-card"><span>Новые авторы</span><strong>{data.audience.firstTimeAuthors.toLocaleString("ru-RU")}</strong><small>Впервые написали за время наблюдения ботом</small></article>
          <article className="metric-card"><span>Вернулись</span><strong>{data.comparisonAvailable ? data.audience.returningFromPrevious.toLocaleString("ru-RU") : "—"}</strong><small>Писали и в прошлом периоде</small></article>
          <article className="metric-card"><span>Сообщений на автора</span><strong>{messagesPerAuthor}</strong><small>Среднее за выбранный период</small></article>
          <article className="metric-card"><span>Доля топ-10</span><strong>{topShare}%</strong><small>Часть сообщений от десяти самых активных</small></article>
        </section>
        <article className="panel dashboard-ranking">
          <div className="panel-header"><div><h2>Топ авторов группы</h2><p>Нажмите участника, чтобы открыть его профиль. Длина полосы показывает долю от лидера.</p></div><UsersRound size={18} /></div>
          {data.topMembers.length === 0 ? <div className="state-box state-box--compact">Нет сообщений за выбранный период.</div> : (
            <div className="dashboard-ranking-list statistics-ranking">
              {data.topMembers.map((member, index) => (
                <Link href={`/members/${member.membershipId}`} key={member.membershipId}>
                  <span className="dashboard-rank">{index + 1}</span>
                  <div><strong>{member.displayName}</strong><small>{member.username ? `@${member.username}` : ""}</small><span className="statistics-rank-track"><i style={{ width: `${member.messages / Math.max(1, data.topMembers[0]?.messages ?? 1) * 100}%` }} /></span></div>
                  <b>{member.messages.toLocaleString("ru-RU")}</b>
                </Link>
              ))}
            </div>
          )}
        </article>
      </> : null}

      {section === "moderation" ? <>
        <section className="statistics-summary-grid" aria-label="Показатели модерации">
          <article className="metric-card"><span>Действия</span><strong>{data.metrics.moderationActions.current.toLocaleString("ru-RU")}</strong><small>Созданные за период</small></article>
          <article className="metric-card"><span>Ошибки действий</span><strong>{failedActions.toLocaleString("ru-RU")}</strong><small>Telegram не выполнил действие</small></article>
          <article className="metric-card"><span>Заявки на вход</span><strong>{data.signals.joinRequests.toLocaleString("ru-RU")}</strong><small>Получены за период</small></article>
          <article className="metric-card"><span>Жалобы</span><strong>{data.signals.reports.toLocaleString("ru-RU")}</strong><small>От участников группы</small></article>
        </section>
        <div className="dashboard-lower-grid">
          <article className="panel"><div className="panel-header"><div><h2>Действия модерации</h2><p>Результаты по типам: выполнено, ожидает, ошибка.</p></div></div><ModerationTypesChart rows={data.moderationTypes} /></article>
          <article className="panel dashboard-attention">
            <div className="panel-header"><div><h2>Срабатывания automod</h2><p>Какие правила чаще вмешивались.</p></div><ShieldAlert size={19} /></div>
            {data.ruleBreakdown.length === 0 ? <div className="state-box state-box--compact">За период срабатываний automod не было.</div> : (
              <div className="statistics-rule-list">{data.ruleBreakdown.map((row) => <div className="statistics-rule-row" key={row.rule}><span>{row.rule}</span><div className="statistics-rule-bar-track"><div className="statistics-rule-bar-fill" style={{ width: `${row.count / maxRuleCount * 100}%` }} /></div><b>{row.count.toLocaleString("ru-RU")}</b></div>)}</div>
            )}
          </article>
        </div>
      </> : null}
    </div>
  );
}
