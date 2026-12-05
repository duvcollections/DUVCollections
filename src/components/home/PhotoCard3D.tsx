"use client";

import { useMemo } from "react";
import { RoundedBox } from "@react-three/drei";
import * as THREE from "three";
import { containSize, roundedRect, useImageTexture } from "./three-utils";

/**
 * A product photograph mounted on a thick, rounded white card.
 *
 * This is the honest way to put a product "in 3D" without a 3D model of it:
 * the shopper sees the real photograph of the real item, on an object they can
 * turn over. The back carries the product's second photo when there is one.
 */
export function PhotoCard3D({
  front,
  back,
  width = 1.5,
  height = 1.9,
  depth = 0.06,
  edge = "#6246FF",
}: {
  front?: string;
  back?: string;
  width?: number;
  height?: number;
  depth?: number;
  /** Colour of the card's rim, seen as it turns. */
  edge?: string;
}) {
  const frontTex = useImageTexture(front);
  const backTex = useImageTexture(back);
  const pad = 0.1;

  const [fw, fh] = containSize(frontTex, width - pad * 2, height - pad * 2);
  const [bw, bh] = containSize(backTex, width - pad * 2, height - pad * 2);

  const frontGeo = useMemo(() => roundedRect(fw, fh, 0.06), [fw, fh]);
  const backGeo = useMemo(() => roundedRect(bw, bh, 0.06), [bw, bh]);
  const mountGeo = useMemo(() => roundedRect(width - 0.03, height - 0.03, 0.08), [width, height]);

  return (
    <group>
      <RoundedBox args={[width, height, depth]} radius={0.09} smoothness={4}>
        {/* Materials 0–5 are the box faces: +x, -x, +y, -y, +z (front), -z (back). */}
        <meshPhysicalMaterial attach="material" color={edge} roughness={0.3} clearcoat={1} />
      </RoundedBox>
      {/* White mounting faces, slightly inset so the coloured rim shows. */}
      <mesh position={[0, 0, depth / 2 + 0.001]} geometry={mountGeo}>
        <meshBasicMaterial color="#ffffff" toneMapped={false} />
      </mesh>
      <mesh position={[0, 0, -depth / 2 - 0.001]} rotation={[0, Math.PI, 0]} geometry={mountGeo}>
        <meshBasicMaterial color="#ffffff" toneMapped={false} />
      </mesh>

      {frontTex && (
        <mesh position={[0, 0, depth / 2 + 0.003]} geometry={frontGeo}>
          <meshBasicMaterial map={frontTex} toneMapped={false} />
        </mesh>
      )}
      {(backTex ?? frontTex) && (
        <mesh position={[0, 0, -depth / 2 - 0.003]} rotation={[0, Math.PI, 0]} geometry={backTex ? backGeo : frontGeo}>
          <meshBasicMaterial map={(backTex ?? frontTex) as THREE.Texture} toneMapped={false} />
        </mesh>
      )}
    </group>
  );
}
