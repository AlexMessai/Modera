import assert from "node:assert/strict";
import { test } from "node:test";
import { GROUP_ADMIN_COMMANDS, GROUP_MEMBER_COMMANDS, PRIVATE_COMMANDS, renderCommandCatalog } from "@/server/telegram/command-catalog";
import { COMMAND_CATEGORIES } from "@/components/commands-reference-data";

test("Telegram menus and /cmd cover the same built-in commands", () => {
  const text = renderCommandCatalog({ context: "private" });
  const commands = [...PRIVATE_COMMANDS, ...GROUP_MEMBER_COMMANDS, ...GROUP_ADMIN_COMMANDS];
  for (const { command, description } of commands) {
    assert.match(text, new RegExp(`/${command}\\b`));
    assert.ok(description.length <= 256);
  }
  assert.equal(new Set(PRIVATE_COMMANDS.map(({ command }) => command)).size, PRIVATE_COMMANDS.length);
  assert.equal(new Set([...GROUP_MEMBER_COMMANDS, ...GROUP_ADMIN_COMMANDS].map(({ command }) => command)).size,
    GROUP_MEMBER_COMMANDS.length + GROUP_ADMIN_COMMANDS.length);
});

test("panel reference covers the Telegram command menu", () => {
  const documented = new Set(COMMAND_CATEGORIES.flatMap((category) => category.commands.map((item) => item.command.slice(1))));
  for (const { command } of [...PRIVATE_COMMANDS, ...GROUP_MEMBER_COMMANDS, ...GROUP_ADMIN_COMMANDS]) {
    assert.ok(documented.has(command), `/${command} is missing from the panel reference`);
  }
});

test("/cmd lists chat commands according to the reader's admin rights", () => {
  const customCommands = [
    { trigger: "rules_here", adminOnly: false },
    { trigger: "admin_note", adminOnly: true }
  ];
  const memberText = renderCommandCatalog({ context: "group", isAdmin: false, customCommands });
  const adminText = renderCommandCatalog({ context: "group", isAdmin: true, customCommands });
  assert.match(memberText, /\/rules_here/);
  assert.doesNotMatch(memberText, /\/admin_note/);
  assert.match(adminText, /\/admin_note — только для администраторов/);
});
