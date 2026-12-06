// The home page stacks three blocks. Their order is a user setting; hidden
// blocks keep their slot so turning them back on restores the saved position.
export const SECTION_IDS = ["bookmarks", "recent", "top"] as const;
export type SectionId = (typeof SECTION_IDS)[number];

export const SECTION_TITLES: Record<SectionId, string> = {
  bookmarks: "书签",
  recent: "最近访问",
  top: "热门网站",
};

// Keep known IDs once each, in the stored order, then append any missing ones.
export function normalizeSectionOrder(value: unknown): SectionId[] {
  const order = new Set<SectionId>();
  if (Array.isArray(value))
    for (const id of value)
      if (SECTION_IDS.includes(id as SectionId)) order.add(id as SectionId);
  for (const id of SECTION_IDS) order.add(id);
  return [...order];
}

// Move `id` so it sits at `index` among the other visible sections. Hidden
// sections stay where they are in the full order.
export function moveSection(
  order: readonly SectionId[],
  visible: readonly SectionId[],
  id: SectionId,
  index: number,
): SectionId[] {
  const shown = order.filter((section) => visible.includes(section));
  if (!shown.includes(id)) return [...order];
  const others = shown.filter((section) => section !== id);
  others.splice(Math.max(0, Math.min(index, others.length)), 0, id);
  let next = 0;
  return order.map((section) =>
    visible.includes(section) ? others[next++] : section,
  );
}
