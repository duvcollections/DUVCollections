"use client";

import { useEffect, useState } from "react";
import * as THREE from "three";

/**
 * A product photo URL that WebGL is allowed to read.
 *
 * eBay's image CDN sends no CORS headers, so a texture loaded straight from it
 * taints the canvas and WebGL refuses to upload it. Going through Next's own
 * image optimiser makes the request same-origin, and as a bonus it hands back a
 * 640px WebP instead of the 1600px original. Local `/products/...` files are
 * already same-origin and are used as-is.
 */
export function textureUrl(src: string, width = 640): string {
  if (!src.startsWith("http")) return src;
  return `/_next/image?url=${encodeURIComponent(src)}&w=${width}&q=75`;
}

/**
 * Loads a texture without Suspense.
 *
 * A failed photo must never take the whole scene down with it, so this returns
 * `null` until the image arrives — and keeps returning `null` if it never does.
 * Callers draw a plain card in that case.
 */
export function useImageTexture(src: string | undefined): THREE.Texture | null {
  const [tex, setTex] = useState<THREE.Texture | null>(null);

  useEffect(() => {
    if (!src) return;
    let alive = true;
    let loaded: THREE.Texture | null = null;
    new THREE.TextureLoader().load(
      textureUrl(src),
      (t) => {
        t.colorSpace = THREE.SRGBColorSpace;
        t.anisotropy = 4;
        loaded = t;
        if (alive) setTex(t);
        else t.dispose();
      },
      undefined,
      () => {
        /* stays null: the card renders without a photo */
      },
    );
    return () => {
      alive = false;
      loaded?.dispose();
    };
  }, [src]);

  return tex;
}

/** A flat rounded rectangle, centred, with 0–1 UVs across its bounds. */
export function roundedRect(w: number, h: number, r: number): THREE.ShapeGeometry {
  const x = -w / 2;
  const y = -h / 2;
  const s = new THREE.Shape();
  s.moveTo(x + r, y);
  s.lineTo(x + w - r, y);
  s.quadraticCurveTo(x + w, y, x + w, y + r);
  s.lineTo(x + w, y + h - r);
  s.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  s.lineTo(x + r, y + h);
  s.quadraticCurveTo(x, y + h, x, y + h - r);
  s.lineTo(x, y + r);
  s.quadraticCurveTo(x, y, x + r, y);
  const g = new THREE.ShapeGeometry(s, 12);
  const pos = g.attributes.position;
  const uv = new Float32Array(pos.count * 2);
  for (let i = 0; i < pos.count; i++) {
    uv[i * 2] = (pos.getX(i) - x) / w;
    uv[i * 2 + 1] = (pos.getY(i) - y) / h;
  }
  g.setAttribute("uv", new THREE.BufferAttribute(uv, 2));
  return g;
}

/**
 * Size of a photo fitted inside a box ("contain"), so a product is never
 * cropped or stretched. Product shots are sold on what they show; cutting off
 * the clasp of a chain to fill a frame would misdescribe it.
 */
export function containSize(tex: THREE.Texture | null, boxW: number, boxH: number): [number, number] {
  const img = tex?.image as { width?: number; height?: number } | undefined;
  if (!img?.width || !img?.height) return [boxW, boxH];
  const a = img.width / img.height;
  return a > boxW / boxH ? [boxW, boxW / a] : [boxH * a, boxH];
}

/** True when the visitor has asked their OS to reduce motion. */
export function prefersReducedMotion(): boolean {
  if (typeof window === "undefined") return false;
  try {
    return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  } catch {
    return false;
  }
}

/** True when the browser can create a WebGL context at all. */
export function hasWebGL(): boolean {
  if (typeof document === "undefined") return false;
  try {
    const c = document.createElement("canvas");
    return Boolean(c.getContext("webgl2") || c.getContext("webgl"));
  } catch {
    return false;
  }
}
