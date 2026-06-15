import React, { useRef, useMemo, useEffect } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import * as THREE from 'three';

interface ParticleProps {
  position: THREE.Vector3;
  color: string;
  size?: number;
  life: number;
}

const Particle: React.FC<ParticleProps> = ({ position, color, size = 0.1, life }) => {
  const meshRef = useRef<THREE.Points>(null);
  const startTime = useRef(Date.now());
  const velocity = useRef(
    new THREE.Vector3(
      (Math.random() - 0.5) * 0.1,
      (Math.random() - 0.5) * 0.1,
      (Math.random() - 0.5) * 0.1,
    ),
  );

  useFrame(() => {
    if (!meshRef.current) return;
    const elapsed = (Date.now() - startTime.current) / 1000;
    const alpha = Math.max(0, 1 - elapsed / life);

    const material = meshRef.current.material as THREE.PointsMaterial;
    material.opacity = alpha;

    velocity.current.y -= 0.002;
    meshRef.current.position.add(velocity.current);
    meshRef.current.scale.setScalar(1 + elapsed * 0.1);
  });

  const geometry = useMemo(() => {
    const geo = new THREE.BufferGeometry();
    const positions = new Float32Array([position.x, position.y, position.z]);
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    return geo;
  }, [position]);

  return (
    <points ref={meshRef} geometry={geometry}>
      <pointsMaterial
        color={color}
        size={size}
        transparent
        opacity={1}
        blending={THREE.AdditiveBlending}
        sizeAttenuation
      />
    </points>
  );
};

interface BurstEffectProps {
  center: THREE.Vector3;
  color: string;
  particleCount?: number;
  onComplete?: () => void;
}

const BurstEffect: React.FC<BurstEffectProps> = ({
  center,
  color,
  particleCount = 100,
  onComplete,
}) => {
  const [particles, setParticles] = useState<Array<{
    id: number;
    position: THREE.Vector3;
    color: string;
  }>>([]);

  useEffect(() => {
    const newParticles = Array.from({ length: particleCount }, (_, i) => {
      const theta = Math.random() * Math.PI * 2;
      const phi = Math.acos(2 * Math.random() - 1);
      const r = 0.5;

      return {
        id: i,
        position: new THREE.Vector3(
          center.x + r * Math.sin(phi) * Math.cos(theta),
          center.y + r * Math.sin(phi) * Math.sin(theta),
          center.z + r * Math.cos(phi),
        ),
        color,
      };
    });

    setParticles(newParticles);

    if (onComplete) {
      const timer = setTimeout(onComplete, 3000);
      return () => clearTimeout(timer);
    }
  }, [center, color, particleCount, onComplete]);

  return (
    <>
      {particles.map((p) => (
        <Particle
          key={p.id}
          position={p.position}
          color={p.color}
          size={0.15}
          life={3}
        />
      ))}
    </>
  );
};

interface Firework3DProps {
  colors?: string[];
  launchHeight?: number;
  autoPlay?: boolean;
  onBurst?: () => void;
}

const Firework3D: React.FC<Firework3DProps> = ({
  colors = ['#ff6b6b', '#ffd93d', '#6bcb77'],
  launchHeight = 10,
  autoPlay = true,
  onBurst,
}) => {
  const [phase, setPhase] = useState<'launch' | 'burst' | 'done'>('launch');
  const rocketRef = useRef<THREE.Mesh>(null);
  const trailRef = useRef<THREE.Points>(null);
  const [burstCenter, setBurstCenter] = useState<THREE.Vector3 | null>(null);
  const [trailPositions, setTrailPositions] = useState<Float32Array>(new Float32Array(0));

  useEffect(() => {
    if (!autoPlay) return;
    const timeout = setTimeout(() => {
      setPhase('launch');
    }, 500);
    return () => clearTimeout(timeout);
  }, [autoPlay]);

  useFrame(({ clock }) => {
    if (!rocketRef.current || phase !== 'launch') return;

    const elapsed = clock.getElapsedTime();
    const progress = Math.min(elapsed / 2, 1);
    const height = -5 + launchHeight * progress;

    rocketRef.current.position.y = height;

    if (trailRef.current && elapsed > 0.1) {
      const newTrail = new Float32Array(trailPositions.length + 3);
      newTrail.set(trailPositions);
      newTrail[trailPositions.length] = 0;
      newTrail[trailPositions.length + 1] = height - 0.5;
      newTrail[trailPositions.length + 2] = 0;
      setTrailPositions(newTrail);
    }

    if (progress >= 1) {
      setBurstCenter(new THREE.Vector3(0, height, 0));
      setPhase('burst');
      onBurst?.();

      setTimeout(() => {
        setPhase('done');
        setTimeout(() => {
          setPhase('launch');
          setBurstCenter(null);
          setTrailPositions(new Float32Array(0));
        }, 2000);
      }, 50);
    }
  });

  const trailGeometry = useMemo(() => {
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(trailPositions, 3));
    return geo;
  }, [trailPositions]);

  const currentColor = colors[0];

  return (
    <>
      <ambientLight intensity={0.3} />
      <pointLight position={[10, 10, 10]} intensity={0.5} />

      {phase === 'launch' && (
        <mesh ref={rocketRef} position={[0, -5, 0]}>
          <sphereGeometry args={[0.2, 16, 16]} />
          <meshBasicMaterial color={currentColor} />
        </mesh>
      )}

      {trailPositions.length > 0 && (
        <points ref={trailRef} geometry={trailGeometry}>
          <pointsMaterial
            color={currentColor}
            size={0.1}
            transparent
            opacity={0.6}
            blending={THREE.AdditiveBlending}
          />
        </points>
      )}

      {phase === 'burst' && burstCenter && (
        <>
          {colors.map((color, idx) => (
            <BurstEffect
              key={idx}
              center={burstCenter.clone().add(new THREE.Vector3(
                (Math.random() - 0.5) * 2,
                (Math.random() - 0.5) * 2,
                (Math.random() - 0.5) * 2,
              ))}
              color={color}
              particleCount={50}
            />
          ))}
          <pointLight
            position={burstCenter.toArray() as [number, number, number]}
            color={currentColor}
            intensity={5}
            distance={30}
          />
        </>
      )}
    </>
  );
};

interface FireworkSceneProps {
  fireworks?: Array<{
    id: string;
    colors: string[];
    launchHeight: number;
    delay?: number;
  }>;
  height?: string;
}

export const FireworkScene: React.FC<FireworkSceneProps> = ({
  fireworks = [],
  height = '400px',
}) => {
  const [activeFireworks, setActiveFireworks] = useState<Array<{
    id: string;
    colors: string[];
    launchHeight: number;
  }>>([]);

  useEffect(() => {
    if (fireworks.length === 0) {
      setActiveFireworks([{
        id: 'default',
        colors: ['#ff6b6b', '#ffd93d', '#6bcb77', '#4ecdc4', '#a855f7'],
        launchHeight: 10,
      }]);
      return;
    }

    fireworks.forEach((fw) => {
      const delay = fw.delay || 0;
      setTimeout(() => {
        setActiveFireworks((prev) => [...prev, { id: fw.id, colors: fw.colors, launchHeight: fw.launchHeight }]);
      }, delay);
    });
  }, [fireworks]);

  return (
    <div style={{ width: '100%', height, background: 'linear-gradient(180deg, #0f172a 0%, #1e1b4b 50%, #0f172a 100%)', borderRadius: '1rem', overflow: 'hidden' }}>
      <Canvas camera={{ position: [0, 0, 20], fov: 60 }}>
        {activeFireworks.map((fw) => (
          <Firework3D
            key={fw.id}
            colors={fw.colors}
            launchHeight={fw.launchHeight}
          />
        ))}
        <Stars />
      </Canvas>
    </div>
  );
};

const Stars: React.FC = () => {
  const stars = useMemo(() => {
    const positions = new Float32Array(3000);
    for (let i = 0; i < 3000; i += 3) {
      positions[i] = (Math.random() - 0.5) * 100;
      positions[i + 1] = Math.random() * 50;
      positions[i + 2] = (Math.random() - 0.5) * 100 - 20;
    }
    return positions;
  }, []);

  const geometry = useMemo(() => {
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(stars, 3));
    return geo;
  }, [stars]);

  return (
    <points geometry={geometry}>
      <pointsMaterial color="#ffffff" size={0.05} transparent opacity={0.8} sizeAttenuation />
    </points>
  );
};

export default FireworkScene;
