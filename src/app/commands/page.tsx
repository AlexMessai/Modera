import type { Metadata } from "next";
import { CommandsReference } from "@/components/commands-reference-client";
import { COMMAND_CATEGORIES } from "@/components/commands-reference-data";
import { Sidebar } from "@/components/sidebar";
import { getCurrentAdmin } from "@/server/auth/session";
import { listChats } from "@/server/services/chat-service";
import { listChatsForAdmin } from "@/server/services/chat-admin-access-service";

export const metadata: Metadata = {
  title: "Команды Modera",
  description: "Команды Telegram-бота Modera для участников и администраторов."
};

function CommandsContent() {
  return (
    <main className="cmd-page">
      <header className="cmd-page-header">
        <div className="brand"><span className="brand-mark">M</span><span>Modera</span></div>
        <h1>Команды Modera</h1>
        <p>Здесь собраны встроенные команды для группы и личного диалога с ботом. Команда /cmd показывает их прямо в Telegram и добавляет включённые пользовательские команды текущего чата.</p>

        <div className="cmd-note-grid">
          <div className="cmd-note"><strong>Цель модерации</strong><div>Ответьте (Reply) на сообщение участника или укажите <code>@username</code> / Telegram ID. Для mute и ban срок задаётся как <code>10m</code>, <code>2h</code> или <code>3d</code>.</div></div>
          <div className="cmd-note"><strong>Права</strong><div>Действия модерации и настройки требуют прав администратора чата в Telegram. Для /settings также нужна привязка аккаунта к панели через /link.</div></div>
          <div className="cmd-note"><strong>Пользовательские команды</strong><div>Создаются в настройках конкретного чата. Включённые команды видны по /cmd в этом чате; часть из них доступна только администраторам.</div></div>
        </div>
      </header>

      <CommandsReference categories={COMMAND_CATEGORIES} />
    </main>
  );
}

// Public reference page (no login required) -- but a logged-in admin who
// reaches it from the sidebar's "Команды" link should stay inside the same
// admin shell as every other tab, not lose the sidebar to a bare page. So
// this is the one route outside the (admin) route group that still renders
// Sidebar, conditionally, via a plain getCurrentAdmin() lookup (never
// redirects, unlike requireAdminPage) -- anonymous visitors keep today's
// bare public layout untouched.
export default async function CommandsPage() {
  const admin = await getCurrentAdmin();
  if (!admin) return <CommandsContent />;

  const visibleChatIds = await listChatsForAdmin(admin.id);
  const chatList = await listChats({ page: 1, pageSize: 100, visibleChatIds });
  const chats = chatList.items.map((chat) => ({ id: chat.id, title: chat.title, status: chat.status }));

  return (
    <div className="admin-shell">
      <Sidebar
        admin={{ displayName: admin.displayName, email: admin.email ?? "", role: admin.role, scope: admin.scope }}
        chats={chats}
      />
      <div className="admin-main"><CommandsContent /></div>
    </div>
  );
}
