import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { Runtime } from "../../app/runtime";
import { createPreviewAdapter } from "../../browser/preview";
import { defaults } from "../../storage/settings";
import type { HistoryChange, RecentVisit } from "../../types/browser";
import { RecentVisits } from "./RecentVisits";
import { TopSites } from "./TopSites";

let root: Root;
let host: HTMLDivElement;

beforeEach(() => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  vi.stubGlobal(
    "ResizeObserver",
    class {
      observe() {}
      disconnect() {}
    },
  );
  host = document.createElement("div");
  document.body.append(host);
  root = createRoot(host);
});

afterEach(async () => {
  await act(async () => root.unmount());
  host.remove();
  vi.unstubAllGlobals();
});

function deferred<T>() {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>((done) => {
    resolve = done;
  });
  return { promise, resolve };
}

const page = (name: string): RecentVisit => ({
  id: name,
  title: `Page ${name}`,
  url: `https://${name}.example.test/`,
  lastVisitTime: 1,
});

function setup(first = [page("first")]) {
  const read = vi.fn().mockResolvedValue(first);
  const permission = vi.fn().mockResolvedValue(true);
  let listener!: (change: HistoryChange) => void;
  const subscribe = (next: (change: HistoryChange) => void) => {
    listener = next;
    return () => {};
  };
  const adapter = {
    ...createPreviewAdapter(),
    preview: false,
    hasHistoryPermission: permission,
    hasTopSitesPermission: permission,
    getRecentVisits: read,
    getTopSites: read,
    onHistoryChanged: subscribe,
    onTopSitesChanged: subscribe,
    open: vi.fn().mockResolvedValue(undefined),
  };
  const runtime = {
    adapter,
    settings: { value: defaults },
  } as unknown as Runtime;
  const change = (next: HistoryChange = { kind: "permission" }) =>
    listener(next);
  return { read, permission, adapter, runtime, change };
}

const links = () =>
  [...host.querySelectorAll(".tile-main")].map((link) =>
    link.getAttribute("href"),
  );

for (const Component of [RecentVisits, TopSites]) {
  describe(Component.name, () => {
    const mount = (runtime: Runtime) =>
      act(async () => root.render(createElement(Component, { runtime })));
    const unmount = () => act(async () => root.render(null));

    for (const [name, target, type] of [
      ["focus", window, "focus"],
      ["a visible tab", document, "visibilitychange"],
    ] as const) {
      it(`keeps the opened list on ${name}, checking only access`, async () => {
        const { read, permission, adapter, runtime } = setup();
        await mount(runtime);
        const card = host.querySelector<HTMLAnchorElement>(".tile-main")!;
        read.mockResolvedValue([page("newer"), page("first")]);
        permission.mockClear();
        await act(async () => {
          target.dispatchEvent(new Event(type));
        });
        expect(permission).toHaveBeenCalledOnce();
        expect(read).toHaveBeenCalledOnce();
        expect(host.querySelector(".tile-main")).toBe(card);
        await act(async () => card.click());
        expect(adapter.open).toHaveBeenCalledWith(
          "https://first.example.test/",
          "current",
        );
      });
    }

    it("shows the same list when mounted again on the same page", async () => {
      const { read, permission, runtime } = setup();
      await mount(runtime);
      await unmount();
      read.mockResolvedValue([page("newer")]);
      permission.mockClear();
      await mount(runtime);
      expect(links()).toEqual(["https://first.example.test/"]);
      expect(read).toHaveBeenCalledOnce();
      expect(permission).toHaveBeenCalled();
    });

    it("reads a fresh list when access is granted on the page", async () => {
      const { read, runtime, change } = setup();
      await mount(runtime);
      read.mockResolvedValue([page("granted")]);
      await act(async () => change());
      expect(links()).toEqual(["https://granted.example.test/"]);
    });

    it("clears cards when a focus permission check is denied", async () => {
      const { read, permission, runtime } = setup();
      await mount(runtime);
      read.mockClear();
      permission.mockResolvedValue(false);
      await act(async () => {
        window.dispatchEvent(new Event("focus"));
      });
      expect(host.querySelector(".tile-main")).toBeNull();
      expect(host.textContent).toContain("权限");
      expect(read).not.toHaveBeenCalled();
      // The dropped list does not come back on a later mount.
      permission.mockResolvedValue(true);
      read.mockResolvedValue([page("later")]);
      await unmount();
      await mount(runtime);
      expect(links()).toEqual(["https://later.example.test/"]);
    });

    it("clears cards and shows a failed focus permission check", async () => {
      const { permission, runtime } = setup();
      await mount(runtime);
      permission.mockRejectedValueOnce(new Error("focus check failed"));
      await act(async () => {
        window.dispatchEvent(new Event("focus"));
      });
      expect(host.querySelector(".tile-main")).toBeNull();
      expect(host.querySelector('[role="alert"]')?.textContent).toContain(
        "focus check failed",
      );
    });

    it("ignores an older read once access is revoked", async () => {
      const { read, permission, runtime, change } = setup();
      await mount(runtime);
      const pending = deferred<RecentVisit[]>();
      read.mockReturnValueOnce(pending.promise);
      await act(async () => change());
      permission.mockResolvedValue(false);
      await act(async () => change());
      await act(async () => pending.resolve([page("stale")]));
      expect(host.querySelector(".tile-main")).toBeNull();
      expect(host.textContent).toContain("权限");
    });

    if (Component === RecentVisits) {
      it("drops deleted pages at once without reading again", async () => {
        const { read, runtime, change } = setup([
          page("kept"),
          page("deleted"),
        ]);
        await mount(runtime);
        await act(async () =>
          change({ kind: "removed", urls: ["https://deleted.example.test/"] }),
        );
        expect(links()).toEqual(["https://kept.example.test/"]);
        await unmount();
        await mount(runtime);
        expect(links()).toEqual(["https://kept.example.test/"]);
        await act(async () => change({ kind: "removed", urls: "all" }));
        expect(links()).toEqual([]);
        expect(host.textContent).toContain("暂无最近访问记录");
        expect(read).toHaveBeenCalledOnce();
      });

      it("reads again when pages are deleted during the first read", async () => {
        const { read, runtime, change } = setup();
        const pending = deferred<RecentVisit[]>();
        read
          .mockReturnValueOnce(pending.promise)
          .mockResolvedValueOnce([page("kept")]);
        await mount(runtime);
        await act(async () =>
          change({ kind: "removed", urls: ["https://deleted.example.test/"] }),
        );
        await act(async () => pending.resolve([page("kept"), page("deleted")]));
        expect(links()).toEqual(["https://kept.example.test/"]);
        expect(read).toHaveBeenCalledTimes(2);
      });

      it("clears history if access is lost before the first read finishes", async () => {
        const { read, permission, runtime } = setup();
        const pending = deferred<RecentVisit[]>();
        read.mockReturnValueOnce(pending.promise);
        await mount(runtime);
        permission.mockResolvedValue(false);
        await act(async () => pending.resolve([page("first")]));
        expect(host.querySelector(".tile-main")).toBeNull();
        expect(host.textContent).toContain("权限");
      });
    }
  });
}
