export type BotCommand = { command: string; description: string; usage: string };

export const PRIVATE_COMMANDS: BotCommand[] = [
  { command: "start", description: "Начать работу с ботом", usage: "/start — начать работу и добавить бота в группу" },
  { command: "cmd", description: "Все команды бота", usage: "/cmd — все команды бота" },
  { command: "help", description: "Справка по командам", usage: "/help — справка по командам" },
  { command: "status", description: "Мой статус и наказания", usage: "/status — ваш статус и наказания" },
  { command: "unmute", description: "Самостоятельно снять mute", usage: "/unmute [номер чата] — снять свой mute (до 3 раз на чат)" },
  { command: "appeal", description: "Подать апелляцию", usage: "/appeal [номер чата] причина — обжаловать наказание" },
  { command: "link", description: "Привязать Telegram к панели", usage: "/link <код> — привязать аккаунт к панели" }
];

export const GROUP_MEMBER_COMMANDS: BotCommand[] = [
  { command: "cmd", description: "Все команды бота", usage: "/cmd — команды этого чата" },
  { command: "report", description: "Пожаловаться на сообщение", usage: "/report [причина] — жалоба ответом на сообщение" }
];

export const GROUP_ADMIN_COMMANDS: BotCommand[] = [
  { command: "warn", description: "Выдать предупреждение", usage: "/warn [цель] [причина] — предупреждение" },
  { command: "unwarn", description: "Снять предупреждения", usage: "/unwarn [цель] [количество] — снять предупреждения" },
  { command: "warns", description: "Проверить предупреждения", usage: "/warns [цель] — история предупреждений" },
  { command: "mute", description: "Ограничить участника", usage: "/mute [цель] [срок] [причина] — ограничить участника" },
  { command: "unmute", description: "Снять ограничение", usage: "/unmute [цель] — снять ограничение" },
  { command: "ban", description: "Заблокировать участника", usage: "/ban [цель] [срок] [причина] — заблокировать" },
  { command: "unban", description: "Снять блокировку", usage: "/unban [цель] — снять блокировку" },
  { command: "kick", description: "Исключить участника", usage: "/kick [цель] [причина] — исключить из чата" },
  { command: "info", description: "Карточка участника", usage: "/info [цель] — карточка участника" },
  { command: "silence", description: "Включить режим тишины", usage: "/silence [срок] — включить режим тишины" },
  { command: "unsilence", description: "Выключить режим тишины", usage: "/unsilence — выключить режим тишины" },
  { command: "settings", description: "Настройки чата", usage: "/settings — открыть настройки чата в личке" },
  { command: "msg", description: "Сообщение от имени бота", usage: "/msg текст — отправить сообщение от имени бота" }
];

export function renderCommandCatalog(input: {
  context: "private" | "group";
  isAdmin?: boolean;
  customCommands?: Array<{ trigger: string; adminOnly: boolean }>;
}) {
  const sections = [
    `Команды в личных сообщениях:\n${PRIVATE_COMMANDS.map((item) => item.usage).join("\n")}`,
    `Команды для участников группы:\n${GROUP_MEMBER_COMMANDS.map((item) => item.usage).join("\n")}`,
    `Команды администраторов группы:\n${GROUP_ADMIN_COMMANDS.map((item) => item.usage).join("\n")}`,
    "В групповых командах цель — Reply на сообщение или @username / Telegram ID. Срок: 10m, 2h, 3d; без срока mute и ban постоянные. Команды администраторов требуют прав администратора Telegram; /settings также требует привязки через /link."
  ];
  if (input.context === "group") {
    const custom = (input.customCommands ?? []).filter((item) => input.isAdmin || !item.adminOnly);
    if (custom.length > 0) {
      sections.push(`Команды этого чата:\n${custom.map((item) => `/${item.trigger}${item.adminOnly ? " — только для администраторов" : ""}`).join("\n")}`);
    }
  }
  return sections.join("\n\n");
}
