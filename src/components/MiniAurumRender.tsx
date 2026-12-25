import { useEffect, useRef, useState } from "react";
import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { RGBELoader } from "three/examples/jsm/loaders/RGBELoader.js";
import { EXRLoader } from "three/examples/jsm/loaders/EXRLoader.js";
import { identifyMiniAurumDiamondMeshes } from "@/lib/aurum/mini-diamond-targets";

type MiniAurumRenderProps = {
  className?: string;
};

export function MiniAurumRender({ className = "" }: MiniAurumRenderProps) {
  const hostRef = useRef<HTMLDivElement>(null);
  const [estadoModelo, setEstadoModelo] = useState<"cargando" | "listo" | "error">("cargando");

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;

    const scene = new THREE.Scene();
    scene.background = null;
    scene.fog = null;

    const camera = new THREE.PerspectiveCamera(36, 1, 0.1, 50);
    camera.position.set(0, 0.65, 4.9);

    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.75));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.15;
    renderer.domElement.setAttribute("aria-label", "Modelo 3D de anillo con diamante. Arrastra para girarlo.");
    renderer.domElement.className = "block h-full w-full touch-pan-y";
    host.appendChild(renderer.domElement);

    scene.add(new THREE.HemisphereLight(0xeaf3ff, 0x241a08, 2.1));

    const keyLight = new THREE.DirectionalLight(0xffe5a0, 4.5);
    keyLight.position.set(-3, 4, 4);
    scene.add(keyLight);
    const rimLight = new THREE.DirectionalLight(0x8abfff, 3.2);
    rimLight.position.set(3, 1, -3);
    scene.add(rimLight);
    const frontLight = new THREE.PointLight(0xffffff, 22, 8);
    frontLight.position.set(0, 1.5, 3);
    scene.add(frontLight);

    const jewel = new THREE.Group();
    jewel.rotation.x = -0.12;
    jewel.rotation.y = -0.2;
    scene.add(jewel);

    let disposed = false;
    let diamondBvhRuntime: { update: () => void; dispose: () => void } | null = null;

    // Cargar directamente el archivo GLB oficial; no generar una joya alternativa.
    const gltfLoader = new GLTFLoader();
    gltfLoader.load(
      "/models/diseno-de-joyeria.glb",
      (gltf) => {
        if (disposed) {
          gltf.scene.traverse((object) => {
            if (object instanceof THREE.Mesh) {
              object.geometry.dispose();
              const materials = Array.isArray(object.material) ? object.material : [object.material];
              materials.forEach((material) => material.dispose());
            }
          });
          return;
        }

        const model = gltf.scene;
        model.updateMatrixWorld(true);
        const bounds = new THREE.Box3().setFromObject(model);
        const size = bounds.getSize(new THREE.Vector3());
        const center = bounds.getCenter(new THREE.Vector3());
        const maxDimension = Math.max(size.x, size.y, size.z);

        if (Number.isFinite(maxDimension) && maxDimension > 0) {
          const fitScale = 2.05 / maxDimension;
          model.scale.setScalar(fitScale);
          model.position.set(
            -center.x * fitScale,
            -center.y * fitScale,
            -center.z * fitScale,
          );
        }

        jewel.add(model);
        setEstadoModelo("listo");

        const diamondMeshes = identifyMiniAurumDiamondMeshes(model);

        if (diamondMeshes.length > 0) {
          void (async () => {
            try {
              const { createAurumDiamondBvhRuntime } = await import("../lib/aurum/aurum-diamond-bvh-runtime");
              if (disposed) return;
              const runtime = await createAurumDiamondBvhRuntime({
                THREE,
                RGBELoader,
                EXRLoader,
                url: "https://playground.ijewel3d.com/assetspro/hdrmaps/gem/env-gem-010.exr",
                camera,
                quality: "interactive",
                miniAurumDiamondMaterialReference: true,
                targetFamilies: ["diamante"],
                onError: (error) => console.warn("[AURUM mini] El BVH del diamante no se pudo aplicar; se conserva el material original.", error),
              });
              if (disposed) {
                runtime.dispose();
                return;
              }
              diamondBvhRuntime = runtime;
              runtime.refresh(model);
              if (!runtime.diagnostics().enabled) {
                runtime.dispose();
                diamondBvhRuntime = null;
              }
            } catch (error) {
              console.warn("[AURUM mini] No se pudo inicializar el BVH del diamante; se conserva el material GLB.", error);
            }
          })();
        }
      },
      undefined,
      (error) => {
        console.error("No se pudo cargar el modelo oficial /models/diseno-de-joyeria.glb.", error);
        if (!disposed) setEstadoModelo("error");
      },
    );

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.07;
    controls.enablePan = false;
    controls.minDistance = 3.5;
    controls.maxDistance = 7;
    controls.autoRotate = true;
    controls.autoRotateSpeed = 1.1;
    controls.target.set(0, 0.12, 0);
    controls.update();

    const resizeObserver = new ResizeObserver(() => {
      const width = Math.max(host.clientWidth, 1);
      const height = Math.max(host.clientHeight, 1);
      camera.aspect = width / height;
      camera.updateProjectionMatrix();
      renderer.setSize(width, height, false);
    });
    resizeObserver.observe(host);

    let frame = 0;
    const render = () => {
      if (disposed) return;
      frame = window.requestAnimationFrame(render);
      controls.update();
      diamondBvhRuntime?.update();
      renderer.render(scene, camera);
    };
    render();

    return () => {
      disposed = true;
      window.cancelAnimationFrame(frame);
      resizeObserver.disconnect();
      controls.dispose();
      diamondBvhRuntime?.dispose();
      diamondBvhRuntime = null;
      scene.traverse((object) => {
        if (object instanceof THREE.Mesh) {
          object.geometry.dispose();
          const materials = Array.isArray(object.material) ? object.material : [object.material];
          materials.forEach((material) => material.dispose());
        }
      });
      renderer.dispose();
      renderer.domElement.remove();
    };
  }, []);

  return (
    <div className={`relative isolate overflow-hidden rounded-xl border border-white/[.08] bg-[#FFD92E] bg-[url(/backgrounds/joyeria-ano-nuevo-amarillo-campanas.svg)] bg-cover bg-center ${className}`}>
      <div ref={hostRef} className="absolute inset-0" />
      {estadoModelo !== "listo" && (
        <div className="pointer-events-none absolute inset-0 z-10 flex items-center justify-center px-6 text-center">
          <div className="rounded-2xl border border-white/10 bg-[#10161d]/90 px-5 py-4 shadow-xl backdrop-blur">
            <p className="text-[10px] font-bold uppercase tracking-[.2em] text-[#f3d66e]">AURUM RENDER</p>
            <p className="mt-2 text-sm font-medium text-white">{estadoModelo === "cargando" ? "Cargando modelo de joyería…" : "No se pudo cargar el modelo 3D"}</p>
            {estadoModelo === "error" && <p className="mt-1 text-xs leading-5 text-slate-300">Comprueba que el archivo oficial esté disponible e inténtalo de nuevo.</p>}
          </div>
        </div>
      )}
      <div className="pointer-events-none absolute inset-5 rounded-xl border border-white/[.06]" />
      <div className="pointer-events-none absolute left-1/2 top-1/2 size-48 -translate-x-1/2 -translate-y-1/2 rounded-full border border-[#f8c928]/10 sm:size-60" />
      <div className="pointer-events-none absolute left-1/2 top-1/2 size-36 -translate-x-1/2 -translate-y-1/2 rounded-full border border-[#f8c928]/15 sm:size-44" />
    </div>
  );
}
