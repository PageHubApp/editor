/**
 * The More menu (the top bar's gear): a dropdown laid out like a phone's settings screen.
 *
 * Opens on hover of the gear, like the screen-size menu (`useHoverMenu`); a click opens it too.
 *
 * - Home: a grid of icon tiles, one per panel or tool (Theme, Media, Scripts, Components, Modifiers, Layers):
 *   one click opens it and closes the menu. Below them, a row per drill-down screen with a summary on the right
 *   ("2 on", "Panel on the left").
 * - View: on/off switches (grid lines, breakpoint lines, device guides, hidden components, layers docked). A
 *   switch flips in place and the menu stays open.
 * - Layout: which side the settings panel sits on.
 *
 * Rows are the `more/<section>` menu contributions (a plugin adds one by contributing it; rows whose command isn't
 * registered or whose `when` fails are left out): `more/settings`, `more/tools` and the non-switch rows of
 * `more/view` are tiles, the switch rows of `more/view` the View screen, `more/preferences` the Layout screen. A
 * row the menu has no tile for gets a generic icon and its command's title. The menu keeps one height on every
 * screen, so moving between them never resizes it. An outside pointerdown or Escape closes (through the shared
 * `AnchoredPopover` / overlay stack).
 */
import { AutoHideScrollbar } from "../../primitives/AutoHideScrollbar";
import { useState, type RefObject } from "react";
import { commandsFacet, keyLabel, menusFacet, type EditorState, type MenuItem } from "@pagehub/engine";
import { useEditorState, useEditorStore } from "../../react/bindings";
import { AnchoredPopover } from "../../primitives/AnchoredPopover";
import { Icon, type IconName } from "../../primitives/icons";
import { tooltip } from "../../primitives/tooltip";
import { chromeOf } from "../../shell/chromeState";
import { passesWhen } from "../keyboard/context";
import { formatShortcut, usePlatform } from "../keyboard/platform";
import { canvasOf } from "../canvas/canvasState";
import { boardOf, toggleEditorTitle } from "../board/boardState";
import { layersDockedOf } from "../layers/layersKit";

/** The component-board toggle lives in the board connector's own slot; it reads as a tile here rather than a
 * top-bar button (a host editor reaches the components editor from a menu, not a bare top-bar glyph). */
const TOOLS_EXTRA: MenuItem = { command: "component.toggleEditor", group: "tools@20", when: "role != 'client'" };

/** Tile order, icon and short name; a contributed row not listed here gets `box` and its command's title. */
const TILES: Readonly<Record<string, { label: string; icon: IconName; order: number }>> = {
  "panel.theme": { label: "Theme", icon: "palette", order: 10 },
  "panel.media": { label: "Media", icon: "photo", order: 20 },
  "panel.scripts": { label: "Scripts", icon: "code", order: 30 },
  "component.toggleEditor": { label: "Components", icon: "category", order: 40 },
  "panel.modifiers": { label: "Modifiers", icon: "adjustments", order: 50 },
  "panel.layers": { label: "Layers", icon: "layout-rows", order: 60 },
};

/** The View screen's switches: their label and whether each is on. */
const SWITCHES: Readonly<Record<string, { label: string; on: (s: EditorState) => boolean }>> = {
  "view.toggleGridlines": { label: "Grid lines", on: (s) => chromeOf(s).gridlines },
  "view.toggleMarkers": { label: "Breakpoint lines", on: (s) => canvasOf(s).markers },
  "view.toggleGuides": { label: "Device guides", on: (s) => canvasOf(s).guides },
  "view.toggleHidden": { label: "Hidden components", on: (s) => chromeOf(s).showHidden },
  "layers.toggleDocked": { label: "Layers docked in the panel", on: (s) => layersDockedOf(s) },
};

type Screen = "home" | "view" | "layout";
const SCREEN_TITLES: Record<Exclude<Screen, "home">, string> = { view: "View", layout: "Layout" };

const ROW = "flex w-full items-center gap-2.5 rounded-lg px-2 py-2 text-left text-sm text-base-content/85 hover:bg-base-200 disabled:cursor-default disabled:opacity-40";

/** The tile's name: the components toggle names where it goes. */
function tileLabel(command: string, s: EditorState, fallback: string): string {
  if (command === "component.toggleEditor") return boardOf(s).open ? "Page editor" : "Components";
  return TILES[command]?.label ?? fallback;
}

/** `hover`: the gear's hover handlers (`useHoverMenu`), so resting on the menu keeps it open and leaving closes it. */
export function MoreMenu({ anchor, hover }: { anchor?: RefObject<HTMLElement | null>; hover?: { enter(): void; leave(): void } }) {
  const editor = useEditorStore();
  const platform = usePlatform();
  const state = useEditorState((s) => s);
  const [screen, setScreen] = useState<Screen>("home");
  const commands = state.facet(commandsFacet);
  const menus = state.facet(menusFacet);
  const rowsOf = (slot: string, extra?: MenuItem) => {
    const contributed = menus[slot] ?? [];
    const all = extra && !contributed.some((m) => m.command === extra.command) ? [...contributed, extra] : contributed;
    return all.filter((m) => commands.has(m.command) && passesWhen(editor, m.when));
  };
  const view = rowsOf("more/view");
  const switches = view.filter((m) => SWITCHES[m.command]);
  const tiles = [...rowsOf("more/settings"), ...rowsOf("more/tools", TOOLS_EXTRA), ...view.filter((m) => !SWITCHES[m.command])]
    .map((m, i) => ({ m, o: TILES[m.command]?.order ?? 100 + i }))
    .sort((a, b) => a.o - b.o)
    .map((x) => x.m);
  const preferences = rowsOf("more/preferences");
  const close = () => void editor.run("drawer.close");
  const titleOf = (m: MenuItem) => commands.get(m.command)!.title;
  const withShortcut = (label: string, command: string) => {
    const key = keyLabel(editor, command, platform);
    return key ? `${label} (${formatShortcut(key, platform)})` : label;
  };
  const onCount = switches.filter((m) => SWITCHES[m.command]!.on(state)).length;
  const panelLeft = chromeOf(state).sidebarLeft;

  const back = (title: string) => (
    <div className="border-base-300 mb-1 flex items-center gap-1 border-b pb-1.5">
      <button type="button" data-more-back="" aria-label="Back" className="hover:bg-base-200 inline-flex size-7 items-center justify-center rounded-lg" onClick={() => setScreen("home")}>
        <Icon name="arrow-left" className="size-4" />
      </button>
      <span className="text-sm font-medium">{title}</span>
    </div>
  );

  const home = (
    <>
      {tiles.length > 0 && (
        <div role="group" aria-label="Panels and tools" className="grid grid-cols-3 gap-1.5">
          {tiles.map((m) => {
            const label = tileLabel(m.command, state, titleOf(m));
            return (
              <button
                key={m.command}
                type="button"
                role="menuitem"
                data-command={m.command}
                aria-label={label}
                disabled={!editor.can(m.command)}
                className="border-base-300 text-base-content hover:bg-base-200 flex flex-col items-center gap-1.5 rounded-lg border px-1 py-2.5 text-xs disabled:opacity-40"
                onClick={() => (editor.run(m.command), close())}
                {...tooltip(withShortcut(m.command === "component.toggleEditor" ? toggleEditorTitle(state) : titleOf(m), m.command), "bottom")}
              >
                <Icon name={TILES[m.command]?.icon ?? "box"} className="size-5" />
                <span className="w-full truncate text-center">{label}</span>
              </button>
            );
          })}
        </div>
      )}
      {(switches.length > 0 || preferences.length > 0) && (
        <div className="border-base-300 mt-2 border-t pt-1">
          {switches.length > 0 && (
            <button type="button" role="menuitem" data-more-open="view" className={ROW} onClick={() => setScreen("view")}>
              <Icon name="eye" className="text-base-content/60 size-4" />
              <span className="flex-1">View</span>
              <span className="text-base-content/50 text-xs">{onCount} on</span>
              <Icon name="chevron-right" className="text-base-content/40 size-3.5" />
            </button>
          )}
          {preferences.length > 0 && (
            <button type="button" role="menuitem" data-more-open="layout" className={ROW} onClick={() => setScreen("layout")}>
              <Icon name={panelLeft ? "layout-sidebar" : "layout-sidebar-right"} className="text-base-content/60 size-4" />
              <span className="flex-1">Layout</span>
              <span className="text-base-content/50 text-xs">Panel on the {panelLeft ? "left" : "right"}</span>
              <Icon name="chevron-right" className="text-base-content/40 size-3.5" />
            </button>
          )}
        </div>
      )}
    </>
  );

  const viewScreen = (
    <>
      {back(SCREEN_TITLES.view)}
      {switches.map((m) => {
        const sw = SWITCHES[m.command]!;
        const on = sw.on(state);
        return (
          <button key={m.command} type="button" role="menuitemcheckbox" aria-checked={on} data-command={m.command} disabled={!editor.can(m.command)} className={ROW} onClick={() => editor.run(m.command)} {...(keyLabel(editor, m.command, platform) ? tooltip(withShortcut(sw.label, m.command), "left") : {})}>
            <span className="flex-1">{sw.label}</span>
            <span aria-hidden className={`relative inline-flex h-4 w-7 shrink-0 rounded-full transition-colors ${on ? "bg-base-content" : "bg-base-content/20"}`}>
              <span className={`bg-base-100 absolute top-0.5 size-3 rounded-full transition-[left] ${on ? "left-3.5" : "left-0.5"}`} />
            </span>
          </button>
        );
      })}
    </>
  );

  const layoutScreen = (
    <>
      {back(SCREEN_TITLES.layout)}
      {preferences.map((m) =>
        m.command === "sidebar.toggleSide" ? (
          <div key={m.command} role="radiogroup" aria-label="Settings panel side" data-command={m.command} className="flex flex-col gap-1">
            <span className="text-base-content/60 px-2 pt-1 text-xs">Settings panel</span>
            <div className="grid grid-cols-2 gap-1.5">
              {(["left", "right"] as const).map((side) => {
                const selected = (side === "left") === panelLeft;
                return (
                  <button
                    key={side}
                    type="button"
                    role="radio"
                    aria-checked={selected}
                    data-panel-side={side}
                    className={`flex flex-col items-center gap-1.5 rounded-lg border px-1 py-2.5 text-xs capitalize transition ${selected ? "border-primary bg-primary/10 text-primary" : "border-base-300 text-base-content hover:bg-base-200"}`}
                    onClick={() => !selected && editor.run(m.command)}
                  >
                    <Icon name={side === "left" ? "layout-sidebar" : "layout-sidebar-right"} className="size-5" />
                    {side}
                  </button>
                );
              })}
            </div>
          </div>
        ) : (
          <button key={m.command} type="button" role="menuitem" data-command={m.command} disabled={!editor.can(m.command)} className={ROW} onClick={() => (editor.run(m.command), close())}>
            <span className="flex-1">{titleOf(m)}</span>
          </button>
        ),
      )}
    </>
  );

  return (
    <AnchoredPopover open onOpenChange={(next) => !next && close()} anchor={anchor} placement="bottom-end" maxHeightCeiling={0.7 * window.innerHeight} className="bg-base-100 text-base-content border-base-300 w-72 rounded-xl border shadow-lg">
      <nav role="navigation" aria-label="Editor menu" data-more-menu="" data-more-screen={screen} onMouseEnter={hover?.enter} onMouseLeave={hover?.leave} className="flex h-64 flex-col">
        <AutoHideScrollbar className="min-h-0 flex-1 p-2">
        {screen === "home" ? home : screen === "view" ? viewScreen : layoutScreen}
        </AutoHideScrollbar>
      </nav>
    </AnchoredPopover>
  );
}
