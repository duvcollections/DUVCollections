"use client";

import { useRef } from "react";
import { Canvas, useFrame } from "@react-three/fiber";
import {
  Environment,
  Float,
  Lightformer,
  MeshDistortMaterial,
  Sparkles,
} from "@react-three/drei";
import * as THREE from "three";
import { PhotoCard3D } from "./PhotoCard3D";

export type HeroPhoto = { front: string; back?: string };

/**
 * The homepage hero scene.
 *
 * Three real product photographs on floating cards, surrounded by objects that
 * stand for what the store sells: a gold ring (jewelry), a drop of flame ink
 * (printing), a glossy iris bead and a lime crystal. The whole cluster leans
 * toward the pointer and drifts upward as the page scrolls.
 *
 * Lighting is built from Lightformers rather than an HDR file: no extra
 * download, and the reflections stay on-brand instead of showing someone
 * else's photographed sky in the gold.
 */
function Cluster({ photos }: { photos: HeroPhoto[] }) {
  const group = useRef<THREE.Group>(null);

  useFrame((state, delta) => {
    const g = group.current;
    if (!g) return;
    const scroll = typeof window === "undefined" ? 0 : Math.min(window.scrollY / 900, 1.2);
    const tx = state.pointer.y * -0.18 + scroll * 0.35;
    const ty = state.pointer.x * 0.3 + scroll * 0.6;
    const k = 1 - Math.exp(-delta * 3);
    g.rotation.x += (tx - g.rotation.x) * k;
    g.rotation.y += (ty - g.rotation.y) * k;
    g.position.y += (scroll * 1.4 - g.position.y) * k;
  });

  const [a, b, c] = photos;
  const edges = ["#6246FF", "#FF4F6E", "#38D2FF"];

  return (
    <group ref={group} scale={0.84}>
      {a && (
        <Float speed={1.4} rotationIntensity={0.35} floatIntensity={0.7}>
          <group position={[-1.55, 0.35, -0.3]} rotation={[0.05, 0.42, -0.08]}>
            <PhotoCard3D front={a.front} back={a.back} edge={edges[0]} />
          </group>
        </Float>
      )}
      {b && (
        <Float speed={1.1} rotationIntensity={0.3} floatIntensity={0.6}>
          <group position={[0.15, -0.15, 0.55]} rotation={[-0.04, -0.06, 0.04]}>
            <PhotoCard3D front={b.front} back={b.back} edge={edges[1]} width={1.7} height={2.1} />
          </group>
        </Float>
      )}
      {c && (
        <Float speed={1.6} rotationIntensity={0.4} floatIntensity={0.8}>
          <group position={[1.75, 0.55, -0.5]} rotation={[0.06, -0.45, 0.07]}>
            <PhotoCard3D front={c.front} back={c.back} edge={edges[2]} />
          </group>
        </Float>
      )}

      {/* gold ring */}
      <Float speed={2} rotationIntensity={1.4} floatIntensity={1.1}>
        <mesh position={[-1.75, -1.35, 0.9]} rotation={[1.1, 0.3, 0]}>
          <torusGeometry args={[0.42, 0.12, 48, 120]} />
          <meshPhysicalMaterial color="#FFC34D" metalness={0.72} roughness={0.2} clearcoat={1} envMapIntensity={1.6} emissive="#5a3a00" emissiveIntensity={0.25} />
        </mesh>
      </Float>

      {/* flame ink drop */}
      <Float speed={1.8} rotationIntensity={0.6} floatIntensity={1.4}>
        <mesh position={[1.05, 1.85, 0.3]}>
          <sphereGeometry args={[0.34, 64, 64]} />
          <MeshDistortMaterial color="#FF4F6E" roughness={0.12} metalness={0.1} distort={0.38} speed={2.2} />
        </mesh>
      </Float>

      {/* iris bead */}
      <Float speed={1.5} rotationIntensity={0.5} floatIntensity={1}>
        <mesh position={[1.85, -1.3, 0.75]}>
          <sphereGeometry args={[0.4, 64, 64]} />
          <meshPhysicalMaterial color="#6246FF" roughness={0.08} metalness={0.2} clearcoat={1} clearcoatRoughness={0.05} />
        </mesh>
      </Float>

      {/* lime crystal */}
      <Float speed={2.4} rotationIntensity={2} floatIntensity={1.2}>
        <mesh position={[-0.55, 1.75, 0.6]}>
          <octahedronGeometry args={[0.26, 0]} />
          <meshStandardMaterial color="#D4FF4A" roughness={0.25} emissive="#7a9a10" emissiveIntensity={0.35} flatShading />
        </mesh>
      </Float>

      <Sparkles count={46} scale={[7, 5, 3]} size={2.2} speed={0.35} color="#D4FF4A" opacity={0.7} />
    </group>
  );
}

export default function HeroScene({
  photos,
  active = true,
}: {
  photos: HeroPhoto[];
  /** False while the hero is off screen: the render loop stops entirely. */
  active?: boolean;
}) {
  return (
    <Canvas
      frameloop={active ? "always" : "never"}
      dpr={[1, 1.75]}
      camera={{ position: [0, 0, 6.2], fov: 42 }}
      gl={{ antialias: true, alpha: true, powerPreference: "high-performance" }}
      aria-hidden="true"
    >
      <ambientLight intensity={0.55} />
      <directionalLight position={[3, 4, 5]} intensity={1.4} />
      <pointLight position={[-4, -2, 2]} intensity={18} color="#6246FF" />
      <pointLight position={[4, 2, 1]} intensity={14} color="#FF4F6E" />
      <Cluster photos={photos} />
      <Environment resolution={256}>
        <Lightformer form="rect" intensity={3} position={[0, 4, 3]} scale={[8, 2, 1]} color="#ffffff" />
        <Lightformer form="rect" intensity={2.2} position={[-5, 0, 1]} rotation-y={Math.PI / 2} scale={[6, 3, 1]} color="#9C8CFF" />
        <Lightformer form="rect" intensity={2.2} position={[5, -1, 1]} rotation-y={-Math.PI / 2} scale={[6, 3, 1]} color="#FF8A9E" />
        <Lightformer form="ring" intensity={1.5} position={[0, -3, 4]} scale={2.5} color="#D4FF4A" />
      </Environment>
    </Canvas>
  );
}
