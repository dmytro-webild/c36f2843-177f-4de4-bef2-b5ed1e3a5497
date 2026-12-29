"use client";

import { useEffect, useRef } from "react";
import * as THREE from "three";
import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";
import { createRenderer, releaseRenderer } from "@/components/kit/webgl";
import { FilmWaves, waveGlsl } from "@/components/kit/filmWaves";
import { frameBudget } from "@/components/kit/frameBudget";
import GrainTitle from "@/components/kit/GrainTitle";
import SoundRing from "@/components/kit/SoundRing";
import BlurReveal from "@/components/kit/BlurReveal";
import StarButton from "@/components/kit/StarButton";

const cn = (...inputs: ClassValue[]) => twMerge(clsx(inputs));

type Action = { text: string; href: string };

type ScreenWellHeroProps = {
  screens?: string[];
  title?: string;
  description?: string;
  tags?: string[];
  primaryButton?: Action;
  secondaryButton?: Action;
  length?: number;
  introDelay?: number;
  canStart?: () => boolean;
  ariaLabel?: string;
  className?: string;
  titleClassName?: string;
};

const RADIUS = 5;
const FILL = 0.78;
const RING_GAP = 0.42;

const clamp01 = (v: number) => Math.min(1, Math.max(0, v));
const range = (v: number, a: number, b: number) => clamp01((v - a) / (b - a));
const hash = (n: number) => {
  const s = Math.sin(n * 127.1) * 43758.5453;
  return s - Math.floor(s);
};

function makeScreenMask() {
  const w = 640;
  const h = 400;
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d");
  if (ctx) {
    ctx.fillStyle = "#000";
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = "#fff";
    ctx.fillRect(2, 2, w - 4, h - 4);
  }
  return new THREE.CanvasTexture(canvas);
}

function makeFallbackScreenTexture(accentHex: string, bgHex: string, borderHex: string, seedOffset: number) {
  const w = 640;
  const h = 400;
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d");
  if (ctx) {
    const grad = ctx.createLinearGradient(0, 0, w, h);
    grad.addColorStop(0, bgHex);
    grad.addColorStop(1, accentHex);
    ctx.fillStyle = grad;
    ctx.globalAlpha = 0.22;
    ctx.fillRect(0, 0, w, h);
    ctx.globalAlpha = 1;
    ctx.strokeStyle = borderHex;
    ctx.lineWidth = 2;
    ctx.strokeRect(1, 1, w - 2, h - 2);
    ctx.strokeStyle = accentHex;
    ctx.globalAlpha = 0.16;
    for (let y = 40; y < h; y += 40) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(w, y);
      ctx.stroke();
    }
    ctx.globalAlpha = 0.55;
    ctx.fillStyle = accentHex;
    for (let i = 0; i < 16; i++) {
      const barH = 24 + hash(seedOffset + i * 7.3) * 180;
      ctx.fillRect(36 + i * 36, h - 48 - barH, 16, barH);
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeCurvedScreen(width: number, height: number) {
  const geometry = new THREE.PlaneGeometry(width, height, 32, 16);
  const pos = geometry.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const phi = pos.getX(i) / RADIUS;
    pos.setX(i, Math.sin(phi) * RADIUS);
    pos.setZ(i, RADIUS - Math.cos(phi) * RADIUS);
  }
  geometry.computeBoundingSphere();
  return geometry;
}

const ScreenWellHero = ({
  screens = [],
  title = "Autonomous AI Trading Agent",
  description,
  tags = [],
  primaryButton,
  secondaryButton,
  length = 3,
  introDelay = 0,
  canStart,
  ariaLabel,
  className,
  titleClassName,
}: ScreenWellHeroProps) => {
  const sectionRef = useRef<HTMLElement>(null);
  const canvasHostRef = useRef<HTMLDivElement>(null);
  const fadeRef = useRef<HTMLDivElement>(null);
  const copyRef = useRef<HTMLDivElement>(null);
  const bottomBarRef = useRef<HTMLDivElement>(null);
  const titleRef = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    const host = canvasHostRef.current;
    const section = sectionRef.current;
    if (!host || !section) return;

    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const isMobile = window.innerWidth < 768;
    const perRing = isMobile ? 9 : 12;
    const ringCount = isMobile ? 12 : 15;

    const slotAngle = (Math.PI * 2) / perRing;
    const panelW = RADIUS * slotAngle * FILL;
    const panelH = panelW / 1.6;
    const ringStep = panelH * (1 + RING_GAP);
    const topY = 0;
    const floorY = topY - ringCount * ringStep - 0.6;

    const renderer = createRenderer({ antialias: true, powerPreference: "high-performance" });
    if (!renderer) return;

    const cs = getComputedStyle(section);
    const tone = new THREE.Color(0x000000);
    const bg = cs.backgroundColor;
    if (bg.startsWith("rgb")) tone.setStyle(bg);

    const accentRaw = cs.getPropertyValue("--accent").trim() || "#ff8a50";
    const bgRaw = cs.getPropertyValue("--background").trim() || "#060302";
    const borderRaw = cs.getPropertyValue("--border").trim() || "#322823";
    const screenTint = new THREE.Color(0xebe3de).lerp(new THREE.Color(accentRaw), 0.24);

    const budget = frameBudget();
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.setClearColor(tone, 1);
    host.appendChild(renderer.domElement);
    renderer.domElement.style.cssText = "width:100%;height:100%;display:block";

    const scene = new THREE.Scene();
    scene.fog = new THREE.Fog(tone, 3, 26);
    const camera = new THREE.PerspectiveCamera(62, 1, 0.05, 80);

    const shaft = new THREE.Mesh(
      new THREE.CylinderGeometry(RADIUS + 0.05, RADIUS + 0.05, topY - floorY + 4, 48, 1, true),
      new THREE.MeshBasicMaterial({ color: tone, side: THREE.BackSide, depthTest: false }),
    );
    shaft.position.y = (topY + floorY) / 2;
    shaft.renderOrder = 0;
    scene.add(shaft);

    const textureLoader = new THREE.TextureLoader();
    textureLoader.setCrossOrigin("anonymous");
    const videos: HTMLVideoElement[] = [];
    const fallbackTextures: THREE.CanvasTexture[] = [];
    const clonesByBase = new Map<THREE.Texture, THREE.Texture[]>();
    const baseTextures: THREE.Texture[] = screens.map((src, idx) => {
      let t: THREE.Texture;
      if (/\.(mp4|webm|mov)(\?|$)/i.test(src)) {
        const video = document.createElement("video");
        video.src = src;
        video.muted = true;
        video.loop = true;
        video.playsInline = true;
        video.preload = "auto";
        video.crossOrigin = "anonymous";
        video.currentTime = Math.random() * 4;
        videos.push(video);
        t = new THREE.VideoTexture(video);
      } else {
        const fallback = makeFallbackScreenTexture(accentRaw, bgRaw, borderRaw, idx * 19 + 3);
        fallbackTextures.push(fallback);
        t = textureLoader.load(
          src,
          undefined,
          undefined,
          () => {
            t.image = fallback.image;
            t.needsUpdate = true;
            const clones = clonesByBase.get(t);
            if (clones) {
              for (const c of clones) {
                c.image = fallback.image;
                c.needsUpdate = true;
              }
            }
          },
        );
      }
      t.colorSpace = THREE.SRGBColorSpace;
      t.anisotropy = renderer.capabilities.getMaxAnisotropy();
      return t;
    });

    if (baseTextures.length === 0) {
      for (let i = 0; i < 3; i++) {
        const fallback = makeFallbackScreenTexture(accentRaw, bgRaw, borderRaw, i * 29 + 5);
        fallbackTextures.push(fallback);
        baseTextures.push(fallback);
      }
    }

    const sharedMaterials = new Map<THREE.Texture, THREE.MeshBasicMaterial>();

    const filmWaves = new FilmWaves();
    filmWaves.setScale({ speed: 1.5, wavelength: 0.42, height: 0.08, reach: 0.22, drag: 0.009, spacing: 0.05, fullSpeed: 4.5 });
    const press = { uAspect: { value: 1 }, ...filmWaves.uniforms };
    const addWave = (material: THREE.MeshBasicMaterial) => {
      material.onBeforeCompile = (shader) => {
        Object.assign(shader.uniforms, press);
        shader.vertexShader = shader.vertexShader
          .replace("#include <common>", `#include <common>
uniform float uAspect;
${waveGlsl}`)
          .replace(
            "#include <project_vertex>",
            `vec4 mvPosition = modelViewMatrix * vec4(transformed, 1.0);
            vec4 flat_ = projectionMatrix * mvPosition;
            vec2 sp = flat_.xy / flat_.w * vec2(uAspect, 1.0);
            mvPosition.z += waveHeight(sp);
            vec4 clip = projectionMatrix * mvPosition;
            clip.xy += waveDrag(sp) * vec2(1.0 / uAspect, 1.0) * clip.w;
            gl_Position = clip;`,
          );
      };
    };

    const geometry = makeCurvedScreen(panelW, panelH);
    const screenMask = makeScreenMask();
    const materials: THREE.MeshBasicMaterial[] = [];
    const rings: THREE.Group[] = [];

    const siteAt: number[][] = [];
    let seed = 7;
    const rand = () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
    for (let ring = 0; ring < ringCount && baseTextures.length; ring++) {
      const row: number[] = [];
      for (let slot = 0; slot < perRing; slot++) {
        const banned = new Set<number>();
        if (slot > 0) banned.add(row[slot - 1]);
        if (slot === perRing - 1) banned.add(row[0]);
        const above = siteAt[ring - 1];
        if (above) {
          const k = ring % 2 === 1 ? [slot, slot + 1] : [slot - 1, slot];
          k.forEach((j) => banned.add(above[(j + perRing) % perRing]));
        }
        const options = baseTextures.map((_, i) => i).filter((i) => !banned.has(i));
        const pool = options.length ? options : baseTextures.map((_, i) => i);
        row.push(pool[Math.floor(rand() * pool.length)]);
      }
      siteAt.push(row);
    }

    for (let ring = 0; ring < siteAt.length; ring++) {
      const group = new THREE.Group();
      group.position.y = topY - ring * ringStep - panelH / 2;
      for (let slot = 0; slot < perRing; slot++) {
        const base = baseTextures[siteAt[ring][slot]];
        const isVideo = base instanceof THREE.VideoTexture;
        let material = isVideo ? sharedMaterials.get(base) : undefined;
        if (!material) {
          const map = isVideo ? base : base.clone();
          if (!isVideo) {
            map.repeat.set(1, 0.72);
            map.offset.set(0, 0.28 * hash(ring * 31 + slot));
            const list = clonesByBase.get(base);
            if (list) list.push(map);
            else clonesByBase.set(base, [map]);
          }
          material = new THREE.MeshBasicMaterial({
            map,
            alphaMap: screenMask,
            color: screenTint,
            transparent: true,
            depthTest: false,
            depthWrite: false,
          });
          addWave(material);
          materials.push(material);
          if (isVideo) sharedMaterials.set(base, material);
        }
        const mesh = new THREE.Mesh(geometry, material);
        const a = slotAngle * slot + (ring % 2) * (slotAngle / 2);
        mesh.position.set(Math.cos(a) * RADIUS, 0, Math.sin(a) * RADIUS);
        mesh.lookAt(0, 0, 0);
        mesh.renderOrder = 10;
        mesh.userData.phase = ring * 1.7 + a * 3;
        mesh.userData.still = !isVideo;
        group.add(mesh);
      }
      scene.add(group);
      rings.push(group);
    }

    const twist = rings.map((_, i) => (i % 2 === 0 ? 1 : -1) * (0.25 + (i / ringCount) * 0.35));
    let lastCopy = "";
    let lastBottom = "";
    const pointer = { x: 0, y: 0, tx: 0, ty: 0 };
    const hover = new THREE.Vector2(9, 9);
    const canvasEl = renderer.domElement;

    const onPointer = (e: PointerEvent) => {
      if (reducedMotion) return;
      pointer.tx = (e.clientX / window.innerWidth) * 2 - 1;
      pointer.ty = (e.clientY / window.innerHeight) * 2 - 1;
      const rect = canvasEl.getBoundingClientRect();
      hover.set(((e.clientX - rect.left) / rect.width) * 2 - 1, -((e.clientY - rect.top) / rect.height) * 2 + 1);
    };
    window.addEventListener("pointermove", onPointer, { passive: true });

    const resize = () => {
      const w = host.clientWidth;
      const h = host.clientHeight;
      renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5) * budget.scale());
      renderer.setSize(w, h, false);
      camera.aspect = w / h;
      press.uAspect.value = w / h;
      camera.updateProjectionMatrix();
    };
    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(host);

    const progressFromScroll = () => {
      const rect = section.getBoundingClientRect();
      const total = rect.height - window.innerHeight;
      return total > 0 ? clamp01(-rect.top / total) : 0;
    };

    let raf = 0;
    let last = performance.now();
    let visible = true;
    const syncVideos = () => videos.forEach((v) => (visible && !document.hidden ? v.play().catch(() => {}) : v.pause()));
    const io = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      syncVideos();
    });
    io.observe(section);
    document.addEventListener("visibilitychange", syncVideos);

    let lost = false;
    let lastDrawn = -1;
    const onLost = (e: Event) => {
      e.preventDefault();
      lost = true;
    };
    const onRestored = () => {
      lost = false;
      lastDrawn = -1;
    };
    canvasEl.addEventListener("webglcontextlost", onLost);
    canvasEl.addEventListener("webglcontextrestored", onRestored);

    const tick = (now: number) => {
      raf = requestAnimationFrame(tick);
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      if (!visible || document.hidden) {
        lastDrawn = -1;
        return;
      }
      if (lastDrawn > 0 && budget.measure(now - lastDrawn)) resize();
      lastDrawn = now;

      const p = progressFromScroll();

      const scale = (1 - 0.22 * range(p, 0, 0.8)).toFixed(3);
      const alpha = (1 - range(p, 0.55, 0.8)).toFixed(3);
      if (copyRef.current && scale + alpha !== lastCopy) {
        lastCopy = scale + alpha;
        copyRef.current.style.transform = `scale(${scale})`;
        copyRef.current.style.opacity = alpha;
      }

      const bottomAlpha = (1 - range(p, 0.08, 0.35)).toFixed(3);
      if (bottomBarRef.current && bottomAlpha !== lastBottom) {
        lastBottom = bottomAlpha;
        bottomBarRef.current.style.opacity = bottomAlpha;
      }

      for (let i = 0; i < rings.length; i++) rings[i].rotation.y = p * twist[i];

      pointer.x += (pointer.tx - pointer.x) * (1 - Math.exp(-dt * 3));
      pointer.y += (pointer.ty - pointer.y) * (1 - Math.exp(-dt * 3));

      const camY = THREE.MathUtils.lerp(topY + 3.2, floorY + 2.9, p);
      camera.position.set(pointer.x * 0.35, camY, pointer.y * 0.35);
      const roll = reducedMotion ? 0 : p * 1.5;
      camera.up.set(Math.sin(roll), 0, -Math.cos(roll));
      camera.lookAt(pointer.x * 0.9, camY - 10, pointer.y * 0.9);

      for (const ring of rings) {
        for (const child of ring.children) {
          const mesh = child as THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>;
          if (!mesh.userData.still || !mesh.material.map) continue;
          mesh.material.map.offset.y = 0.28 * (0.5 + 0.5 * Math.sin(mesh.userData.phase + p * 14));
        }
      }

      const onCanvas = !reducedMotion && Math.abs(hover.x) <= 1 && Math.abs(hover.y) <= 1;
      filmWaves.update(now, hover.x * press.uAspect.value, hover.y, onCanvas);

      if (!lost) renderer.render(scene, camera);

      const fadeValue = (0.5 * range(p, 0.7, 1)).toFixed(3);
      if (fadeRef.current && fadeRef.current.style.opacity !== fadeValue) fadeRef.current.style.opacity = fadeValue;
    };
    raf = requestAnimationFrame(tick);

    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("pointermove", onPointer);
      canvasEl.removeEventListener("webglcontextlost", onLost);
      canvasEl.removeEventListener("webglcontextrestored", onRestored);
      ro.disconnect();
      io.disconnect();
      document.removeEventListener("visibilitychange", syncVideos);
      materials.forEach((m) => {
        m.map?.dispose();
        m.dispose();
      });
      baseTextures.forEach((t) => t.dispose());
      fallbackTextures.forEach((t) => t.dispose());
      videos.forEach((v) => {
        v.pause();
        v.removeAttribute("src");
        v.load();
      });
      geometry.dispose();
      screenMask.dispose();
      shaft.geometry.dispose();
      (shaft.material as THREE.Material).dispose();
      releaseRenderer(renderer);
      renderer.domElement.remove();
    };
  }, [screens]);

  return (
    <section
      ref={sectionRef}
      data-drift="none"
      className={cn("relative bg-background text-foreground", className)}
      style={{ height: `${Math.max(1.5, length) * 100}svh` }}
      aria-label={ariaLabel || title}
    >
      <div className="sticky top-0 h-svh w-full overflow-hidden">
        <div ref={canvasHostRef} className="absolute inset-0" />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_center,color-mix(in_srgb,var(--background)_65%,transparent)_0%,color-mix(in_srgb,var(--background)_26%,transparent)_46%,color-mix(in_srgb,var(--background)_84%,transparent)_100%)]"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_50%_50%,color-mix(in_srgb,var(--aurora-1)_34%,transparent)_0%,transparent_58%)]"
        />
        <div ref={fadeRef} className="pointer-events-none absolute inset-0 bg-background opacity-0" />

        <div
          ref={copyRef}
          className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center px-5 pb-24 pt-24 text-center will-change-transform"
        >
          <div className="pointer-events-none absolute inset-0 z-20">
            <GrainTitle titleRef={titleRef} text={title} canStart={canStart} />
          </div>
          <div className="relative mx-auto flex w-[var(--container)] flex-col items-center gap-6">
            <div className="relative flex items-center justify-center">
              <div
                aria-hidden="true"
                className="pointer-events-none absolute left-1/2 top-1/2 z-0 aspect-square w-[min(126vw,96svh,60rem)] -translate-x-1/2 -translate-y-1/2"
              >
                <div className="absolute inset-0 rounded-full bg-[radial-gradient(circle_at_50%_50%,var(--background)_0%,var(--background)_48%,color-mix(in_srgb,var(--background)_84%,transparent)_62%,transparent_80%)]" />
                <SoundRing className="pointer-events-none absolute inset-0 mix-blend-screen" />
              </div>
              <h1
                ref={titleRef}
                className={cn(
                  "relative z-10 max-w-[12ch] text-balance font-[family-name:var(--font-heading)] text-[length:var(--text-display)] leading-[var(--heading-leading)] tracking-[var(--heading-tracking)] text-foreground [filter:drop-shadow(0_10px_40px_color-mix(in_srgb,var(--background)_80%,transparent))]",
                  titleClassName,
                )}
              >
                {title}
              </h1>
            </div>
            {description && (
              <BlurReveal
                as="p"
                delay={introDelay + 0.15}
                className="relative z-10 max-w-[26rem] text-balance text-[length:var(--text-label)] uppercase leading-[1.35] tracking-[0.02em] text-muted-foreground"
              >
                {description}
              </BlurReveal>
            )}
            {(primaryButton || secondaryButton) && (
              <BlurReveal
                delay={introDelay + 0.35}
                className="pointer-events-auto relative z-10 flex w-full flex-col items-center justify-center gap-1.5 sm:w-auto sm:flex-row"
              >
                {secondaryButton && (
                  <a href={secondaryButton.href} className="btn-secondary">
                    <p className="btn-label">{secondaryButton.text}</p>
                  </a>
                )}
                {primaryButton && (
                  <StarButton text={primaryButton.text} href={primaryButton.href} className="w-full sm:w-auto" />
                )}
              </BlurReveal>
            )}
          </div>
        </div>

        {tags.length > 0 && (
          <div
            ref={bottomBarRef}
            className="pointer-events-none absolute inset-x-0 bottom-0 z-10 pb-7 lg:pb-[1.625rem]"
          >
            <div className="relative mx-auto w-[var(--container)]">
              <div
                aria-hidden="true"
                className="absolute -left-[50vw] -right-[50vw] top-0 h-px bg-border lg:bg-[linear-gradient(90deg,var(--border)_0_33%,transparent_33%_67%,var(--border)_67%)]"
              />
              <BlurReveal
                delay={introDelay + 0.4}
                className="flex flex-wrap items-center justify-center gap-x-4 gap-y-1 pt-5 font-mono text-[length:var(--text-label)] text-muted-foreground lg:text-[length:var(--text-small)]"
              >
                {tags.map((tag, i) => (
                  <div key={`${tag}-${i}`} className="flex items-center gap-4">
                    {i > 0 && <div aria-hidden="true" className="hidden size-1 rounded-full bg-current lg:block" />}
                    <p className="whitespace-nowrap uppercase">{tag}</p>
                  </div>
                ))}
              </BlurReveal>
            </div>
          </div>
        )}
      </div>
    </section>
  );
};

export default ScreenWellHero;
