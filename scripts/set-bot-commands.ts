import "dotenv/config";
import { TelegramClient } from "../src/server/telegram/client";
import { GROUP_ADMIN_COMMANDS, GROUP_MEMBER_COMMANDS, PRIVATE_COMMANDS } from "../src/server/telegram/command-catalog";

async function main() {
  if (process.env.VERCEL === "1" && process.env.VERCEL_ENV !== "production") {
    console.log("Skipping Telegram command setup outside Vercel production");
    return;
  }

  const token = process.env.TELEGRAM_BOT_TOKEN;
  if (!token) throw new Error("Missing required environment variable: TELEGRAM_BOT_TOKEN");

  const client = new TelegramClient(token);
  const scopes = [
    { type: "default" as const, commands: PRIVATE_COMMANDS },
    { type: "all_group_chats" as const, commands: GROUP_MEMBER_COMMANDS },
    { type: "all_chat_administrators" as const, commands: [...GROUP_MEMBER_COMMANDS, ...GROUP_ADMIN_COMMANDS] }
  ];
  for (const { type, commands } of scopes) {
    if (!await client.setMyCommands(commands, type)) throw new Error(`Telegram did not accept commands for ${type}`);
    console.log(`Set ${commands.length} Telegram commands for ${type}`);
  }
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : "Telegram command setup failed");
  process.exit(1);
});
