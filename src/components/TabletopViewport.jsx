import React, { useEffect, useLayoutEffect, useRef, useState } from "react";

export const clampZoom = (value) =>
  Math.max(50, Math.min(400, Math.round(value)));

export default function TabletopViewport({
  stageRef,
  scene,
  zoom,
  onZoom,
  pan,
  onPan,
  tool,
  preview,
  onBackgroundClick,
  children,
}) {
  const [size, setSize] = useState({ width: 0, height: 0 });
  const [dragging, setDragging] = useState(false);
  const fingers = useRef(new Map());
  const pinch = useRef(null);
  const suppressTap = useRef(false);
  const gesture = useRef(null),
    latest = useRef(null);
  latest.current = { zoom, onZoom, pan, onPan, scene };
  useLayoutEffect(() => {
    const stage = stageRef.current;
    const measure = () => {
      const { width, height } = stage.getBoundingClientRect();
      setSize({ width, height });
    };
    measure();
    const observer =
      typeof ResizeObserver === "undefined"
        ? null
        : new ResizeObserver(measure);
    observer?.observe(stage);
    window.addEventListener("resize", measure);
    return () => {
      observer?.disconnect();
      window.removeEventListener("resize", measure);
    };
  }, [stageRef]);
  useEffect(() => {
    const stage = stageRef.current;
    const wheel = (event) => {
      const current = latest.current;
      if (
        !current.scene ||
        !Number.isFinite(event.deltaY) ||
        event.deltaY === 0
      )
        return;
      event.preventDefault();
      const delta =
        event.deltaY *
        (event.deltaMode === 1
          ? 16
          : event.deltaMode === 2
            ? stage.clientHeight
            : 1);
      const next = clampZoom(current.zoom * Math.exp(-delta * 0.0015));
      const rect = stage.getBoundingClientRect(),
        ratio = next / current.zoom;
      // Preserve the world point under the cursor, including an existing pan.
      const x = event.clientX - rect.left - rect.width / 2;
      const y = event.clientY - rect.top - rect.height / 2;
      const nextPan = {
        x: x - (x - current.pan.x) * ratio,
        y: y - (y - current.pan.y) * ratio,
      };
      latest.current = { ...current, zoom: next, pan: nextPan };
      current.onZoom(next);
      current.onPan(nextPan);
    };
    stage.addEventListener("wheel", wheel, { passive: false });
    return () => stage.removeEventListener("wheel", wheel);
  }, [stageRef]);
  useEffect(() => {
    gesture.current = null;
    fingers.current.clear();
    pinch.current = null;
    setDragging(false);
  }, [scene?.id, tool, preview]);
  function touchPair(stage) {
    const [a,b] = fingers.current.values();
    const bounds = stage.getBoundingClientRect();
    return {
      x: (a.x+b.x-bounds.width)/2-bounds.left,
      y: (a.y+b.y-bounds.height)/2-bounds.top,
      distance: Math.max(1, Math.hypot(a.x-b.x,a.y-b.y)),
    };
  }
  function endTouch(event) {
    if (!fingers.current.delete(event.pointerId) || !pinch.current) return;
    event.stopPropagation();
    if (fingers.current.size < 2) pinch.current = null;
    else pinch.current = { ...touchPair(event.currentTarget), zoom, pan };
  }
  function cancel(event) {
    if (gesture.current?.id !== event.pointerId) return;
    gesture.current = null;
    setDragging(false);
  }
  const fit =
    scene && size.width && size.height
      ? Math.min(size.width, (size.height * scene.columns) / scene.rows)
      : null;
  return (
    <div
      className={`vt-stage ${dragging ? "vt-panning" : ""}`}
      ref={stageRef}
      onClickCapture={event => {
        if (suppressTap.current && event.detail) event.stopPropagation();
      }}
      onPointerUpCapture={endTouch}
      onPointerCancelCapture={endTouch}
      onPointerDownCapture={(event) => {
        if (!fingers.current.size) suppressTap.current = false;
        if (scene && event.pointerType === "touch") {
          fingers.current.set(event.pointerId, { x:event.clientX, y:event.clientY });
          if (fingers.current.size >= 2) {
            event.preventDefault();
            event.stopPropagation();
            suppressTap.current = true;
            gesture.current = null;
            setDragging(false);
            const stage = event.currentTarget;
            // Transfer a possible token drag to the stage before moving either finger.
            for (const id of fingers.current.keys()) stage.setPointerCapture?.(id);
            pinch.current = { ...touchPair(stage), zoom, pan };
            return;
          }
        }
        if (!scene || gesture.current || event.isPrimary === false) return;
        const interactive = event.target.closest?.(".vt-token, .turn-aim");
        if (
          event.button !== 1 &&
          (event.button !== 0 || tool !== "move" || interactive)
        )
          return;
        event.preventDefault();
        event.stopPropagation();
        gesture.current = {
          id: event.pointerId,
          x: event.clientX,
          y: event.clientY,
          pan,
          button: event.button,
        };
        event.currentTarget.setPointerCapture?.(event.pointerId);
        setDragging(true);
      }}
      onPointerMoveCapture={event => {
        if (!fingers.current.has(event.pointerId)) return;
        fingers.current.set(event.pointerId, { x:event.clientX, y:event.clientY });
        const start = pinch.current;
        if (!start) return;
        event.stopPropagation();
        const point = touchPair(event.currentTarget);
        const next = clampZoom(start.zoom * point.distance / start.distance);
        onZoom(next);
        onPan({
          x:point.x - (start.x-start.pan.x)*next/start.zoom,
          y:point.y - (start.y-start.pan.y)*next/start.zoom,
        });
      }}
      onPointerMove={(event) => {
        const g = gesture.current;
        if (!g || g.id !== event.pointerId) return;
        event.preventDefault();
        onPan({
          x: g.pan.x + event.clientX - g.x,
          y: g.pan.y + event.clientY - g.y,
        });
      }}
      onPointerUp={(event) => {
        const g = gesture.current;
        if (!g || g.id !== event.pointerId) return;
        cancel(event);
        event.currentTarget.releasePointerCapture?.(event.pointerId);
        if (
          g.button === 0 &&
          Math.abs(event.clientX - g.x) < 3 &&
          Math.abs(event.clientY - g.y) < 3
        )
          onBackgroundClick?.();
      }}
      onPointerCancel={cancel}
      onLostPointerCapture={cancel}
      onAuxClick={(event) => {
        if (event.button === 1) event.preventDefault();
      }}
      onDragStart={(event) => event.preventDefault()}
    >
      {scene ? (
        <div
          className="vt-map-size"
          style={{
            width: fit ? `${(fit * zoom) / 100}px` : `${zoom}%`,
            transform: `translate(calc(-50% + ${pan.x}px), calc(-50% + ${pan.y}px))`,
          }}
        >
          {children}
        </div>
      ) : (
        children
      )}
    </div>
  );
}
