"use client";

import { useRef } from "react";
import { Canvas, useFrame } from "@react-three/fiber";
import { ContactShadows, Environment, Lightformer, PresentationControls } from "@react-three/drei";
import * as THREE from "three";
import { PhotoCard3D } from "./PhotoCard3D";

/** Spins slowly until the shopper grabs it, then hands control over. */
function Turntable({ front, back, edge, idle }: { front: string; back?: string; edge: string; idle: boolean }) {
  const g = useRef<THREE.Group>(null);
  useFrame((_, delta) => {
    if (g.current && idle) g.current.rotation.y += delta * 0.45;
  });
  return (
    <group ref={g}>
      <PhotoCard3D front={front} back={back} edge={edge} width={2.3} height={2.85} depth={0.09} />
    </group>
  );
}

export default function ShowcaseScene({
  front,
  back,
  edge,
  idle,
  active,
}: {
  front: string;
  back?: string;
  edge: string;
  idle: boolean;
  active: boolean;
}) {
  return (
    <Canvas
      frameloop={active ? "always" : "never"}
      dpr={[1, 1.75]}
      camera={{ position: [0, 0, 5.4], fov: 40 }}
      gl={{ antialias: true, alpha: true }}
    >
      <ambientLight intensity={0.7} />
      <directionalLight position={[2, 3, 4]} intensity={1.3} />
      <PresentationControls
        global
        cursor
        snap={false}
        speed={1.6}
        rotation={[0, 0, 0]}
        polar={[-0.35, 0.35]}
        azimuth={[-Infinity, Infinity]}
      >
        <Turntable front={front} back={back} edge={edge} idle={idle} />
      </PresentationControls>
      <ContactShadows position={[0, -1.75, 0]} opacity={0.55} scale={7} blur={2.6} far={3} color="#000000" />
      <Environment resolution={128}>
        <Lightformer form="rect" intensity={3} position={[0, 3, 4]} scale={[6, 2, 1]} />
        <Lightformer form="rect" intensity={2} position={[-4, 0, 2]} rotation-y={Math.PI / 2} scale={[4, 3, 1]} color="#9C8CFF" />
        <Lightformer form="rect" intensity={2} position={[4, 0, 2]} rotation-y={-Math.PI / 2} scale={[4, 3, 1]} color="#FF8A9E" />
      </Environment>
    </Canvas>
  );
}
