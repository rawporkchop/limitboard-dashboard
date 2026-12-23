// The board in 3D, in black and white. Materials, lighting, camera and the trace
// strips are adapted from rawporkchop/pcb (Board.tsx, Traces.tsx).
//
// Frame (as KiCad exports the GLB): x = board x, z = board y, y up, metres.
import { Suspense, useEffect, useMemo } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { Center, Environment, Lightformer, OrbitControls, useGLTF } from '@react-three/drei';
import * as THREE from 'three';

const TOP_Y = 0.00157; // top soldermask
const BOTTOM_Y = -0.00006; // bottom soldermask
const PART_H = 0.0012; // stand-in box height

const gray = (c) => {
  const l = 0.2126 * c.r + 0.7152 * c.g + 0.0722 * c.b;
  return new THREE.Color(l, l, l);
};

// KiCad exports the board as unnamed meshes: body, copper, mask and silk.
function boardMaterial(m) {
  const l = gray(m.color).r;
  if (m.transparent || m.opacity < 1) {
    return l > 0.8
      ? new THREE.MeshStandardMaterial({ color: '#f4f4f4', roughness: 0.6 })
      : new THREE.MeshStandardMaterial({ color: '#0b0b0b', roughness: 0.85 });
  }
  if (Math.abs(m.color.r - m.color.g) < 0.01) {
    return new THREE.MeshStandardMaterial({ color: '#9a9a9a', metalness: 1, roughness: 0.35 });
  }
  return new THREE.MeshStandardMaterial({ color: '#1a1a1a', roughness: 0.8 });
}

const look = {
  target: new THREE.MeshStandardMaterial({ color: '#ffffff', emissive: '#ffffff', emissiveIntensity: 0.3, roughness: 0.5 }),
  active: new THREE.MeshStandardMaterial({ color: '#ffffff', emissive: '#ffffff', emissiveIntensity: 1 }),
  box: new THREE.MeshStandardMaterial({ color: '#5c5c5c', roughness: 0.7 }),
  slab: new THREE.MeshStandardMaterial({ color: '#0b0b0b', roughness: 0.85 }),
  copper: new THREE.MeshBasicMaterial({ color: '#4d4d4d', side: THREE.DoubleSide }),
  targetNet: new THREE.MeshBasicMaterial({ color: '#d6d6d6', side: THREE.DoubleSide }),
  highNet: new THREE.MeshBasicMaterial({ color: '#ffffff', side: THREE.DoubleSide }),
};

const pick = (ref, targets, active, base) => (active.has(ref) ? look.active : targets.has(ref) ? look.target : base);

// useGLTF caches the scene, so restyle it only once.
const restyled = new WeakMap();

function Model({ url, refs, targets, active }) {
  const { scene } = useGLTF(url, false, true);
  const invalidate = useThree((s) => s.invalidate);

  const meshes = useMemo(() => {
    if (restyled.has(scene)) return restyled.get(scene);
    const byRef = new Map();
    const cache = new Map();
    const refOf = (o) => {
      for (let n = o; n; n = n.parent) if (refs.has(n.name)) return n.name;
      return null;
    };
    scene.traverse((o) => {
      if (!o.isMesh) return;
      const m = o.material;
      const ref = refOf(o);
      if (!cache.has(m)) {
        cache.set(m, ref
          ? new THREE.MeshStandardMaterial({ color: gray(m.color), metalness: m.metalness, roughness: Math.max(0.3, m.roughness) })
          : boardMaterial(m));
      }
      o.material = cache.get(m);
      if (ref) byRef.set(ref, [...(byRef.get(ref) ?? []), { mesh: o, base: o.material }]);
    });
    restyled.set(scene, byRef);
    return byRef;
  }, [scene, refs]);

  useEffect(() => {
    for (const [ref, list] of meshes) for (const { mesh, base } of list) mesh.material = pick(ref, targets, active, base);
    invalidate();
  }, [meshes, targets, active, invalidate]);

  return <primitive object={scene} />;
}

// Placement of a footprint's courtyard box in the GLB frame.
function boxPlacement(fp) {
  const [cx, cy, w, h] = fp.box;
  const th = (fp.rot * Math.PI) / 180;
  const x = fp.at[0] + cx * Math.cos(th) + cy * Math.sin(th);
  const y = fp.at[1] - cx * Math.sin(th) + cy * Math.cos(th);
  const top = fp.side !== 'bottom';
  return {
    position: [x / 1000, top ? TOP_Y + PART_H / 2 : BOTTOM_Y - PART_H / 2, y / 1000],
    rotation: [0, th, 0],
    args: [w / 1000, PART_H, h / 1000],
  };
}

function Boxes({ footprints, refs, targets, active }) {
  return refs.map((ref) => {
    const fp = footprints[ref];
    if (!fp) return null;
    const { position, rotation, args } = boxPlacement(fp);
    return (
      <mesh key={ref} position={position} rotation={rotation} material={pick(ref, targets, active, look.box)}>
        <boxGeometry args={args} />
      </mesh>
    );
  });
}

// Stand-in board for when there is no GLB (the demo): a slab under the parts.
function Slab({ footprints }) {
  const pts = Object.values(footprints).map((f) => f.at);
  const xs = pts.map((p) => p[0]);
  const ys = pts.map((p) => p[1]);
  const [x0, x1, y0, y1] = [Math.min(...xs) - 6, Math.max(...xs) + 6, Math.min(...ys) - 6, Math.max(...ys) + 6];
  return (
    <mesh position={[(x0 + x1) / 2000, (TOP_Y + BOTTOM_Y) / 2, (y0 + y1) / 2000]} material={look.slab}>
      <boxGeometry args={[(x1 - x0) / 1000, TOP_Y - BOTTOM_Y, (y1 - y0) / 1000]} />
    </mesh>
  );
}

// Flat strips with round ends, and via discs. Segment: [x1, y1, x2, y2, width, net] in mm.
function strips(segments, vias, y, widen = 1) {
  const out = [];
  const tri = (ax, az, bx, bz, cx, cz) => out.push(ax, y, az, bx, y, bz, cx, y, cz);
  const disc = (x, z, r, n) => {
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2;
      const b = ((i + 1) / n) * Math.PI * 2;
      tri(x, z, x + r * Math.cos(a), z + r * Math.sin(a), x + r * Math.cos(b), z + r * Math.sin(b));
    }
  };
  for (const [x1, y1, x2, y2, w] of segments) {
    const [ax, az, bx, bz, r] = [x1 / 1000, y1 / 1000, x2 / 1000, y2 / 1000, (w * widen) / 2000];
    const len = Math.hypot(bx - ax, bz - az) || 1;
    const nx = (-(bz - az) / len) * r;
    const nz = ((bx - ax) / len) * r;
    tri(ax + nx, az + nz, bx + nx, bz + nz, bx - nx, bz - nz);
    tri(ax + nx, az + nz, bx - nx, bz - nz, ax - nx, az - nz);
    disc(ax, az, r, 8);
    disc(bx, bz, r, 8);
  }
  for (const [x, z, size] of vias) disc(x / 1000, z / 1000, size / 2000, 12);
  // No geometry at all rather than an empty one: an empty geometry's NaN bounding
  // sphere poisons anything that measures the scene (frustum culling, fitting).
  if (!out.length) return null;
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(out, 3));
  return g;
}

const noRaycast = () => null;

const Strip = ({ geometry, material }) =>
  geometry ? <mesh geometry={geometry} material={material} raycast={noRaycast} /> : null;

// KiCad net names carry their sheet path ("/Inputs and ADC (CS5381)/EXP_RING"); tests use the last part.
const short = (n) => n.split('/').pop();

function NetLayer({ traces, names, lift, widen, material }) {
  const key = [...names].sort().join(',');
  const g = useMemo(() => {
    const ids = new Set(traces.nets.flatMap((n, i) => (names.has(short(n)) ? [i] : [])));
    if (!ids.size) return null;
    const vias = traces.vias.filter((v) => ids.has(v[3]));
    return {
      top: strips(traces.top.filter((s) => ids.has(s[5])), vias, TOP_Y + lift, widen),
      bottom: strips(traces.bottom.filter((s) => ids.has(s[5])), vias, BOTTOM_Y - lift, widen),
    };
  }, [traces, key]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => () => { g?.top?.dispose(); g?.bottom?.dispose(); }, [g]);
  if (!g) return null;
  return (
    <>
      <Strip geometry={g.top} material={material} />
      <Strip geometry={g.bottom} material={material} />
    </>
  );
}

function Traces({ traces, targetNets, highNets }) {
  const base = useMemo(() => ({
    top: strips(traces.top, [], TOP_Y),
    bottom: strips(traces.bottom, [], BOTTOM_Y),
    vias: strips([], traces.vias, TOP_Y),
  }), [traces]);
  return (
    <>
      <Strip geometry={base.top} material={look.copper} />
      <Strip geometry={base.bottom} material={look.copper} />
      <Strip geometry={base.vias} material={look.copper} />
      <NetLayer traces={traces} names={targetNets} lift={0.000004} widen={1.6} material={look.targetNet} />
      <NetLayer traces={traces} names={highNets} lift={0.000008} widen={2.2} material={look.highNet} />
    </>
  );
}

// Frame the board once Center has measured it. (drei's <Bounds> occasionally fitted
// the camera to NaN when it measured before the canvas had a size.)
function useFit() {
  const camera = useThree((s) => s.camera);
  const size = useThree((s) => s.size);
  const controls = useThree((s) => s.controls);
  const invalidate = useThree((s) => s.invalidate);
  return ({ width, depth }) => {
    if (!(width > 0 && depth > 0)) return;
    const aspect = size.width > 0 && size.height > 0 ? size.width / size.height : 1.6;
    const vfov = (camera.fov * Math.PI) / 180;
    const hfov = 2 * Math.atan(Math.tan(vfov / 2) * aspect);
    // Seen from above at about 35 degrees: fit the width horizontally, the depth vertically.
    const d = 1.15 * Math.max(width / 2 / Math.tan(hfov / 2), depth / 2 / Math.tan(vfov / 2) / Math.cos(0.6));
    if (!Number.isFinite(d)) return;
    camera.position.set(0, d * Math.cos(0.6), d * Math.sin(0.6));
    camera.near = d / 100;
    camera.far = d * 10;
    camera.updateProjectionMatrix();
    controls?.target.set(0, 0, 0);
    controls?.update();
    invalidate();
  };
}

// With frameloop="demand", keep drawing while the camera still drifts after a drag.
function Glide() {
  const camera = useThree((s) => s.camera);
  const invalidate = useThree((s) => s.invalidate);
  const last = useMemo(() => ({ p: new THREE.Vector3(), q: new THREE.Quaternion() }), []);
  useFrame(() => {
    if (last.p.distanceToSquared(camera.position) > 1e-12 || 1 - Math.abs(last.q.dot(camera.quaternion)) > 1e-12) invalidate();
    last.p.copy(camera.position);
    last.q.copy(camera.quaternion);
  });
  return null;
}

function Scene({ url, footprints, refs, targetRefs, active, boxRefs, traces, targetNets, high }) {
  const fit = useFit();
  return (
    <Center onCentered={fit}>
      {url ? <Model url={url} refs={refs} targets={targetRefs} active={active} /> : <Slab footprints={footprints} />}
      <Boxes footprints={footprints} refs={boxRefs} targets={targetRefs} active={active} />
      <Traces traces={traces} targetNets={targetNets} highNets={high} />
    </Center>
  );
}

export default function Board3D({ board, targets, high = new Set(), active = new Set() }) {
  const { footprints, traces, meta, glb } = board;
  const url = useMemo(() => (glb ? URL.createObjectURL(new Blob([glb], { type: 'model/gltf-binary' })) : null), [glb]);
  const refs = useMemo(() => new Set(Object.keys(footprints)), [footprints]);
  const targetRefs = useMemo(() => new Set(targets.filter((t) => !t.startsWith('net:'))), [targets]);
  const targetNets = useMemo(() => new Set(targets.filter((t) => t.startsWith('net:')).map((t) => t.slice(4))), [targets]);
  const boxRefs = url ? meta.missing_models ?? [] : Object.keys(footprints);

  return (
    <div className="board3d">
      <Canvas gl={{ preserveDrawingBuffer: import.meta.env.DEV /* lets headless screenshots capture it */ }} frameloop="demand" camera={{ position: [0, 0.14, 0.1], fov: 35, near: 0.001, far: 10 }} dpr={[1, 2]}>
        <color attach="background" args={['#ffffff']} />
        <ambientLight intensity={0.6} />
        <directionalLight position={[0.2, 0.5, 0.3]} intensity={1.6} />
        <Environment resolution={256}>
          <Lightformer intensity={2} position={[0, 2, 0]} rotation-x={Math.PI / 2} scale={[4, 4, 1]} />
          <Lightformer intensity={1} position={[-2, 1, 1]} rotation-y={Math.PI / 2} scale={[3, 1, 1]} />
          <Lightformer intensity={1} position={[2, 1, -1]} rotation-y={-Math.PI / 2} scale={[3, 1, 1]} />
        </Environment>
        <OrbitControls makeDefault enableDamping minDistance={0.03} maxDistance={0.5} />
        <Suspense fallback={null}>
          <Scene url={url} footprints={footprints} refs={refs} targetRefs={targetRefs} active={active}
            boxRefs={boxRefs} traces={traces} targetNets={targetNets} high={high} />
        </Suspense>
        <Glide />
      </Canvas>
    </div>
  );
}
