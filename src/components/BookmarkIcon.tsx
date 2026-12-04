import { useEffect, useState } from "react";
import { Folder } from "lucide-react";
import type { BookmarkNode } from "../domain/tree";
import type { Runtime } from "../app/runtime";
import type { BrowserAdapter } from "../types/browser";
import { hostname } from "../domain/url";
import { assetStore } from "../storage/assets";
import { monogram } from "./siteIcon";
import { useFavicon } from "./useFavicon";
export function BookmarkIcon({
  node,
  runtime,
}: {
  node: BookmarkNode;
  runtime: Runtime;
}) {
  const asset = runtime.settings.value.iconMappings[node.id];
  const [custom, setCustom] = useState<string>();
  const [failed, setFailed] = useState<string>();
  useEffect(() => {
    let alive = true;
    let url: string | undefined;
    setCustom(undefined);
    if (asset)
      void assetStore
        .get(asset)
        .then((blob) => {
          if (alive && blob) {
            url = URL.createObjectURL(blob);
            setCustom(url);
          }
        })
        .catch(() => undefined);
    return () => {
      alive = false;
      if (url) URL.revokeObjectURL(url);
    };
  }, [asset]);
  if (
    runtime.settings.value.preset === "bento" &&
    !node.folder &&
    !(custom && failed !== custom)
  )
    return (
      <BadgeIcon adapter={runtime.adapter} url={node.url} label={node.title} />
    );
  const source =
    custom ?? (node.url ? runtime.adapter.favicon(node.url, 64) : undefined);
  return (
    <span className={`bookmark-icon ${node.folder ? "folder-icon" : ""}`}>
      {source && failed !== source ? (
        <img src={source} alt="" onError={() => setFailed(source)} />
      ) : node.folder ? (
        <Folder strokeWidth={1.55} />
      ) : (
        <span>
          {(node.hostname.replace(/^www\./, "") || node.title)
            .slice(0, 1)
            .toUpperCase()}
        </span>
      )}
    </span>
  );
}

// Bento style: the site's own favicon on white, or a colored letter when the
// browser only has its generic placeholder for the page.
export function BadgeIcon({
  adapter,
  url,
  label,
}: {
  adapter: BrowserAdapter;
  url: string | undefined;
  label: string;
}) {
  const favicon = useFavicon(adapter, url, 64);
  if (favicon.status === "ready")
    return (
      <span className="bookmark-icon has-favicon">
        <img
          src={favicon.src}
          alt=""
          draggable={false}
          onError={favicon.fail}
        />
      </span>
    );
  if (favicon.status === "pending")
    return <span className="bookmark-icon is-pending" />;
  const { letter, tone } = monogram(hostname(url), label);
  return (
    <span className={`bookmark-icon monogram tone-${tone}`}>
      <span>{letter}</span>
    </span>
  );
}
