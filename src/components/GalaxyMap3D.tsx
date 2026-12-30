import { useEffect, useRef, useState } from "react";
import { Badge, Box, Button, Group, Text } from "@mantine/core";
import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import type { BookmarkRecord, VisitedSystemRecord } from "../types";

interface GalaxyMap3DProps {
  systems: VisitedSystemRecord[];
  bookmarks: BookmarkRecord[];
  currentSystem?: string;
}

const LANDMARKS = [
  { name: "Sol", x: 0, y: 0, z: 0, color: 0x38bdf8 },
  { name: "Sagittarius A*", x: 25.2, y: -20.9, z: 25900, color: 0xf59e0b },
  { name: "Colonia", x: -9530.5, y: -910.3, z: 19808.1, color: 0x10b981 },
  { name: "Beagle Point", x: -1111.6, y: -134.2, z: 65269.8, color: 0xa855f7 },
];

const SCALE = 0.01; // 100 LY = 1 Three.js unit

export function GalaxyMap3D({ systems, bookmarks, currentSystem }: GalaxyMap3DProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const cameraRef = useRef<THREE.PerspectiveCamera | null>(null);
  const controlsRef = useRef<OrbitControls | null>(null);
  const [focusLabel, setFocusLabel] = useState("Sol (0, 0, 0)");

  const flyTo = (name: string, x: number, y: number, z: number, dist = 120) => {
    const cam = cameraRef.current;
    const ctrl = controlsRef.current;
    if (!cam || !ctrl) return;
    const tx = x * SCALE;
    const ty = y * SCALE;
    const tz = -z * SCALE;
    ctrl.target.set(tx, ty, tz);
    cam.position.set(tx + dist * 0.65, ty + dist * 0.55, tz + dist * 0.75);
    ctrl.update();
    setFocusLabel(`${name} (${x.toFixed(0)}, ${y.toFixed(0)}, ${z.toFixed(0)} LY)`);
  };

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const width = container.clientWidth || 800;
    const height = container.clientHeight || 480;

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x050912);

    const camera = new THREE.PerspectiveCamera(55, width / height, 0.1, 5000);
    camera.position.set(70, 65, 95);
    cameraRef.current = camera;

    const renderer = new THREE.WebGLRenderer({ antialias: true });
    renderer.setSize(width, height);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    container.innerHTML = "";
    container.appendChild(renderer.domElement);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.08;
    controls.maxDistance = 1800;
    controlsRef.current = controls;

    // Galactic plane grid centered around Sagittarius A* (0, 0, -259)
    const grid = new THREE.GridHelper(900, 36, 0x1e3a5f, 0x0f2035);
    grid.position.set(0, -0.5, -259);
    scene.add(grid);

    // Subtle Milky Way disc glow particles (procedural spiral arms)
    const bgCount = 1800;
    const bgPositions = new Float32Array(bgCount * 3);
    for (let i = 0; i < bgCount; i++) {
      const arm = i % 4;
      const r = Math.pow(Math.random(), 0.7) * 420;
      const angle = (arm * Math.PI) / 2 + r * 0.015 + (Math.random() - 0.5) * 0.65;
      bgPositions[i * 3] = Math.cos(angle) * r;
      bgPositions[i * 3 + 1] = (Math.random() - 0.5) * (18 * Math.exp(-r / 250) + 3);
      bgPositions[i * 3 + 2] = -259 + Math.sin(angle) * r;
    }
    const bgGeom = new THREE.BufferGeometry();
    bgGeom.setAttribute("position", new THREE.BufferAttribute(bgPositions, 3));
    const bgMat = new THREE.PointsMaterial({
      color: 0x3b6ea5,
      size: 1.4,
      transparent: true,
      opacity: 0.35,
    });
    scene.add(new THREE.Points(bgGeom, bgMat));

    // Galactic landmarks
    for (const lm of LANDMARKS) {
      const sphere = new THREE.Mesh(
        new THREE.SphereGeometry(2.6, 16, 16),
        new THREE.MeshBasicMaterial({ color: lm.color })
      );
      sphere.position.set(lm.x * SCALE, lm.y * SCALE, -lm.z * SCALE);
      scene.add(sphere);
    }

    // Visited systems cloud + travel path
    if (systems.length > 0) {
      const pts: THREE.Vector3[] = [];
      const posArr = new Float32Array(systems.length * 3);
      const colArr = new Float32Array(systems.length * 3);

      systems.forEach((s, idx) => {
        const vx = s.x * SCALE;
        const vy = s.y * SCALE;
        const vz = -s.z * SCALE;
        posArr[idx * 3] = vx;
        posArr[idx * 3 + 1] = vy;
        posArr[idx * 3 + 2] = vz;
        pts.push(new THREE.Vector3(vx, vy, vz));

        const isCurrent = currentSystem && s.starSystem === currentSystem;
        const c = new THREE.Color(isCurrent ? 0xf97316 : 0x38bdf8);
        colArr[idx * 3] = c.r;
        colArr[idx * 3 + 1] = c.g;
        colArr[idx * 3 + 2] = c.b;
      });

      const sysGeom = new THREE.BufferGeometry();
      sysGeom.setAttribute("position", new THREE.BufferAttribute(posArr, 3));
      sysGeom.setAttribute("color", new THREE.BufferAttribute(colArr, 3));
      const sysMat = new THREE.PointsMaterial({
        size: 3.2,
        vertexColors: true,
      });
      scene.add(new THREE.Points(sysGeom, sysMat));

      if (pts.length > 1) {
        const lineGeom = new THREE.BufferGeometry().setFromPoints(pts);
        const lineMat = new THREE.LineBasicMaterial({
          color: 0x0ea5e9,
          transparent: true,
          opacity: 0.55,
        });
        scene.add(new THREE.Line(lineGeom, lineMat));
      }

      // Focus camera on latest visited system
      const latest = systems[systems.length - 1];
      controls.target.set(latest.x * SCALE, latest.y * SCALE, -latest.z * SCALE);
      camera.position.set(
        latest.x * SCALE + 45,
        latest.y * SCALE + 35,
        -latest.z * SCALE + 55
      );
      controls.update();
      setFocusLabel(
        `${latest.starSystem} (${latest.x.toFixed(0)}, ${latest.y.toFixed(0)}, ${latest.z.toFixed(0)} LY)`
      );
    }

    // Bookmarks with coordinates
    for (const bm of bookmarks) {
      if (bm.x == null || bm.y == null || bm.z == null) continue;
      const marker = new THREE.Mesh(
        new THREE.OctahedronGeometry(2.2, 0),
        new THREE.MeshBasicMaterial({ color: 0xfacc15 })
      );
      marker.position.set(bm.x * SCALE, bm.y * SCALE, -bm.z * SCALE);
      scene.add(marker);
    }

    let rafId = 0;
    const animate = () => {
      rafId = requestAnimationFrame(animate);
      controls.update();
      renderer.render(scene, camera);
    };
    animate();

    const handleResize = () => {
      if (!container) return;
      const w = container.clientWidth || 800;
      const h = container.clientHeight || 480;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    window.addEventListener("resize", handleResize);

    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener("resize", handleResize);
      controls.dispose();
      renderer.dispose();
    };
  }, [systems, bookmarks, currentSystem]);

  const currentSysRecord = systems.find((s) => s.starSystem === currentSystem) ?? systems[systems.length - 1];

  return (
    <Box>
      <Group justify="space-between" mb="xs" wrap="wrap">
        <Group gap="xs">
          <Badge variant="light" color="blue">
            {systems.length} Visited Systems
          </Badge>
          <Badge variant="light" color="yellow">
            {bookmarks.filter((b) => b.x != null).length} Mapped Bookmarks
          </Badge>
          <Text size="xs" c="dimmed" className="gv-mono">
            Focus: {focusLabel}
          </Text>
        </Group>

        <Group gap={6}>
          {currentSysRecord && (
            <Button
              size="xs"
              variant="light"
              color="orange"
              onClick={() =>
                flyTo(
                  currentSysRecord.starSystem,
                  currentSysRecord.x,
                  currentSysRecord.y,
                  currentSysRecord.z,
                  60
                )
              }
            >
              Current System
            </Button>
          )}
          <Button size="xs" variant="subtle" onClick={() => flyTo("Sol", 0, 0, 0, 80)}>
            Sol
          </Button>
          <Button
            size="xs"
            variant="subtle"
            onClick={() => flyTo("Sagittarius A*", 25.2, -20.9, 25900, 140)}
          >
            Sag A*
          </Button>
          <Button
            size="xs"
            variant="subtle"
            onClick={() => flyTo("Colonia", -9530.5, -910.3, 19808.1, 140)}
          >
            Colonia
          </Button>
          <Button
            size="xs"
            variant="subtle"
            onClick={() => flyTo("Galaxy Overview", 0, 0, 25900, 720)}
          >
            Full Galaxy
          </Button>
        </Group>
      </Group>

      <Box
        ref={containerRef}
        style={{
          width: "100%",
          height: 500,
          borderRadius: 10,
          overflow: "hidden",
          border: "1px solid var(--gv-border)",
          cursor: "grab",
        }}
      />
      <Text size="xs" c="dimmed" mt={6}>
        Drag to orbit • Scroll to zoom • Right-drag to pan • Landmarks: Cyan = Sol, Amber = Sag A*, Emerald = Colonia, Violet = Beagle Point, Gold = Bookmarks.
      </Text>
    </Box>
  );
}
