"use client";

import { Scan } from "lucide-react";
import { useEffect, useRef } from "react";
import { t } from "@/lib/i18n";
import { useLanguage } from "@/lib/useLanguage";
import * as THREE from "three";
import { installSafariBufferUploads } from "@/lib/safariBufferUploads";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { disposeOrbitControls } from "@/components/workplane/viewportScene";
import { GuideHelpLink } from "@/components/GuideHelpLink";
import { cameraButtonsFor, guardOrbitCameraDrags, installDragZoom } from "@/lib/cameraMouseButtons";
import { wheelZoomDelta } from "@/lib/wheelZoom";
import type { MouseScheme } from "@/types/layerling";
import { useMovablePanel, type MovablePanelOptions } from "@/lib/useMovablePanel";

/** The window moves by its title, like the object list and the settings: it floats from its corner, dropped near it it docks again. */
const PREVIEW_PANEL: MovablePanelOptions = { floatingStyle: { right: "auto" } };

export function SketchRevolvePreview({ positions, mouseScheme }: { positions: number[] | null; mouseScheme?: MouseScheme }) {
  useLanguage();
  const mouseSchemeRef = useRef(mouseScheme);
  mouseSchemeRef.current = mouseScheme;
  const movable = useMovablePanel<HTMLElement>("layerling.sketch.revolvePreviewPosition", PREVIEW_PANEL);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  // The viewing angle the person turned the preview to, so redrawing the sketch keeps it.
  const savedView = useRef<{ position: THREE.Vector3; target: THREE.Vector3 } | null>(null);
  // Set while a shape is shown: puts the camera back to the first view of that shape.
  const resetView = useRef<(() => void) | null>(null);

  // The renderer, scene and controls live as long as the canvas does: a sketch edit only swaps the shape's geometry, so
  // the shaders are not built again on every change (they were, with a renderer of its own each time).
  const view = useRef<{ mesh: THREE.Mesh; camera: THREE.PerspectiveCamera; controls: OrbitControls; render: () => void; framed: boolean; start: { position: THREE.Vector3; target: THREE.Vector3 } } | null>(null);
  const hasShape = Boolean(positions?.length);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !hasShape) return;
    installSafariBufferUploads();
    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
    } catch {
      return;
    }
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.outputColorSpace = THREE.SRGBColorSpace;

    // No cast shadows here: the 3D view lays them on the workplane only, never on a body, and this preview has no workplane.
    // It had them, whatever the settings said, cut off at the edges of the light's 10 mm wide shadow camera (Issue #3180).
    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(34, 1, 0.01, 5000);
    const material = new THREE.MeshStandardMaterial({ color: "#8ccf79", roughness: 0.68, metalness: 0.02, side: THREE.DoubleSide });
    const mesh = new THREE.Mesh(new THREE.BufferGeometry(), material);
    scene.add(mesh);
    scene.add(new THREE.HemisphereLight("#ffffff", "#b7cadd", 2.2));
    const key = new THREE.DirectionalLight("#ffffff", 3.2);
    key.position.set(-3, 5, 4);
    scene.add(key);
    const fill = new THREE.DirectionalLight("#b9ddff", 1.2);
    fill.position.set(4, 2, -3);
    scene.add(fill);

    const controls = new OrbitControls(camera, canvas);
    installDragZoom(controls);
    // A left drag always turns the shape; the other two buttons do what they do in the 3D view.
    controls.enablePan = true;
    controls.mouseButtons = { LEFT: THREE.MOUSE.ROTATE, ...cameraButtonsFor(mouseSchemeRef.current) };
    const followScheme = (event: PointerEvent) => {
      Object.assign(controls.mouseButtons, cameraButtonsFor(mouseSchemeRef.current, event));
    };
    const resetScheme = () => {
      Object.assign(controls.mouseButtons, cameraButtonsFor(mouseSchemeRef.current));
    };
    canvas.addEventListener("pointerdown", followScheme, { capture: true });
    const cameraDragGuard = guardOrbitCameraDrags(controls, canvas, { onReset: resetScheme });
    // A wheel counted in lines or pages (Firefox, Windows with "scroll one screen at a time") zooms like any other, as in the main view.
    let lastWheelAt = Number.NEGATIVE_INFINITY;
    let wheelDeltaOverride: number | null = null;
    const zoomControls = controls as unknown as { _getZoomScale: (delta: number) => number };
    const orbitZoomScale = zoomControls._getZoomScale.bind(controls);
    zoomControls._getZoomScale = (delta: number) => orbitZoomScale(wheelDeltaOverride ?? delta);
    const countWheel = (event: WheelEvent) => {
      wheelDeltaOverride = wheelZoomDelta(event, event.timeStamp - lastWheelAt);
      lastWheelAt = event.timeStamp;
    };
    const endWheel = () => {
      wheelDeltaOverride = null;
    };
    canvas.addEventListener("wheel", countWheel, { passive: true, capture: true });
    canvas.addEventListener("wheel", endWheel, { passive: true });

    const render = () => {
      const width = Math.max(1, canvas.clientWidth);
      const height = Math.max(1, canvas.clientHeight);
      renderer.setSize(width, height, false);
      camera.aspect = width / height;
      camera.updateProjectionMatrix();
      renderer.render(scene, camera);
    };
    controls.addEventListener("change", render);
    // A lost context is kept by three.js, which uploads everything again once it is back; the preview draws only on a change.
    canvas.addEventListener("webglcontextrestored", render);
    const state = { mesh, camera, controls, render, framed: false, start: { position: new THREE.Vector3(), target: new THREE.Vector3() } };
    view.current = state;
    resetView.current = () => {
      savedView.current = null;
      camera.position.copy(state.start.position);
      controls.target.copy(state.start.target);
      controls.update();
      render();
    };
    const observer = new ResizeObserver(render);
    observer.observe(canvas);
    return () => {
      view.current = null;
      resetView.current = null;
      if (state.framed) savedView.current = { position: camera.position.clone(), target: controls.target.clone() };
      canvas.removeEventListener("pointerdown", followScheme, { capture: true });
      cameraDragGuard.dispose();
      canvas.removeEventListener("wheel", countWheel, { capture: true });
      canvas.removeEventListener("wheel", endWheel);
      canvas.removeEventListener("webglcontextrestored", render);
      disposeOrbitControls(controls);
      observer.disconnect();
      mesh.geometry.dispose();
      material.dispose();
      renderer.dispose();
      // The canvas is gone with the preview: its WebGL context is given up at once. Browsers keep only a handful, and
      // one left to the garbage collector each time the preview closed could cost the main view its own.
      if (!canvas.isConnected) renderer.forceContextLoss();
    };
  }, [hasShape]);

  // The shape itself: its geometry swapped in, the camera's reach set to its size, and the view kept where it was turned.
  useEffect(() => {
    const state = view.current;
    if (!state || !positions?.length) return;
    const { mesh, camera, controls } = state;
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
    geometry.computeVertexNormals();
    geometry.computeBoundingBox();
    geometry.computeBoundingSphere();
    const old = mesh.geometry;
    mesh.geometry = geometry;
    old.dispose();
    const bounds = geometry.boundingBox ?? new THREE.Box3().setFromObject(mesh);
    const center = bounds.getCenter(new THREE.Vector3());
    const radius = Math.max(1, geometry.boundingSphere?.radius ?? 1);
    state.start.position.set(center.x + radius * 1.8, center.y + radius * 1.2, center.z + radius * 2.1);
    state.start.target.copy(center);
    camera.near = Math.max(0.01, radius / 100);
    camera.far = radius * 20;
    controls.minDistance = radius * 0.8;
    controls.maxDistance = radius * 8;
    if (!state.framed) {
      state.framed = true;
      camera.position.copy(savedView.current?.position ?? state.start.position);
      controls.target.copy(savedView.current?.target ?? state.start.target);
    }
    controls.update();
    camera.updateProjectionMatrix();
    state.render();
  }, [positions]);

  return (
    <aside
      ref={movable.panelRef}
      className={`sketch-revolve-preview ${movable.moved ? "floating" : ""} ${movable.dragging ? "moving" : ""}`}
      style={movable.style}
      aria-label={t("sketch.revolvePreview")}
    >
      <div className="sketch-revolve-preview-title movable" title={t("panel.moveHint")} {...movable.handleProps}>
        {t("sketch.revolvePreviewTitle")}
        <GuideHelpLink section="sketchToBody" iconSize={15} />
      </div>
      {positions?.length ? (
        <>
          <canvas ref={canvasRef} onDoubleClick={() => resetView.current?.()} />
          <button type="button" className="sketch-revolve-preview-reset" title={t("sketch.revolvePreviewReset")} aria-label={t("sketch.revolvePreviewReset")} onClick={() => resetView.current?.()}>
            <Scan size={16} />
          </button>
        </>
      ) : <div className="sketch-revolve-preview-empty">{t("sketch.revolvePreviewEmpty")}</div>}
    </aside>
  );
}
