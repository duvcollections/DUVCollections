"use client";

import { useMemo } from "react";
import { RoundedBox } from "@react-three/drei";
import * as THREE from "three";

/**
 * Shop-window props for the hero scene: a shopping bag, a gift box, a price
 * tag, a sale sticker and a display podium. All built from primitives and
 * extruded shapes — no model files to download, and every colour is a brand
 * colour.
 */

const glossy = { roughness: 0.25, clearcoat: 1, clearcoatRoughness: 0.15 } as const;

export function ShoppingBag({ color = "#FF4F6E" }: { color?: string }) {
  return (
    <group>
      <RoundedBox args={[0.9, 1, 0.38]} radius={0.05} smoothness={4}>
        <meshPhysicalMaterial color={color} {...glossy} />
      </RoundedBox>
      {/* handle: half a torus standing on the top edge */}
      <mesh position={[0, 0.5, 0]}>
        <torusGeometry args={[0.22, 0.035, 16, 48, Math.PI]} />
        <meshPhysicalMaterial color="#0F0D1F" roughness={0.4} />
      </mesh>
      {/* folded top band */}
      <mesh position={[0, 0.44, 0.192]}>
        <boxGeometry args={[0.9, 0.12, 0.005]} />
        <meshStandardMaterial color="#ffffff" transparent opacity={0.25} />
      </mesh>
      {/* label */}
      <RoundedBox args={[0.42, 0.24, 0.02]} radius={0.03} position={[0, -0.08, 0.2]}>
        <meshStandardMaterial color="#D4FF4A" roughness={0.5} />
      </RoundedBox>
    </group>
  );
}

export function GiftBox({ color = "#6246FF", ribbon = "#FFC34D" }: { color?: string; ribbon?: string }) {
  const s = 0.7;
  return (
    <group>
      <RoundedBox args={[s, s * 0.8, s]} radius={0.04} smoothness={3}>
        <meshPhysicalMaterial color={color} {...glossy} />
      </RoundedBox>
      {/* lid */}
      <RoundedBox args={[s * 1.06, s * 0.16, s * 1.06]} radius={0.03} position={[0, s * 0.44, 0]}>
        <meshPhysicalMaterial color={color} {...glossy} />
      </RoundedBox>
      {/* ribbons */}
      <mesh>
        <boxGeometry args={[s * 0.16, s * 1.02, s * 1.08]} />
        <meshPhysicalMaterial color={ribbon} metalness={0.6} roughness={0.25} />
      </mesh>
      <mesh>
        <boxGeometry args={[s * 1.08, s * 1.02, s * 0.16]} />
        <meshPhysicalMaterial color={ribbon} metalness={0.6} roughness={0.25} />
      </mesh>
      {/* bow */}
      {[-1, 1].map((d) => (
        <mesh key={d} position={[d * 0.12, s * 0.6, 0]} rotation={[Math.PI / 2, 0, d * 0.5]}>
          <torusGeometry args={[0.11, 0.035, 12, 32]} />
          <meshPhysicalMaterial color={ribbon} metalness={0.6} roughness={0.25} />
        </mesh>
      ))}
    </group>
  );
}

export function PriceTag({ color = "#D4FF4A" }: { color?: string }) {
  const geo = useMemo(() => {
    const w = 0.95;
    const h = 0.5;
    const p = 0.22; // length of the pointed end
    const s = new THREE.Shape();
    s.moveTo(-w / 2 + p, h / 2);
    s.lineTo(w / 2 - 0.06, h / 2);
    s.quadraticCurveTo(w / 2, h / 2, w / 2, h / 2 - 0.06);
    s.lineTo(w / 2, -h / 2 + 0.06);
    s.quadraticCurveTo(w / 2, -h / 2, w / 2 - 0.06, -h / 2);
    s.lineTo(-w / 2 + p, -h / 2);
    s.lineTo(-w / 2, 0);
    s.closePath();
    const hole = new THREE.Path();
    hole.absarc(-w / 2 + p - 0.02, 0, 0.055, 0, Math.PI * 2, true);
    s.holes.push(hole);
    const g = new THREE.ExtrudeGeometry(s, {
      depth: 0.05,
      bevelEnabled: true,
      bevelThickness: 0.015,
      bevelSize: 0.015,
      bevelSegments: 3,
    });
    g.center();
    return g;
  }, []);

  return (
    <group>
      <mesh geometry={geo}>
        <meshPhysicalMaterial color={color} roughness={0.35} clearcoat={0.6} />
      </mesh>
      {/* "price" bars printed on the tag */}
      <mesh position={[0.12, 0.07, 0.05]}>
        <boxGeometry args={[0.42, 0.07, 0.01]} />
        <meshStandardMaterial color="#0F0D1F" />
      </mesh>
      <mesh position={[0.04, -0.07, 0.05]}>
        <boxGeometry args={[0.26, 0.05, 0.01]} />
        <meshStandardMaterial color="#0F0D1F" />
      </mesh>
      {/* string loop */}
      <mesh position={[-0.33, 0, 0]} rotation={[0, Math.PI / 2, 0]}>
        <torusGeometry args={[0.09, 0.01, 8, 32]} />
        <meshStandardMaterial color="#FFC34D" metalness={0.7} roughness={0.3} />
      </mesh>
    </group>
  );
}

export function SaleSticker({ color = "#FF4F6E" }: { color?: string }) {
  const geo = useMemo(() => {
    const s = new THREE.Shape();
    const points = 14;
    for (let i = 0; i <= points * 2; i++) {
      const r = i % 2 === 0 ? 0.42 : 0.35;
      const a = (i / (points * 2)) * Math.PI * 2;
      const x = Math.cos(a) * r;
      const y = Math.sin(a) * r;
      if (i === 0) s.moveTo(x, y);
      else s.lineTo(x, y);
    }
    const g = new THREE.ExtrudeGeometry(s, { depth: 0.04, bevelEnabled: true, bevelThickness: 0.01, bevelSize: 0.01, bevelSegments: 2 });
    g.center();
    return g;
  }, []);

  return (
    <group>
      <mesh geometry={geo}>
        <meshPhysicalMaterial color={color} roughness={0.3} clearcoat={1} />
      </mesh>
      {/* "%" drawn with two dots and a slash */}
      <mesh position={[-0.1, 0.1, 0.04]} rotation={[Math.PI / 2, 0, 0]}>
        <cylinderGeometry args={[0.055, 0.055, 0.01, 24]} />
        <meshBasicMaterial color="#ffffff" />
      </mesh>
      <mesh position={[0.1, -0.1, 0.04]} rotation={[Math.PI / 2, 0, 0]}>
        <cylinderGeometry args={[0.055, 0.055, 0.01, 24]} />
        <meshBasicMaterial color="#ffffff" />
      </mesh>
      <mesh position={[0, 0, 0.04]} rotation={[0, 0, -Math.PI / 4]}>
        <boxGeometry args={[0.05, 0.38, 0.01]} />
        <meshBasicMaterial color="#ffffff" />
      </mesh>
    </group>
  );
}

/** A round display podium with a glowing rim, like a product stand in a shop window. */
export function Podium() {
  return (
    <group>
      <mesh>
        <cylinderGeometry args={[2.6, 2.75, 0.32, 96]} />
        <meshPhysicalMaterial color="#1A1733" roughness={0.35} clearcoat={0.8} />
      </mesh>
      <mesh position={[0, 0.17, 0]}>
        <cylinderGeometry args={[2.6, 2.6, 0.02, 96]} />
        <meshPhysicalMaterial color="#29244A" roughness={0.15} clearcoat={1} />
      </mesh>
      <mesh position={[0, 0.17, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[2.6, 0.018, 12, 160]} />
        <meshBasicMaterial color="#D4FF4A" toneMapped={false} />
      </mesh>
    </group>
  );
}
