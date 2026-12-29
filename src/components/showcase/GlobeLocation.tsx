"use client";

import { useEffect, useId, useRef, useState } from "react";
import * as THREE from "three";
import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";
import landUrl from "./geo/land.json?url";
import bordersUrl from "./geo/borders.json?url";
import { createRenderer, releaseRenderer } from "@/components/kit/webgl";
import BlurReveal from "@/components/kit/BlurReveal";

const cn = (...inputs: ClassValue[]) => twMerge(clsx(inputs));

export type GlobeLocationRow = { label: string; value: string };

export type GlobeLocationItem = {
  lat: number;
  lng: number;
  label: string;
  title: string;
  lines?: string[];
  rows?: GlobeLocationRow[];
  href?: string;
};

type GlobeLocationProps = {
  tag?: string;
  title?: string;
  locations: GlobeLocationItem[];
  linkLabel?: string;
  ariaLabel?: string;
  className?: string;
};

type GeoPosition = [number, number];
type GeoPolygonCoords = GeoPosition[][];
type GeoMultiPolygonCoords = GeoPosition[][][];
type GeoLineCoords = GeoPosition[];
type GeoMultiLineCoords = GeoPosition[][];

type GeoGeometry =
  | { type: "Polygon"; coordinates: GeoPolygonCoords }
  | { type: "MultiPolygon"; coordinates: GeoMultiPolygonCoords }
  | { type: "LineString"; coordinates: GeoLineCoords }
  | { type: "MultiLineString"; coordinates: GeoMultiLineCoords };

type GeoCollection = {
  type: "FeatureCollection";
  features: { geometry?: GeoGeometry | null }[];
};

const DEG2RAD = Math.PI / 180;
const GLOBE_RADIUS = 1;
const CAMERA_Z = 3.25;

const EASE = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

const normalizeAngleDelta = (delta: number) => {
  const twoPi = Math.PI * 2;
  return (((delta + Math.PI) % twoPi) + twoPi) % twoPi - Math.PI;
};

const latLngToVec3 = (lat: number, lng: number, radius = GLOBE_RADIUS) => {
  const latRad = lat * DEG2RAD;
  const lngRad = lng * DEG2RAD;
  const cosLat = Math.cos(latRad);
  return new THREE.Vector3(
    radius * cosLat * Math.cos(lngRad),
    radius * Math.sin(latRad),
    -radius * cosLat * Math.sin(lngRad),
  );
};

const targetRotationForLatLng = (lat: number, lng: number) => ({
  x: Math.max(-1.15, Math.min(1.15, lat * DEG2RAD)),
  y: -(lng + 90) * DEG2RAD,
});

const resolveColor = (host: HTMLElement, value: string) => {
  const probe = document.createElement("div");
  probe.style.color = value;
  host.appendChild(probe);
  const css = getComputedStyle(probe).color;
  probe.remove();
  const ctx = document.createElement("canvas").getContext("2d", { willReadFrequently: true });
  if (!ctx) return css;
  ctx.fillStyle = css;
  ctx.fillRect(0, 0, 1, 1);
  const [r, g, b] = ctx.getImageData(0, 0, 1, 1).data;
  return `rgb(${r}, ${g}, ${b})`;
};

const projectX = (lng: number, w: number) => ((lng + 180) / 360) * w;
const projectY = (lat: number, h: number) => ((90 - lat) / 180) * h;

const traceRing = (ctx: CanvasRenderingContext2D, ring: GeoPosition[], w: number, h: number) => {
  if (!ring.length) return;
  ctx.moveTo(projectX(ring[0][0], w), projectY(ring[0][1], h));
  for (let i = 1; i < ring.length; i += 1) {
    const prevLng = ring[i - 1][0];
    const [lng, lat] = ring[i];
    if (Math.abs(lng - prevLng) > 180) {
      ctx.moveTo(projectX(lng, w), projectY(lat, h));
    } else {
      ctx.lineTo(projectX(lng, w), projectY(lat, h));
    }
  }
  ctx.closePath();
};

const traceLine = (ctx: CanvasRenderingContext2D, line: GeoLineCoords, w: number, h: number) => {
  if (!line.length) return;
  ctx.moveTo(projectX(line[0][0], w), projectY(line[0][1], h));
  for (let i = 1; i < line.length; i += 1) {
    const prevLng = line[i - 1][0];
    const [lng, lat] = line[i];
    if (Math.abs(lng - prevLng) > 180) {
      ctx.moveTo(projectX(lng, w), projectY(lat, h));
    } else {
      ctx.lineTo(projectX(lng, w), projectY(lat, h));
    }
  }
};

const buildGlobeCanvasTexture = (
  host: HTMLElement,
  land: GeoCollection,
  borders: GeoCollection,
) => {
  const w = 2048;
  const h = 1024;
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;

  const waterColor = resolveColor(host, "color-mix(in srgb, var(--background) 90%, var(--foreground))");
  const graticuleColor = resolveColor(host, "color-mix(in srgb, var(--background) 84%, var(--foreground))");
  const landColor = resolveColor(host, "color-mix(in srgb, var(--background) 70%, var(--foreground))");
  const borderColor = resolveColor(host, "color-mix(in srgb, var(--background) 52%, var(--foreground))");

  ctx.fillStyle = waterColor;
  ctx.fillRect(0, 0, w, h);

  ctx.strokeStyle = graticuleColor;
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let lng = -150; lng <= 180; lng += 30) {
    const x = projectX(lng, w);
    ctx.moveTo(x, 0);
    ctx.lineTo(x, h);
  }
  for (let lat = -60; lat <= 60; lat += 30) {
    const y = projectY(lat, h);
    ctx.moveTo(0, y);
    ctx.lineTo(w, y);
  }
  ctx.stroke();

  ctx.fillStyle = landColor;
  ctx.beginPath();
  for (const feature of land.features) {
    const geom = feature.geometry;
    if (!geom) continue;
    if (geom.type === "Polygon") {
      for (const ring of geom.coordinates) traceRing(ctx, ring, w, h);
    } else if (geom.type === "MultiPolygon") {
      for (const poly of geom.coordinates) {
        for (const ring of poly) traceRing(ctx, ring, w, h);
      }
    }
  }
  ctx.fill("evenodd");

  ctx.strokeStyle = borderColor;
  ctx.lineWidth = 1.1;
  ctx.beginPath();
  for (const feature of borders.features) {
    const geom = feature.geometry;
    if (!geom) continue;
    if (geom.type === "LineString") {
      traceLine(ctx, geom.coordinates, w, h);
    } else if (geom.type === "MultiLineString") {
      for (const line of geom.coordinates) traceLine(ctx, line, w, h);
    }
  }
  ctx.stroke();

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  return texture;
};

const ATMOSPHERE_VERTEX = `
varying vec3 vNormal;
varying vec3 vViewDir;
void main() {
  vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
  vNormal = normalize(normalMatrix * normal);
  vViewDir = normalize(-mvPos.xyz);
  gl_Position = projectionMatrix * mvPos;
}`;

const ATMOSPHERE_FRAGMENT = `
uniform vec3 uColor;
varying vec3 vNormal;
varying vec3 vViewDir;
void main() {
  float rim = 1.0 - max(0.0, dot(vNormal, vViewDir));
  float glow = pow(rim, 3.4) * 0.6;
  gl_FragColor = vec4(uColor, glow);
}`;

const directionsUrl = (l: GlobeLocationItem) =>
  `https://www.google.com/maps/dir/?api=1&destination=${l.lat},${l.lng}`;

const GlobeLocation = ({
  tag,
  title,
  locations,
  linkLabel = "Get directions",
  ariaLabel = "Our locations",
  className,
}: GlobeLocationProps) => {
  const uid = useId();
  const wrapRef = useRef<HTMLElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const tabsRef = useRef<HTMLDivElement>(null);
  const pinRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const activeRef = useRef(0);
  const flyRef = useRef<((index: number, instant?: boolean) => void) | null>(null);
  const [active, setActive] = useState(0);
  const [shown, setShown] = useState(0);
  const [globeFailed, setGlobeFailed] = useState(false);

  const count = locations.length;
  const key = JSON.stringify(locations.map((l) => [l.lat, l.lng, l.title]));

  useEffect(() => {
    activeRef.current = active;
    flyRef.current?.(active, false);
  }, [active]);

  useEffect(() => {
    const wrap = wrapRef.current;
    const stage = stageRef.current;
    if (!wrap || !stage) return;
    const locs: [number, number, string][] = JSON.parse(key);
    if (!locs.length) return;

    let cancelled = false;
    let teardown: (() => void) | null = null;

    const init = async () => {
      let landData: GeoCollection;
      let bordersData: GeoCollection;
      try {
        const [landRes, bordersRes] = await Promise.all([
          fetch(landUrl),
          fetch(bordersUrl),
        ]);
        if (!landRes.ok || !bordersRes.ok) throw new Error("Failed to load globe data");
        [landData, bordersData] = (await Promise.all([
          landRes.json(),
          bordersRes.json(),
        ])) as [GeoCollection, GeoCollection];
      } catch {
        if (!cancelled) setGlobeFailed(true);
        return;
      }
      if (cancelled) return;

      const renderer = createRenderer({ antialias: true, alpha: true, powerPreference: "high-performance" });
      if (!renderer) {
        setGlobeFailed(true);
        return;
      }

      const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      const canvas = renderer.domElement;
      canvas.style.cssText = "position:absolute;inset:0;width:100%;height:100%;display:block";
      stage.appendChild(canvas);

      const scene = new THREE.Scene();
      const camera = new THREE.PerspectiveCamera(42, 1, 0.1, 20);
      camera.position.set(0, 0, CAMERA_Z);

      const globeGroup = new THREE.Group();
      globeGroup.rotation.order = "XYZ";
      scene.add(globeGroup);

      const texture = buildGlobeCanvasTexture(wrap, landData, bordersData);
      if (texture) {
        texture.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
      }

      const sphereGeo = new THREE.SphereGeometry(GLOBE_RADIUS, 72, 54);
      const sphereMat = new THREE.MeshBasicMaterial({
        map: texture ?? undefined,
        color: texture ? 0xffffff : 0x241d19,
      });
      const sphereMesh = new THREE.Mesh(sphereGeo, sphereMat);
      globeGroup.add(sphereMesh);

      const accentHex = resolveColor(wrap, "var(--accent)");
      const atmosGeo = new THREE.SphereGeometry(GLOBE_RADIUS * 1.03, 56, 42);
      const atmosMat = new THREE.ShaderMaterial({
        vertexShader: ATMOSPHERE_VERTEX,
        fragmentShader: ATMOSPHERE_FRAGMENT,
        uniforms: { uColor: { value: new THREE.Color(accentHex) } },
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      });
      const atmosMesh = new THREE.Mesh(atmosGeo, atmosMat);
      scene.add(atmosMesh);

      const ringGeo = new THREE.RingGeometry(GLOBE_RADIUS * 1.075, GLOBE_RADIUS * 1.078, 96);
      const ringMat = new THREE.MeshBasicMaterial({
        color: resolveColor(wrap, "var(--border)"),
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.7,
      });
      const outerRing = new THREE.Mesh(ringGeo, ringMat);
      outerRing.lookAt(camera.position);
      scene.add(outerRing);

      const pinPoints = locs.map(([lat, lng]) => latLngToVec3(lat, lng, GLOBE_RADIUS * 1.008));

      const initialRot = targetRotationForLatLng(locs[activeRef.current]?.[0] ?? 0, locs[activeRef.current]?.[1] ?? 0);
      const currentRot = { x: initialRot.x, y: initialRot.y + (reducedMotion ? 0 : 0.85) };
      const anim = {
        active: !reducedMotion,
        startTime: performance.now(),
        duration: 1900,
        fromX: currentRot.x,
        fromY: currentRot.y,
        toX: initialRot.x,
        toY: initialRot.y,
      };
      globeGroup.rotation.set(currentRot.x, currentRot.y, 0);

      const flyTo = (index: number, instant = false) => {
        const loc = locs[index];
        if (!loc) return;
        const target = targetRotationForLatLng(loc[0], loc[1]);
        if (instant || reducedMotion) {
          anim.active = false;
          currentRot.x = target.x;
          currentRot.y = target.y;
          globeGroup.rotation.set(currentRot.x, currentRot.y, 0);
          return;
        }
        anim.active = true;
        anim.startTime = performance.now();
        anim.fromX = currentRot.x;
        anim.fromY = currentRot.y;
        anim.toX = target.x;
        anim.toY = currentRot.y + normalizeAngleDelta(target.y - currentRot.y);
      };
      flyRef.current = flyTo;

      let dragging = false;
      let lastX = 0;
      let lastY = 0;
      const onPointerDown = (e: PointerEvent) => {
        if (e.pointerType === "touch") return;
        dragging = true;
        anim.active = false;
        lastX = e.clientX;
        lastY = e.clientY;
        canvas.style.cursor = "grabbing";
      };
      const onPointerMove = (e: PointerEvent) => {
        if (!dragging) return;
        const dx = e.clientX - lastX;
        const dy = e.clientY - lastY;
        lastX = e.clientX;
        lastY = e.clientY;
        currentRot.y += dx * 0.006;
        currentRot.x = Math.max(-1.25, Math.min(1.25, currentRot.x + dy * 0.006));
      };
      const onPointerUp = () => {
        if (!dragging) return;
        dragging = false;
        canvas.style.cursor = "grab";
      };
      canvas.style.cursor = "grab";
      canvas.addEventListener("pointerdown", onPointerDown);
      window.addEventListener("pointermove", onPointerMove, { passive: true });
      window.addEventListener("pointerup", onPointerUp);

      let width = 1;
      let height = 1;
      const resize = () => {
        width = Math.max(1, stage.clientWidth);
        height = Math.max(1, stage.clientHeight);
        renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
        renderer.setSize(width, height, false);
        camera.aspect = width / height;
        camera.position.z = width / height < 0.95 ? CAMERA_Z / (width / height) * 0.95 : CAMERA_Z;
        camera.updateProjectionMatrix();
      };
      resize();
      const ro = new ResizeObserver(resize);
      ro.observe(stage);

      const worldPos = new THREE.Vector3();
      const normalVec = new THREE.Vector3();
      const camDir = new THREE.Vector3();
      const proj = new THREE.Vector3();

      let visible = true;
      let raf = 0;

      const updatePins = () => {
        globeGroup.updateMatrixWorld();
        for (let i = 0; i < pinPoints.length; i += 1) {
          const el = pinRefs.current[i];
          if (!el) continue;
          worldPos.copy(pinPoints[i]).applyMatrix4(globeGroup.matrixWorld);
          normalVec.copy(worldPos).normalize();
          camDir.copy(camera.position).sub(worldPos).normalize();
          const facing = normalVec.dot(camDir);
          proj.copy(worldPos).project(camera);
          const x = (proj.x * 0.5 + 0.5) * width;
          const y = (-proj.y * 0.5 + 0.5) * height;
          const isFront = facing > 0.08;
          el.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0) translate(-50%, -50%)`;
          el.style.opacity = isFront ? String(Math.min(1, (facing - 0.08) * 3.5)) : "0";
          el.style.pointerEvents = isFront ? "auto" : "none";
          el.setAttribute("aria-hidden", isFront ? "false" : "true");
          el.tabIndex = isFront ? 0 : -1;
        }
      };

      const renderLoop = (now: number) => {
        raf = requestAnimationFrame(renderLoop);
        if (!visible || document.hidden) return;
        if (anim.active) {
          const t = Math.min(1, (now - anim.startTime) / anim.duration);
          const e = EASE(t);
          currentRot.x = anim.fromX + (anim.toX - anim.fromX) * e;
          currentRot.y = anim.fromY + (anim.toY - anim.fromY) * e;
          if (t >= 1) anim.active = false;
        }
        globeGroup.rotation.set(currentRot.x, currentRot.y, 0);
        renderer.render(scene, camera);
        updatePins();
      };

      const ioVis = new IntersectionObserver(([entry]) => {
        visible = entry.isIntersecting;
      });
      ioVis.observe(wrap);

      raf = requestAnimationFrame(renderLoop);

      teardown = () => {
        cancelAnimationFrame(raf);
        flyRef.current = null;
        ro.disconnect();
        ioVis.disconnect();
        canvas.removeEventListener("pointerdown", onPointerDown);
        window.removeEventListener("pointermove", onPointerMove);
        window.removeEventListener("pointerup", onPointerUp);
        sphereGeo.dispose();
        sphereMat.dispose();
        atmosGeo.dispose();
        atmosMat.dispose();
        ringGeo.dispose();
        ringMat.dispose();
        texture?.dispose();
        releaseRenderer(renderer);
        canvas.remove();
      };
    };

    const ioInit = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting) return;
        ioInit.disconnect();
        init();
      },
      { rootMargin: "240px" },
    );
    ioInit.observe(wrap);

    return () => {
      cancelled = true;
      ioInit.disconnect();
      teardown?.();
    };
  }, [key]);

  useEffect(() => {
    if (active === shown) return;
    const t = window.setTimeout(() => setShown(active), 180);
    return () => window.clearTimeout(t);
  }, [active, shown]);

  const onTabKey = (e: React.KeyboardEvent) => {
    const step = e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0;
    if (!step) return;
    e.preventDefault();
    const next = (active + step + count) % count;
    setActive(next);
    (tabsRef.current?.children[next] as HTMLElement | undefined)?.focus();
  };

  const current = locations[shown] ?? locations[0];
  if (!current) return null;

  return (
    <section
      ref={wrapRef}
      aria-label={ariaLabel}
      className={cn("relative py-[var(--section-space)] text-foreground", className)}
    >
      <div className="mx-auto flex w-[var(--container)] flex-col gap-[clamp(1.5rem,3vw,3rem)]">
        {(tag || title) && (
          <div className="kit-card flex flex-col gap-4 p-[1.375rem] lg:p-8">
            {tag && (
              <BlurReveal
                as="p"
                className="font-mono text-[length:var(--text-label)] uppercase tracking-[var(--label-tracking)] text-muted-foreground"
              >
                {tag}
              </BlurReveal>
            )}
            {title && (
              <BlurReveal
                as="h2"
                words={title}
                delay={0.05}
                className="max-w-[20ch] text-balance text-[length:var(--text-h2)] font-light"
              />
            )}
          </div>
        )}

        <div className="kit-card flex flex-col overflow-hidden lg:grid lg:min-h-[34rem] lg:grid-cols-[5fr_7fr]">
          <div className="flex flex-col items-start justify-between gap-10 p-[1.375rem] lg:p-8">
            {count > 1 && (
              <div
                ref={tabsRef}
                role="tablist"
                aria-label="Locations"
                onKeyDown={onTabKey}
                className="flex w-fit flex-wrap gap-1 border border-border bg-[color-mix(in_srgb,var(--foreground)_3%,transparent)] p-1"
              >
                {locations.map((l, i) => (
                  <button
                    key={`${l.title}-${i}`}
                    type="button"
                    role="tab"
                    id={`${uid}-tab-${i}`}
                    aria-selected={i === active}
                    aria-controls={`${uid}-panel`}
                    tabIndex={i === active ? 0 : -1}
                    onClick={() => setActive(i)}
                    className="h-9 cursor-pointer whitespace-nowrap px-3.5 font-mono text-[length:var(--text-label)] uppercase tracking-[var(--label-tracking)] text-muted-foreground transition-colors duration-300 hover:text-foreground aria-selected:bg-foreground aria-selected:text-background"
                  >
                    {l.title}
                  </button>
                ))}
              </div>
            )}

            <div
              id={`${uid}-panel`}
              role={count > 1 ? "tabpanel" : undefined}
              aria-labelledby={count > 1 ? `${uid}-tab-${active}` : undefined}
              aria-live="polite"
              className={cn(
                "flex w-full flex-col items-start transition-opacity duration-200",
                active === shown ? "opacity-100" : "opacity-0",
              )}
            >
              <p className="inline-flex w-fit items-center border border-border px-3 py-1 font-mono text-[length:var(--text-label)] uppercase tracking-[var(--label-tracking)] text-muted-foreground">
                {current.label}
              </p>
              <h3 className="mt-4 text-[length:var(--text-h3)] font-light leading-[var(--heading-leading)] tracking-[var(--heading-tracking)] text-foreground">
                {current.title}
              </h3>
              {!!current.lines?.length && (
                <div className="mt-4 flex flex-col gap-0.5">
                  {current.lines.map((line) => (
                    <p key={line} className="text-[length:var(--text-body)] leading-[1.5] text-muted-foreground">
                      {line}
                    </p>
                  ))}
                </div>
              )}
              {!!current.rows?.length && (
                <dl className="mt-8 grid w-full grid-cols-[6.5rem_1fr] gap-x-6 gap-y-3 border-t border-border pt-6 text-[length:var(--text-small)]">
                  {current.rows.map((r) => (
                    <div key={r.label} className="contents">
                      <dt className="font-mono text-[length:var(--text-label)] uppercase tracking-[var(--label-tracking)] text-muted-foreground">
                        {r.label}
                      </dt>
                      <dd className="min-w-0 break-words font-sans text-foreground tabular-nums">
                        {r.value}
                      </dd>
                    </div>
                  ))}
                </dl>
              )}
            </div>

            <a
              href={current.href ?? directionsUrl(current)}
              target="_blank"
              rel="noreferrer"
              className="btn-primary w-full sm:w-auto"
            >
              <span className="btn-label">{linkLabel}</span>
              <svg
                viewBox="0 0 24 24"
                width="14"
                height="14"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.75"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <path d="M7 17 17 7M8 7h9v9" />
              </svg>
            </a>
          </div>

          <div className="relative aspect-square w-full overflow-hidden border-t border-border bg-[radial-gradient(circle_at_50%_50%,color-mix(in_srgb,var(--accent)_12%,transparent)_0%,transparent_64%)] lg:aspect-auto lg:h-full lg:min-h-[34rem] lg:border-l lg:border-t-0">
            <div ref={stageRef} className="absolute inset-0">
              {globeFailed && (
                <div className="flex h-full w-full items-center justify-center p-8 text-center">
                  <div className="flex size-56 flex-col items-center justify-center gap-2 rounded-full border border-border bg-[radial-gradient(circle_at_35%_35%,color-mix(in_srgb,var(--accent)_22%,transparent),var(--background))]">
                    <p className="font-mono text-[length:var(--text-label)] uppercase tracking-[var(--label-tracking)] text-muted-foreground">
                      {current.label}
                    </p>
                    <p className="text-[length:var(--text-h3)] font-light text-foreground">
                      {current.title}
                    </p>
                  </div>
                </div>
              )}
            </div>
            <div className="pointer-events-none absolute inset-0 overflow-hidden">
              {locations.map((loc, i) => {
                const isSelected = i === active;
                return (
                  <button
                    key={`${loc.title}-${loc.lat}-${loc.lng}`}
                    ref={(el) => {
                      pinRefs.current[i] = el;
                    }}
                    type="button"
                    aria-label={loc.title}
                    onClick={() => setActive(i)}
                    className={cn(
                      "absolute left-0 top-0 grid cursor-pointer place-items-center rounded-full border transition-[width,height,background-color,color,border-color,box-shadow] duration-300",
                      isSelected
                        ? "size-10 border-foreground/40 bg-accent text-accent-foreground shadow-[0_0_24px_color-mix(in_srgb,var(--accent)_55%,transparent)]"
                        : "size-5 border-foreground/30 bg-foreground/60 text-transparent hover:bg-foreground",
                    )}
                  >
                    <svg
                      viewBox="0 0 24 24"
                      width="46%"
                      height="46%"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      aria-hidden="true"
                    >
                      <path d="M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0Z" />
                      <circle cx="12" cy="10" r="3" />
                    </svg>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};

export default GlobeLocation;
