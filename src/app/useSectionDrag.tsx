import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type KeyboardEvent,
  type PointerEvent,
} from "react";
import { GripVertical } from "lucide-react";
import { SECTION_TITLES, type SectionId } from "../domain/sections";

// Pointer travel before a press on the grip becomes a drag.
const THRESHOLD = 4;
// Distance from the viewport edge where a drag scrolls the page.
const EDGE = 72;

function sectionElement(id: SectionId) {
  return document.querySelector<HTMLElement>(`[data-section="${id}"]`);
}

// The slot `id` would take among the other visible sections for pointer `y`.
function dropIndex(visible: readonly SectionId[], id: SectionId, y: number) {
  return visible
    .filter((section) => section !== id)
    .filter((section) => {
      const rect = sectionElement(section)?.getBoundingClientRect();
      return !!rect && y > rect.top + rect.height / 2;
    }).length;
}

// Whole-section reordering. It uses pointer events on a dedicated grip, never
// HTML drag and drop, so it cannot reach the bookmark tiles' drop handlers.
export function useSectionDrag(
  visible: SectionId[],
  move: (id: SectionId, index: number) => void,
) {
  const [dragging, setDragging] = useState<SectionId>();
  // Insertion index among the other visible sections; undefined means no move.
  const [target, setTarget] = useState<number>();
  const [announcement, setAnnouncement] = useState("");
  const live = useRef({ visible, move });
  const stop = useRef<() => void>(undefined);
  const refocus = useRef<SectionId>(undefined);
  useLayoutEffect(() => {
    live.current = { visible, move };
    // A keyboard move can remount the grip (the bookmarks heading moves
    // between the top bar and the page), so put focus back on it.
    if (refocus.current) {
      document
        .querySelector<HTMLElement>(
          `[data-section-handle="${refocus.current}"]`,
        )
        ?.focus();
      refocus.current = undefined;
    }
  });
  useEffect(() => () => stop.current?.(), []);

  const commit = useCallback((id: SectionId, index: number) => {
    live.current.move(id, index);
    setAnnouncement(`「${SECTION_TITLES[id]}」已移到第 ${index + 1} 个位置`);
  }, []);

  const start = useCallback(
    (id: SectionId, event: PointerEvent<HTMLElement>) => {
      if (event.button !== 0 || stop.current) return;
      // Keep the press from selecting text or starting any native drag.
      event.preventDefault();
      const handle = event.currentTarget;
      const pointer = event.pointerId;
      const startX = event.clientX;
      const startY = event.clientY;
      let y = startY;
      let started = false;
      let index: number | undefined;
      let frame = 0;
      const update = () => {
        const next = dropIndex(live.current.visible, id, y);
        index = next === live.current.visible.indexOf(id) ? undefined : next;
        setTarget(index);
      };
      const scroll = () => {
        const speed =
          y < EDGE
            ? y - EDGE
            : y > innerHeight - EDGE
              ? y - innerHeight + EDGE
              : 0;
        if (speed) {
          window.scrollBy(0, Math.round(speed / 3));
          update();
        }
        frame = requestAnimationFrame(scroll);
      };
      const moved = (e: globalThis.PointerEvent) => {
        if (e.pointerId !== pointer) return;
        y = e.clientY;
        if (!started) {
          if (Math.hypot(e.clientX - startX, e.clientY - startY) < THRESHOLD)
            return;
          started = true;
          setDragging(id);
          document.documentElement.classList.add("section-sorting");
          frame = requestAnimationFrame(scroll);
        }
        update();
      };
      const finish = (keep: boolean) => {
        const result = started && keep ? index : undefined;
        cleanup();
        if (result !== undefined) commit(id, result);
      };
      const up = (e: globalThis.PointerEvent) => {
        if (e.pointerId === pointer) finish(true);
      };
      const cancel = (e: globalThis.PointerEvent) => {
        if (e.pointerId === pointer) finish(false);
      };
      const lost = () => finish(false);
      const key = (e: globalThis.KeyboardEvent) => {
        if (e.key !== "Escape") return;
        // Escape only cancels the drag; it must not also clear search or
        // leave the folder.
        e.preventDefault();
        e.stopImmediatePropagation();
        finish(false);
      };
      const blur = () => finish(false);
      function cleanup() {
        window.removeEventListener("pointermove", moved);
        window.removeEventListener("pointerup", up);
        window.removeEventListener("pointercancel", cancel);
        window.removeEventListener("keydown", key, true);
        window.removeEventListener("blur", blur);
        handle.removeEventListener("lostpointercapture", lost);
        cancelAnimationFrame(frame);
        if (handle.hasPointerCapture?.(pointer))
          handle.releasePointerCapture(pointer);
        document.documentElement.classList.remove("section-sorting");
        stop.current = undefined;
        setDragging(undefined);
        setTarget(undefined);
      }
      try {
        handle.setPointerCapture(pointer);
        handle.addEventListener("lostpointercapture", lost);
      } catch {
        /* window listeners still track the pointer */
      }
      window.addEventListener("pointermove", moved);
      window.addEventListener("pointerup", up);
      window.addEventListener("pointercancel", cancel);
      window.addEventListener("keydown", key, true);
      window.addEventListener("blur", blur);
      stop.current = cleanup;
    },
    [commit],
  );

  const keyMove = useCallback(
    (id: SectionId, event: KeyboardEvent<HTMLElement>) => {
      if (event.key !== "ArrowUp" && event.key !== "ArrowDown") return;
      event.preventDefault();
      const { visible } = live.current;
      const index = visible.indexOf(id) + (event.key === "ArrowUp" ? -1 : 1);
      if (index < 0 || index >= visible.length) return;
      refocus.current = id;
      commit(id, index);
    },
    [commit],
  );

  return { dragging, target, announcement, start, keyMove };
}
export type SectionDrag = ReturnType<typeof useSectionDrag>;

export function SectionHandle({
  id,
  drag,
}: {
  id: SectionId;
  drag: SectionDrag;
}) {
  return (
    <button
      type="button"
      className="icon-button section-handle"
      data-section-handle={id}
      aria-label={`调整「${SECTION_TITLES[id]}」的位置`}
      aria-keyshortcuts="ArrowUp ArrowDown"
      title="拖动调整区域顺序，也可以按 ↑ ↓ 键"
      onPointerDown={(event) => drag.start(id, event)}
      onKeyDown={(event) => drag.keyMove(id, event)}
    >
      <GripVertical size={16} aria-hidden="true" />
    </button>
  );
}
