import { GROUP_ADMIN_COMMANDS, GROUP_MEMBER_COMMANDS, PRIVATE_COMMANDS, type BotCommand } from "@/server/telegram/command-catalog";

export type UsageVariant = {
  /** Short caption distinguishing this variant from the others (e.g. "Reply" vs "Без Reply") — otherwise multiple usage lines read as separate commands rather than alternative ways to name the same one. */
  label: string;
  line: string;
};

export type CommandDoc = {
  key: string;
  command: string;
  /** Copy-paste usage variant(s) shown in the code block — always alternative ways to run the *same* command (different ways to specify the target), never different commands. */
  usage: UsageVariant[];
  description: string;
  /** Telegram or account access required to run it. */
  permission: string;
  tags: string[];
  notes?: string[];
};

export type CommandCategory = {
  id: string;
  title: string;
  description: string;
  commands: CommandDoc[];
};

// Detailed moderation examples complement the shared command catalog.
const quickDoc = (item: BotCommand, permission: string, context: string): CommandDoc => ({
  key: `${context}-${item.command}`,
  command: `/${item.command}`,
  usage: [{ label: context, line: item.usage.split(" — ")[0] }],
  description: item.usage.split(" — ")[1],
  permission,
  tags: [context]
});

export const COMMAND_CATEGORIES: CommandCategory[] = [
  {
    id: "cat-public",
    title: "Для всех участников",
    description: "Команды в группе, доступные без прав администратора.",
    commands: GROUP_MEMBER_COMMANDS.map((item) => quickDoc(item, "Участник чата", "В группе"))
  },
  {
    id: "cat-warnings",
    title: "Предупреждения",
    description: "Накопленные предупреждения считаются вместе с автомодерацией и могут автоматически перейти в mute или бан — см. цепочку наказаний в разделе «Модерация».",
    commands: [
      {
        key: "warn",
        command: "/warn",
        usage: [
          { label: "Reply на сообщение", line: "/warn [причина]" },
          { label: "По @username или ID", line: "/warn (@username|ID) [причина]" }
        ],
        description: "Выдаёт участнику предупреждение. Причина — необязательна, весь текст после команды (или после цели).",
        permission: "Администратор Telegram",
        tags: ["Reply", "@username / ID", "Причина"],
        notes: [
          "Цель — либо Reply на сообщение участника, либо @username / Telegram ID сразу после команды.",
          "При достижении порога предупреждений автоматически выдаётся mute или бан по цепочке наказаний."
        ]
      },
      {
        key: "unwarn",
        command: "/unwarn",
        usage: [
          { label: "Reply на сообщение", line: "/unwarn [количество]" },
          { label: "По @username или ID", line: "/unwarn (@username|ID) [количество]" }
        ],
        description: "Снимает одно или несколько активных предупреждений с участника.",
        permission: "Администратор Telegram",
        tags: ["Reply", "@username / ID"]
      }
    ]
  },
  {
    id: "cat-mute",
    title: "Mute",
    description: "Запрещает участнику писать в чат на указанный срок.",
    commands: [
      {
        key: "mute",
        command: "/mute",
        usage: [
          { label: "Reply на сообщение", line: "/mute [срок] [причина]" },
          { label: "По @username или ID", line: "/mute (@username|ID) [срок] [причина]" }
        ],
        description: "Ограничивает участника на указанный срок. Без срока — ограничение постоянное.",
        permission: "Администратор Telegram",
        tags: ["Reply", "@username / ID", "Срок опционален", "Причина"],
        notes: [
          "Срок нужно указывать явно с суффиксом — 10m, 2h, 3d. Голое число без суффикса команда не выполняет.",
          "Без срока mute выдаётся навсегда."
        ]
      },
      {
        key: "unmute",
        command: "/unmute",
        usage: [
          { label: "Reply на сообщение", line: "/unmute" },
          { label: "По @username или ID", line: "/unmute (@username|ID)" }
        ],
        description: "Досрочно снимает mute с участника.",
        permission: "Администратор Telegram",
        tags: ["Reply", "@username / ID"]
      }
    ]
  },
  {
    id: "cat-ban",
    title: "Блокировка",
    description: "Блокирует участника в чате — с указанием срока или навсегда.",
    commands: [
      {
        key: "ban",
        command: "/ban",
        usage: [
          { label: "Reply на сообщение", line: "/ban [срок] [причина]" },
          { label: "По @username или ID", line: "/ban (@username|ID) [срок] [причина]" }
        ],
        description: "Блокирует участника. Без срока — блокировка постоянная.",
        permission: "Администратор Telegram",
        tags: ["Reply", "@username / ID", "Срок опционален", "Причина"],
        notes: [
          "Срок нужно указывать явно с суффиксом — 10m, 2h, 3d. Голое число без суффикса команда не выполняет."
        ]
      },
      {
        key: "unban",
        command: "/unban",
        usage: [
          { label: "Reply на сообщение", line: "/unban" },
          { label: "По @username или ID", line: "/unban (@username|ID)" }
        ],
        description: "Снимает блокировку — участник сможет вернуться в чат по новой ссылке-приглашению.",
        permission: "Администратор Telegram",
        tags: ["Reply", "@username / ID"]
      }
    ]
  },
  {
    id: "cat-kick",
    title: "Кик",
    description: "Удаляет участника из чата без блокировки.",
    commands: [
      {
        key: "kick",
        command: "/kick",
        usage: [
          { label: "Reply на сообщение", line: "/kick [причина]" },
          { label: "По @username или ID", line: "/kick (@username|ID) [причина]" }
        ],
        description: "Исключает участника из чата — он может вернуться по ссылке-приглашению.",
        permission: "Администратор Telegram",
        tags: ["Reply", "@username / ID", "Причина"],
        notes: ["Личное уведомление недоступно: участник уже покидает чат в момент действия."]
      }
    ]
  },
  {
    id: "cat-info",
    title: "Информация",
    description: "Просмотр — не считается наказанием и не публикуется в чат.",
    commands: [
      {
        key: "warns",
        command: "/warns",
        usage: [
          { label: "Reply на сообщение", line: "/warns" },
          { label: "По @username или ID", line: "/warns (@username|ID)" }
        ],
        description: "Показывает число активных и всего выданных предупреждений участнику. Ответ виден только тому, кто запросил.",
        permission: "Администратор Telegram",
        tags: ["Reply", "@username / ID", "Только для запросившего"]
      },
      quickDoc(GROUP_ADMIN_COMMANDS.find((item) => item.command === "info")!, "Администратор Telegram", "В группе")
    ]
  },
  {
    id: "cat-tools",
    title: "Инструменты",
    description: "Действия бота в чате, не связанные с наказанием участников.",
    commands: [
      {
        key: "msg",
        command: "/msg",
        usage: [
          { label: "Текст сообщения", line: "/msg Текст сообщения" }
        ],
        description: "Отправляет сообщение в чат от имени бота — например, для объявлений. Команда удаляется сразу после обработки.",
        permission: "Администратор Telegram",
        tags: ["Причина не нужна", "Поддерживает HTML-разметку"],
        notes: ["Текст поддерживает то же форматирование, что свои команды и автоответы: <b>жирный</b>, <i>курсив</i>, ссылки и т.д."]
      },
      ...GROUP_ADMIN_COMMANDS.filter((item) => ["silence", "unsilence", "settings"].includes(item.command))
        .map((item) => quickDoc(item, "Администратор Telegram; для /settings нужна привязка к панели", "В группе"))
    ]
  },
  {
    id: "cat-private",
    title: "В личных сообщениях",
    description: "Команды пользователя в личном диалоге с ботом. /link требует код из панели; /appeal и /unmute доступны при подходящем наказании.",
    commands: PRIVATE_COMMANDS.map((item) => quickDoc(item, "Личный диалог с ботом", "В личке"))
  }
];
