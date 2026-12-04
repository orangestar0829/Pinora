import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type MouseEvent,
  type DragEvent,
} from "react";
import {
  MoreHorizontal,
  ArrowUpRight,
  Folder,
  Pencil,
  Trash2,
  MoveRight,
  Copy,
  Image,
  RotateCcw,
} from "lucide-react";
import { BookmarkIcon } from "../../components/BookmarkIcon";
import type { Runtime } from "../../app/runtime";
import { canMove, type BookmarkNode } from "../../domain/tree";
import type { BookmarkAction } from "./BookmarkDialogs";
import { safeHref } from "../../domain/url";
import { MONOGRAM_TONES, monogram } from "../../components/siteIcon";
import { useGridColumns } from "../history/useGridColumns";

// Up/Down move to the closest tile in the next row, whatever the tile widths.
function verticalNeighbor(
  items: HTMLElement[],
  current: HTMLElement,
  down: boolean,
) {
  const from = current.getBoundingClientRect();
  const center = from.left + from.width / 2;
  const rows = items
    .filter((item) => item !== current)
    .map((item) => ({ item, rect: item.getBoundingClientRect() }))
    .filter(({ rect }) =>
      down ? rect.top >= from.bottom - 1 : rect.bottom <= from.top + 1,
    );
  if (!rows.length) return down ? items[items.length - 1] : items[0];
  const edge = down
    ? Math.min(...rows.map(({ rect }) => rect.top))
    : Math.max(...rows.map(({ rect }) => rect.bottom));
  const row = rows.filter(({ rect }) =>
    down ? rect.top <= edge + 1 : rect.bottom >= edge - 1,
  );
  const distance = (rect: DOMRect) =>
    rect.left > center
      ? rect.left - center
      : rect.right < center
        ? center - rect.right
        : 0;
  return row.reduce((best, entry) =>
    distance(entry.rect) < distance(best.rect) ? entry : best,
  ).item;
}
export function BookmarkGrid({
  nodes,
  runtime,
  editing,
  searching,
  onOpen,
  onAction,
  onError,
}: {
  nodes: BookmarkNode[];
  runtime: Runtime;
  editing: boolean;
  searching: boolean;
  onOpen: (node: BookmarkNode, event?: MouseEvent) => void;
  onAction: (action: BookmarkAction) => void;
  onError: (error: string) => void;
}) {
  const [menu, setMenu] = useState<{
    node: BookmarkNode;
    x: number;
    y: number;
  }>();
  const [drag, setDrag] = useState("");
  const [drop, setDrop] = useState<{
    id: string;
    zone: string;
    valid: boolean;
  }>();
  const grid = useRef<HTMLDivElement | null>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const { layout, preset } = runtime.settings.value;
  const bento = preset === "bento";
  const { gridRef, columns } = useGridColumns(layout, preset);
  // Folders take the palette in order, so neighbours never share a color.
  const folderTones = new Map(
    nodes
      .filter((node) => node.folder)
      .map((node, index) => [node.id, index % MONOGRAM_TONES]),
  );
  const attachGrid = useCallback(
    (element: HTMLDivElement | null) => {
      grid.current = element;
      gridRef(element);
    },
    [gridRef],
  );
  useEffect(() => {
    if (!menu) return;
    menuRef.current?.querySelector<HTMLButtonElement>("button")?.focus();
    const close = (event: Event) => {
      if (!menuRef.current?.contains(event.target as Node)) setMenu(undefined);
    };
    const key = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setMenu(undefined);
        grid.current
          ?.querySelector<HTMLElement>(
            `[data-bookmark-id="${CSS.escape(menu.node.id)}"]`,
          )
          ?.focus();
      }
    };
    window.addEventListener("pointerdown", close);
    window.addEventListener("keydown", key);
    return () => {
      window.removeEventListener("pointerdown", close);
      window.removeEventListener("keydown", key);
    };
  }, [menu]);
  function context(node: BookmarkNode, x: number, y: number) {
    setMenu({
      node,
      x: Math.max(8, Math.min(x, innerWidth - 232)),
      y: Math.max(8, Math.min(y, innerHeight - 410)),
    });
  }
  function target(event: DragEvent, node: BookmarkNode) {
    const rect = event.currentTarget.getBoundingClientRect();
    const fraction = (event.clientX - rect.left) / rect.width;
    const zone =
      node.folder && fraction > 0.24 && fraction < 0.76
        ? "inside"
        : fraction < 0.5
          ? "before"
          : "after";
    const parent = zone === "inside" ? node.id : node.parentId;
    return {
      id: node.id,
      zone,
      parent,
      valid:
        !searching &&
        !!parent &&
        canMove(
          runtime.bookmarks.tree,
          drag || event.dataTransfer.getData("text/pinora-bookmark"),
          parent,
        ) &&
        drag !== node.id,
    };
  }
  async function dropNode(event: DragEvent, node: BookmarkNode) {
    event.preventDefault();
    const result = target(event, node);
    const source = drag || event.dataTransfer.getData("text/pinora-bookmark");
    setDrop(undefined);
    setDrag("");
    if (!result.valid || !result.parent) {
      onError("不能移动到此处。");
      return;
    }
    const siblings = runtime.bookmarks.tree.nodes
      .get(result.parent)!
      .children.filter((id) => id !== source);
    const index =
      result.zone === "inside"
        ? undefined
        : siblings.indexOf(node.id) + (result.zone === "after" ? 1 : 0);
    try {
      await runtime.bookmarks.move(source, result.parent, index);
    } catch (error) {
      onError(String(error));
    }
  }
  function run(task: () => Promise<unknown>) {
    setMenu(undefined);
    void task().catch((error) => onError(String(error)));
  }
  const node = menu?.node;
  const editable = node && !node.protected && !node.readOnly;
  return (
    <>
      <div
        className={`bookmark-grid labels-${layout.labels}`}
        ref={attachGrid}
        onKeyDown={(event) => {
          const focused = document.activeElement as HTMLElement;
          const id =
            focused.closest<HTMLElement>("[data-bookmark-id]")?.dataset
              .bookmarkId;
          const current = nodes.find((n) => n.id === id);
          if (!current || focused.tagName === "BUTTON") return;
          if (event.key === "F2" || event.key === "Delete") {
            if (!current.protected && !current.readOnly) {
              event.preventDefault();
              onAction({
                kind: event.key === "F2" ? "edit" : "delete",
                node: current,
              });
            }
          }
          if (event.key.startsWith("Arrow")) {
            const items = [
              ...grid.current!.querySelectorAll<HTMLElement>(
                "[data-bookmark-id]",
              ),
            ];
            const index = nodes.indexOf(current);
            event.preventDefault();
            if (event.key === "ArrowRight" || event.key === "ArrowLeft")
              items[
                Math.max(
                  0,
                  Math.min(
                    items.length - 1,
                    index + (event.key === "ArrowRight" ? 1 : -1),
                  ),
                )
              ]?.focus();
            else if (items[index])
              verticalNeighbor(
                items,
                items[index],
                event.key === "ArrowDown",
              )?.focus();
          }
        }}
      >
        {nodes.map((item) => (
          <div
            key={item.id}
            className={`bookmark-tile ${bento && item.folder ? `folder-tile tone-${folderTones.get(item.id)} ${columns >= 3 ? "wide" : ""}` : ""} ${drag === item.id ? "dragging" : ""} ${drop?.id === item.id ? `drop-${drop.zone} ${drop.valid ? "drop-valid" : "drop-invalid"}` : ""}`}
            draggable={!searching && !item.protected && !item.readOnly}
            onDragStart={(e) => {
              setDrag(item.id);
              e.dataTransfer.setData("text/pinora-bookmark", item.id);
              e.dataTransfer.effectAllowed = "move";
            }}
            onDragEnd={() => {
              setDrag("");
              setDrop(undefined);
            }}
            onDragOver={(e) => {
              e.preventDefault();
              const state = target(e, item);
              setDrop(state);
              e.dataTransfer.dropEffect = state.valid ? "move" : "none";
            }}
            onDragLeave={() => setDrop(undefined)}
            onDrop={(e) => void dropNode(e, item)}
            onContextMenu={(e) => {
              e.preventDefault();
              context(item, e.clientX, e.clientY);
            }}
          >
            <a
              className="tile-main"
              data-bookmark-id={item.id}
              href={safeHref(item.url)}
              title={
                searching
                  ? `${item.title}\n${item.path.map((id) => runtime.bookmarks.tree.nodes.get(id)?.title).join(" / ")}\n${item.url ?? ""}`
                  : `${item.title}${item.url ? `\n${item.url}` : ""}`
              }
              onClick={(e) => {
                e.preventDefault();
                onOpen(item, e);
              }}
              onAuxClick={(e) => {
                if (e.button === 1) {
                  e.preventDefault();
                  onOpen(item, e);
                }
              }}
              onKeyDown={(e) => {
                if (e.key === " " && item.folder) {
                  e.preventDefault();
                  onOpen(item);
                }
                if (
                  (e.shiftKey && e.key === "F10") ||
                  e.key === "ContextMenu"
                ) {
                  e.preventDefault();
                  const rect = e.currentTarget.getBoundingClientRect();
                  context(item, rect.left + 30, rect.top + 30);
                }
              }}
            >
              <BookmarkIcon node={item} runtime={runtime} />
              <span className="tile-text">
                <span className="tile-title">{item.title}</span>
                {layout.showHostname && (
                  <span className="tile-meta">
                    {item.folder
                      ? `${item.children.length} 个项目`
                      : item.hostname}
                  </span>
                )}
                {searching && (
                  <span className="tile-path">
                    {item.path
                      .slice(-2)
                      .map((id) => runtime.bookmarks.tree.nodes.get(id)?.title)
                      .join(" / ")}
                  </span>
                )}
              </span>
              {bento && item.folder && item.children.length > 0 && (
                <FolderStack node={item} runtime={runtime} />
              )}
            </a>
            <button
              className={`tile-menu icon-button ${editing ? "visible" : ""}`}
              aria-label={`管理 ${item.title}`}
              onClick={(e) => {
                const rect = e.currentTarget.getBoundingClientRect();
                context(item, rect.left, rect.bottom + 5);
              }}
            >
              <MoreHorizontal size={17} />
            </button>
            {item.folder && (
              <span className="folder-corner">
                <Folder size={12} />
              </span>
            )}
          </div>
        ))}
      </div>
      {menu && node && (
        <div
          className="context-menu"
          ref={menuRef}
          role="menu"
          aria-label={`管理 ${node.title}`}
          style={{ left: menu.x, top: menu.y }}
        >
          <div className="menu-caption">{node.title}</div>
          <button
            role="menuitem"
            onClick={() => {
              setMenu(undefined);
              onOpen(node);
            }}
          >
            <ArrowUpRight size={16} />
            {node.folder ? "打开文件夹" : "打开"}
          </button>
          {node.url && (
            <>
              <button
                role="menuitem"
                onClick={() =>
                  run(() => runtime.adapter.open(node.url!, "new"))
                }
              >
                在新标签页打开
              </button>
              <button
                role="menuitem"
                onClick={() =>
                  run(() => runtime.adapter.open(node.url!, "background"))
                }
              >
                在后台打开
              </button>
              <button
                role="menuitem"
                onClick={() =>
                  run(() => navigator.clipboard.writeText(node.url!))
                }
              >
                <Copy size={16} />
                复制网址
              </button>
            </>
          )}
          <hr />
          <button
            role="menuitem"
            disabled={!editable}
            onClick={() => {
              setMenu(undefined);
              onAction({ kind: "edit", node });
            }}
          >
            <Pencil size={16} />
            {node.folder ? "重命名" : "编辑书签"}
          </button>
          <button
            role="menuitem"
            disabled={!editable}
            onClick={() => {
              setMenu(undefined);
              onAction({ kind: "move", node });
            }}
          >
            <MoveRight size={16} />
            移动到…
          </button>
          <button
            role="menuitem"
            onClick={() => {
              setMenu(undefined);
              window.dispatchEvent(
                new CustomEvent("pinora:custom-icon", { detail: node.id }),
              );
            }}
          >
            <Image size={16} />
            自定义图标
          </button>
          <button
            role="menuitem"
            disabled={!runtime.settings.value.iconMappings[node.id]}
            onClick={() =>
              run(() =>
                runtime.settings.update((d) => {
                  delete d.iconMappings[node.id];
                }),
              )
            }
          >
            <RotateCcw size={16} />
            重置图标
          </button>
          <hr />
          <button
            className="danger-text"
            role="menuitem"
            disabled={!editable}
            onClick={() => {
              setMenu(undefined);
              onAction({ kind: "delete", node });
            }}
          >
            <Trash2 size={16} />
            删除
          </button>
        </div>
      )}
    </>
  );
}

// Bento folders show who lives inside: up to four overlapping letter badges.
function FolderStack({
  node,
  runtime,
}: {
  node: BookmarkNode;
  runtime: Runtime;
}) {
  const children = node.children
    .slice(0, 4)
    .map((id) => runtime.bookmarks.tree.nodes.get(id))
    .filter((child): child is BookmarkNode => !!child);
  return (
    <span className="tile-stack" aria-hidden="true">
      {children.map((child) => {
        const { letter, tone } = monogram(child.hostname, child.title);
        return (
          <span key={child.id} className={`monogram tone-${tone}`}>
            {child.folder ? <Folder size={13} strokeWidth={2.4} /> : letter}
          </span>
        );
      })}
    </span>
  );
}
