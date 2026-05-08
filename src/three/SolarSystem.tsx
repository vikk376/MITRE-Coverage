import { useRef, useMemo, useState } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { OrbitControls, Stars, Sparkles, Html, Trail } from '@react-three/drei';
import * as THREE from 'three';
import type { Tactic, Technique } from '../data/mitre';
import {
  useStore,
  selectTactics,
  getTechniquesByTacticShortId,
} from '../store/useStore';

// ============ CENTER SUN (MITRE ATT&CK CORE) ============
function CoreSun() {
  const meshRef = useRef<THREE.Mesh>(null);
  const glowRef = useRef<THREE.Mesh>(null);
  const ringRef = useRef<THREE.Mesh>(null);

  useFrame((state) => {
    const t = state.clock.elapsedTime;
    if (meshRef.current) {
      meshRef.current.rotation.y = t * 0.15;
      meshRef.current.rotation.x = t * 0.08;
      const pulse = 1 + Math.sin(t * 1.5) * 0.04;
      meshRef.current.scale.setScalar(pulse);
    }
    if (glowRef.current) {
      glowRef.current.rotation.y = -t * 0.1;
      glowRef.current.rotation.z = t * 0.05;
    }
    if (ringRef.current) {
      ringRef.current.rotation.z = t * 0.3;
    }
  });

  return (
    <group>
      <mesh ref={glowRef}>
        <sphereGeometry args={[3.5, 32, 32]} />
        <meshBasicMaterial color="#a855f7" transparent opacity={0.06} side={THREE.BackSide} />
      </mesh>

      <mesh>
        <sphereGeometry args={[2.6, 32, 32]} />
        <meshBasicMaterial color="#00f0ff" transparent opacity={0.1} side={THREE.BackSide} />
      </mesh>

      <mesh ref={meshRef}>
        <icosahedronGeometry args={[2, 4]} />
        <meshStandardMaterial
          color="#00f0ff"
          emissive="#00f0ff"
          emissiveIntensity={1.4}
          metalness={0.4}
          roughness={0.2}
        />
      </mesh>

      <mesh>
        <icosahedronGeometry args={[2.05, 2]} />
        <meshBasicMaterial color="#a855f7" wireframe transparent opacity={0.3} />
      </mesh>

      <mesh ref={ringRef} rotation={[Math.PI / 2.5, 0, 0]}>
        <torusGeometry args={[3.2, 0.04, 16, 100]} />
        <meshBasicMaterial color="#00f0ff" transparent opacity={0.6} />
      </mesh>
      <mesh rotation={[Math.PI / 3, Math.PI / 4, 0]}>
        <torusGeometry args={[3.6, 0.025, 16, 100]} />
        <meshBasicMaterial color="#a855f7" transparent opacity={0.5} />
      </mesh>

      <pointLight color="#00f0ff" intensity={3} distance={50} />
      <Sparkles count={60} scale={5} size={2.5} speed={0.4} color="#00f0ff" />

      <Html position={[0, -4.2, 0]} center distanceFactor={10}>
        <div className="pointer-events-none select-none text-center">
          <div
            className="font-orbitron text-sm font-bold tracking-[0.3em] text-cyan-400"
            style={{ textShadow: '0 0 10px #00f0ff' }}
          >
            MITRE ATT&amp;CK
          </div>
          <div
            className="font-orbitron text-xs tracking-[0.4em] text-purple-400 mt-1"
            style={{ textShadow: '0 0 8px #a855f7' }}
          >
            CORE
          </div>
        </div>
      </Html>
    </group>
  );
}

// ============ ORBIT PATH ============
function OrbitPath({ radius, color }: { radius: number; color: string }) {
  const points = useMemo(() => {
    const pts: THREE.Vector3[] = [];
    const segments = 128;
    for (let i = 0; i <= segments; i++) {
      const a = (i / segments) * Math.PI * 2;
      pts.push(new THREE.Vector3(Math.cos(a) * radius, 0, Math.sin(a) * radius));
    }
    return pts;
  }, [radius]);

  const geometry = useMemo(() => new THREE.BufferGeometry().setFromPoints(points), [points]);

  return (
    <line>
      <primitive object={geometry} attach="geometry" />
      <lineBasicMaterial color={color} transparent opacity={0.18} />
    </line>
  );
}

// ============ TACTIC PLANET ============
function TacticPlanet({
  tactic,
  index,
  total,
  hovered,
  selected,
  techniqueCount,
  onHover,
  onClick,
}: {
  tactic: Tactic;
  index: number;
  total: number;
  hovered: boolean;
  selected: boolean;
  techniqueCount: number;
  onHover: (id: string | null) => void;
  onClick: () => void;
}) {
  const groupRef = useRef<THREE.Group>(null);
  const meshRef = useRef<THREE.Mesh>(null);
  const ringRef = useRef<THREE.Mesh>(null);

  const radius = 6 + index * 1.4;
  const speed = 0.25 / Math.sqrt(radius * 0.5);
  const initialAngle = (index / total) * Math.PI * 2;

  useFrame((state) => {
    const t = state.clock.elapsedTime;
    if (groupRef.current) {
      const angle = initialAngle + t * speed;
      groupRef.current.position.x = Math.cos(angle) * radius;
      groupRef.current.position.z = Math.sin(angle) * radius;
      groupRef.current.position.y = Math.sin(angle * 0.5) * 0.2;
    }
    if (meshRef.current) {
      meshRef.current.rotation.y = t * 0.5;
      const scale = hovered || selected ? 1.4 : 1;
      meshRef.current.scale.lerp(new THREE.Vector3(scale, scale, scale), 0.1);
    }
    if (ringRef.current) {
      ringRef.current.rotation.z = t * 0.4;
    }
  });

  const planetSize = 0.4 + Math.min(techniqueCount / 30, 0.6);

  return (
    <group ref={groupRef}>
      <mesh
        ref={meshRef}
        onClick={(e) => {
          e.stopPropagation();
          onClick();
        }}
        onPointerOver={(e) => {
          e.stopPropagation();
          onHover(tactic.shortId);
          document.body.style.cursor = 'pointer';
        }}
        onPointerOut={() => {
          onHover(null);
          document.body.style.cursor = 'auto';
        }}
      >
        <icosahedronGeometry args={[planetSize, 2]} />
        <meshStandardMaterial
          color={tactic.color}
          emissive={tactic.glow}
          emissiveIntensity={hovered || selected ? 1.5 : 0.7}
          metalness={0.6}
          roughness={0.3}
        />
      </mesh>

      <mesh>
        <icosahedronGeometry args={[planetSize * 1.05, 1]} />
        <meshBasicMaterial color={tactic.glow} wireframe transparent opacity={0.4} />
      </mesh>

      <mesh>
        <sphereGeometry args={[planetSize * 1.6, 16, 16]} />
        <meshBasicMaterial
          color={tactic.glow}
          transparent
          opacity={hovered || selected ? 0.25 : 0.1}
          side={THREE.BackSide}
        />
      </mesh>

      <mesh ref={ringRef} rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[planetSize * 1.4, 0.015, 8, 50]} />
        <meshBasicMaterial color={tactic.glow} transparent opacity={0.7} />
      </mesh>

      <pointLight color={tactic.glow} intensity={hovered || selected ? 1.2 : 0.4} distance={5} />

      <Html position={[0, planetSize + 0.6, 0]} center distanceFactor={12}>
        <div className="pointer-events-none select-none whitespace-nowrap text-center">
          <div
            className="font-orbitron text-[10px] font-bold tracking-widest uppercase"
            style={{ color: tactic.glow, textShadow: `0 0 8px ${tactic.glow}` }}
          >
            {tactic.name}
          </div>
          <div
            className="font-mono text-[9px] mt-0.5"
            style={{ color: tactic.glow, opacity: 0.7 }}
          >
            {techniqueCount} techniques
          </div>
        </div>
      </Html>

      {selected && <TechniqueMoons tacticShortId={tactic.shortId} parentRadius={planetSize} />}
    </group>
  );
}

// ============ TECHNIQUES (MOONS) ============
function TechniqueMoons({
  tacticShortId,
  parentRadius,
}: {
  tacticShortId: string;
  parentRadius: number;
}) {
  const bundle = useStore((s) => s.bundle);
  const setSelectedTechnique = useStore((s) => s.setSelectedTechnique);

  // Cap to top 30 techniques to keep the scene readable; sort by severity desc.
  const techniques = useMemo(() => {
    const all = getTechniquesByTacticShortId(bundle, tacticShortId);
    const order = { critical: 0, high: 1, medium: 2, low: 3 };
    return all
      .slice()
      .sort((a, b) => order[a.severity] - order[b.severity])
      .slice(0, 30);
  }, [bundle, tacticShortId]);

  return (
    <>
      {techniques.map((tech, i) => (
        <TechniqueMoon
          key={tech.id}
          technique={tech}
          index={i}
          total={techniques.length}
          parentRadius={parentRadius}
          onClick={() => setSelectedTechnique(tech)}
        />
      ))}
    </>
  );
}

function TechniqueMoon({
  technique,
  index,
  total,
  parentRadius,
  onClick,
}: {
  technique: Technique;
  index: number;
  total: number;
  parentRadius: number;
  onClick: () => void;
}) {
  const groupRef = useRef<THREE.Group>(null);
  const meshRef = useRef<THREE.Mesh>(null);
  const [hover, setHover] = useState(false);

  const orbitRadius = parentRadius * 2.2 + index * 0.18;
  const speed = 1.2 + index * 0.08;
  const initialAngle = (index / total) * Math.PI * 2;
  const tilt = (index % 3) * 0.3;

  const severityColor = useMemo(() => {
    switch (technique.severity) {
      case 'critical':
        return '#ef4444';
      case 'high':
        return '#f59e0b';
      case 'medium':
        return '#22d3ee';
      default:
        return '#10b981';
    }
  }, [technique.severity]);

  useFrame((state) => {
    const t = state.clock.elapsedTime;
    if (groupRef.current) {
      const angle = initialAngle + t * speed;
      groupRef.current.position.x = Math.cos(angle) * orbitRadius;
      groupRef.current.position.y = Math.sin(angle * 1.3) * tilt;
      groupRef.current.position.z = Math.sin(angle) * orbitRadius;
    }
    if (meshRef.current) {
      meshRef.current.rotation.y = t * 1.5;
      const scale = hover ? 1.5 : 1;
      meshRef.current.scale.lerp(new THREE.Vector3(scale, scale, scale), 0.15);
    }
  });

  return (
    <group ref={groupRef}>
      <Trail
        width={0.5}
        length={4}
        color={new THREE.Color(severityColor)}
        attenuation={(w) => w * w}
      >
        <mesh
          ref={meshRef}
          onClick={(e) => {
            e.stopPropagation();
            onClick();
          }}
          onPointerOver={(e) => {
            e.stopPropagation();
            setHover(true);
            document.body.style.cursor = 'pointer';
          }}
          onPointerOut={() => {
            setHover(false);
            document.body.style.cursor = 'auto';
          }}
        >
          <octahedronGeometry args={[0.12, 0]} />
          <meshStandardMaterial
            color={severityColor}
            emissive={severityColor}
            emissiveIntensity={hover ? 2 : 1}
          />
        </mesh>
      </Trail>

      {hover && (
        <Html position={[0, 0.3, 0]} center distanceFactor={8}>
          <div className="pointer-events-none whitespace-nowrap glass px-2 py-1 rounded text-[10px] font-mono">
            <div className="text-cyan-300 font-bold">{technique.id}</div>
            <div className="text-slate-300">{technique.name}</div>
          </div>
        </Html>
      )}
    </group>
  );
}

// ============ CAMERA CONTROLLER ============
function CameraController({ focusTarget }: { focusTarget: THREE.Vector3 | null }) {
  const { camera } = useThree();
  const targetPos = useRef(new THREE.Vector3(0, 8, 22));
  const lookAt = useRef(new THREE.Vector3(0, 0, 0));

  useFrame(() => {
    if (focusTarget) {
      const desired = focusTarget.clone().add(new THREE.Vector3(0, 4, 6));
      targetPos.current.lerp(desired, 0.04);
      lookAt.current.lerp(focusTarget, 0.05);
    } else {
      targetPos.current.lerp(new THREE.Vector3(0, 8, 22), 0.02);
      lookAt.current.lerp(new THREE.Vector3(0, 0, 0), 0.04);
    }
    camera.position.lerp(targetPos.current, 0.05);
    camera.lookAt(lookAt.current);
  });

  return null;
}

// ============ SCENE WRAPPER ============
function Scene() {
  const [hoveredTactic, setHoveredTactic] = useState<string | null>(null);
  const tactics = useStore(selectTactics);
  const bundle = useStore((s) => s.bundle);
  const selectedTactic = useStore((s) => s.selectedTactic);
  const setSelectedTactic = useStore((s) => s.setSelectedTactic);

  // Cache technique counts for sizing planets and the label.
  const counts = useMemo(() => {
    const map: Record<string, number> = {};
    if (!bundle) return map;
    for (const tactic of tactics) {
      map[tactic.shortId] = getTechniquesByTacticShortId(bundle, tactic.shortId).length;
    }
    return map;
  }, [bundle, tactics]);

  const focusTarget = useMemo(() => {
    if (!selectedTactic) return null;
    const idx = tactics.findIndex((t) => t.shortId === selectedTactic.shortId);
    if (idx < 0) return null;
    const radius = 6 + idx * 1.4;
    const angle = (idx / tactics.length) * Math.PI * 2;
    return new THREE.Vector3(Math.cos(angle) * radius, 0, Math.sin(angle) * radius);
  }, [selectedTactic, tactics]);

  return (
    <>
      <color attach="background" args={['#020617']} />
      <fog attach="fog" args={['#020617', 30, 80]} />

      <ambientLight intensity={0.18} />
      <directionalLight position={[10, 10, 5]} intensity={0.4} color="#a855f7" />
      <directionalLight position={[-10, -10, -5]} intensity={0.3} color="#00f0ff" />

      <Stars radius={120} depth={50} count={3000} factor={3} fade speed={0.5} />
      <Sparkles count={120} scale={40} size={2} speed={0.2} color="#a855f7" />
      <Sparkles count={100} scale={30} size={1.5} speed={0.3} color="#00f0ff" />

      <CoreSun />

      {tactics.map((tactic, i) => {
        const radius = 6 + i * 1.4;
        return (
          <group key={tactic.shortId}>
            <OrbitPath radius={radius} color={tactic.glow} />
            <TacticPlanet
              tactic={tactic}
              index={i}
              total={tactics.length}
              hovered={hoveredTactic === tactic.shortId}
              selected={selectedTactic?.shortId === tactic.shortId}
              techniqueCount={counts[tactic.shortId] ?? 0}
              onHover={setHoveredTactic}
              onClick={() =>
                setSelectedTactic(
                  selectedTactic?.shortId === tactic.shortId ? null : tactic
                )
              }
            />
          </group>
        );
      })}

      <CameraController focusTarget={focusTarget} />

      <OrbitControls
        enablePan={false}
        enableZoom
        minDistance={8}
        maxDistance={50}
        autoRotate={!selectedTactic}
        autoRotateSpeed={0.25}
        enableDamping
        dampingFactor={0.05}
      />
    </>
  );
}

export default function SolarSystem() {
  return (
    <div className="absolute inset-0 cyber-bg">
      <div className="absolute inset-0 cyber-grid opacity-20 pointer-events-none" />
      <Canvas
        camera={{ position: [0, 8, 22], fov: 60 }}
        dpr={[1, 1.8]}
        gl={{ antialias: true, alpha: false, powerPreference: 'high-performance' }}
      >
        <Scene />
      </Canvas>
    </div>
  );
}
