"use client";
import { Reorder, useDragControls, motion } from "motion/react";
import { GripVertical } from "lucide-react";
import { useEffect, useState } from "react";
import { spring } from "@/lib/motion";

/**
 * Drag-to-reorder list. Items glide into place (layout animation); the grabbed item lifts.
 * Keyboard: focus a handle and press ↑/↓ to move.
 */
export function SortableList<T extends { id: string }>({
  items,
  onReorder,
  render,
  className = "",
  axis = "y",
}: {
  items: T[];
  onReorder: (next: T[]) => void;
  render: (item: T, handle: React.ReactNode) => React.ReactNode;
  className?: string;
  axis?: "x" | "y";
}) {
  const [local, setLocal] = useState(items);
  useEffect(() => setLocal(items), [items]);
  const move = (id: string, dir: -1 | 1) => {
    const i = local.findIndex((x) => x.id === id);
    const j = i + dir;
    if (j < 0 || j >= local.length) return;
    const next = [...local];
    [next[i], next[j]] = [next[j], next[i]];
    setLocal(next);
    onReorder(next);
  };
  return (
    <Reorder.Group axis={axis} values={local} onReorder={setLocal} className={className} as="ul">
      {local.map((item) => (
        <Row key={item.id} item={item} onDrop={() => onReorder(local)} onMove={(d) => move(item.id, d)} render={render} />
      ))}
    </Reorder.Group>
  );
}

function Row<T extends { id: string }>({ item, onDrop, onMove, render }: { item: T; onDrop: () => void; onMove: (d: -1 | 1) => void; render: (item: T, handle: React.ReactNode) => React.ReactNode }) {
  const controls = useDragControls();
  const handle = (
    <button
      aria-label="Drag to reorder (or use arrow keys)"
      onPointerDown={(e) => {
        e.preventDefault();
        controls.start(e);
      }}
      onKeyDown={(e) => {
        if (e.key === "ArrowUp" || e.key === "ArrowLeft") (e.preventDefault(), onMove(-1));
        if (e.key === "ArrowDown" || e.key === "ArrowRight") (e.preventDefault(), onMove(1));
      }}
      className="grid size-7 shrink-0 cursor-grab touch-none place-items-center rounded-[7px] text-faint opacity-60 transition-opacity hover:bg-surface-2 hover:opacity-100 focus-visible:opacity-100 active:cursor-grabbing group-hover:opacity-100"
    >
      <GripVertical className="size-4" />
    </button>
  );
  return (
    <Reorder.Item
      value={item}
      dragListener={false}
      dragControls={controls}
      onDragEnd={onDrop}
      transition={spring}
      whileDrag={{ scale: 1.02, boxShadow: "var(--shadow-lg)", zIndex: 5, borderRadius: 14 }}
      className="group relative list-none"
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, scale: 0.96 }}
    >
      {render(item, handle)}
    </Reorder.Item>
  );
}

export const listItemMotion = { initial: { opacity: 0, y: 8 }, animate: { opacity: 1, y: 0 }, exit: { opacity: 0, scale: 0.96 }, transition: spring };
export { motion };
