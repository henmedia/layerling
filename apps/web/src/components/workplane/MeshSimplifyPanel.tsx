"use client";

import { useEffect, useId, useMemo, useRef, useState } from "react";
import * as THREE from "three";
import { installSafariBufferUploads } from "@/lib/safariBufferUploads";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { disposeOrbitControls } from "@/components/workplane/viewportScene";
import { cameraButtonsFor, guardOrbitCameraDrags, installDragZoom, leftButtonCameraAction, slicerLeftTurn } from "@/lib/cameraMouseButtons";
import { AlertTriangle, Check, LoaderCircle, X } from "lucide-react";
import { GuideHelpLink } from "@/components/GuideHelpLink";
import { StepButton } from "@/components/workplane/StepButton";
import { useSimpleMode } from "@/lib/useSimpleMode";
import { STEP_LIMIT_EPS, useStepHold } from "@/lib/useStepHold";
import { stepButtonBaseStep, wheelNextValue } from "@/lib/wheelValueStep";
import { numberLocale, t } from "@/lib/i18n";
import { settingHintProps } from "@/lib/settingHelpCard";
import { parseMeasurementInput } from "@/lib/measurementUnits";
import { escapeWasHandled, markEscapeHandled } from "@/lib/escapeHandled";
import { editorKeysHeld, isNonTextControl, isTypingTarget, spaceMouseHeld } from "@/lib/editorKeyTargets";
import { createNavlibCameraModel } from "@/lib/navlibCamera";
import { registerSpaceMouseDriverView, spaceMouseDriverMotion } from "@/lib/spaceMouseConnection";
import { forgetSimplifySourceOffThread, simplifyKeptSourceOffThread } from "@/lib/geometryWorker";
import { isProgramLoadError } from "@/lib/programLoadError";
import { simplifyStoppedShort, type SimplifiedMesh } from "@/lib/meshSimplify";
import { displayShapeName } from "@/lib/shapeCatalog";
import { bodyLocked } from "@/lib/shapeLock";
import { useLanguage } from "@/lib/useLanguage";
import { useMovablePanel, type MovablePanelOptions } from "@/lib/useMovablePanel";
import { meshSimplifySourcePositions, simplifyPreviewPose } from "@/lib/simplifiedMeshShape";
import { preservesEdgeTreatmentSize, shapeDepth, shapeWidth } from "@/lib/workplaneShapes";
import type { MouseScheme, WorkplaneShape } from "@/types/layerling";

type CompareState = {
  renderer: THREE.WebGLRenderer;
  scene: THREE.Scene;
  camera: THREE.PerspectiveCamera;
  controls: OrbitControls;
  sides: [THREE.Group, THREE.Group];
  solid: THREE.MeshStandardMaterial;
  wire: THREE.MeshBasicMaterial;
  needsRender: boolean;
};

const MIN_KEEP_PERCENT = 1;
const MAX_KEEP_PERCENT = 99;
const KEEP_EDGES_KEY = "layerling.editor.simplifyKeepEdges";
/** Above this many triangles the panel opens without the lines of the mesh; the box still shows them. */
const WIRE_FROM_START_TRIANGLES = 250_000;

/** "Keep edges and holes" is on until it is switched off once; then it stays off for the next mesh too. */
function storedKeepEdges() {
  try {
    return window.localStorage.getItem(KEEP_EDGES_KEY) !== "false";
  } catch {
    return true;
  }
}

// Docked, the panel stretches between the toolbar, the inspector and the
// bottom bar; moved, it floats at the size it had and lets the window's lower
// edge clip it like the other tool panels.
const COMPARE_PANEL: MovablePanelOptions = {
  floatingStyle: { right: "auto", bottom: "auto" },
  area: (panel) => panel.ownerDocument.querySelector<HTMLElement>(".workplane-stage"),
};

function setSideGeometry(side: THREE.Group, positions: ArrayLike<number> | null) {
  side.children.forEach((child) => {
    if (child instanceof THREE.Mesh) child.geometry.dispose();
  });
  const geometry = new THREE.BufferGeometry();
  if (positions) geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  side.children.forEach((child) => {
    if (child instanceof THREE.Mesh) child.geometry = geometry;
  });
  return geometry;
}

/**
 * Fewer triangles for an imported mesh, judged before it is taken.
 *
 * The panel lies over the workplane and shows the mesh as it is next to what
 * the chosen target would leave of it. Both halves are drawn by one renderer
 * with one camera, each into its own half of the canvas - so turning or
 * zooming one turns and zooms the other, with nothing to keep in step. The
 * triangles are shaded flat and can be outlined, because the facets are
 * exactly what there is to compare. Nothing changes until "Simplify".
 *
 * The mouse works as on the workplane: the right button turns, the middle one
 * (or Ctrl/Cmd with the left) moves, the wheel zooms. While the panel is open a
 * 3D mouse through 3DxWare turns its camera, both halves at once, instead of the
 * workplane's.
 */
export function MeshSimplifyPanel({
  shape,
  fitTriangles,
  mouseScheme,
  showFieldStepButtons = false,
  onApply,
  onCancel,
}: {
  shape: WorkplaneShape;
  /** The count another tool takes at most: the panel starts there instead of at half, when half is still too many. */
  fitTriangles?: number;
  mouseScheme?: MouseScheme;
  showFieldStepButtons?: boolean;
  /** Takes the simplified triangle soup, in the frame of meshSimplifySourcePositions, and whether its edges were kept. Called off (`signal`), it changes nothing. */
  onApply: (positions: number[], keepEdges: boolean, signal: AbortSignal) => Promise<void> | void;
  onCancel: () => void;
}) {
  useLanguage();
  const simple = useSimpleMode();
  const showStepButtons = simple || showFieldStepButtons;
  const percentInputId = useId();
  const percentInputRef = useRef<HTMLInputElement>(null);
  const mesh = shape.importedMesh;
  // A body whose fillets kept their size while it was resized is simplified as it stands (Antigravity round 28): its
  // stored mesh, stretched evenly, would come out with oval fillets and bores. Kept while the body stays that size.
  const asStanding = Boolean(mesh) && preservesEdgeTreatmentSize(shape);
  const standingWidth = shapeWidth(shape);
  const standingDepth = shapeDepth(shape);
  const positions = useMemo(
    () => (asStanding ? meshSimplifySourcePositions(shape) : mesh?.positions),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [asStanding, mesh, standingWidth, standingDepth, shape.height],
  );
  const sourceTriangles = Math.floor((positions?.length ?? 0) / 9);
  // One hundredth of a mesh of more than 300,000 triangles is still more than Cut out and Offset take: opened from there, the panel goes as low as that.
  const minTarget = Math.max(4, Math.min(Math.ceil(sourceTriangles * MIN_KEEP_PERCENT / 100), fitTriangles ?? Infinity));
  const maxTarget = Math.max(minTarget, Math.floor(sourceTriangles * MAX_KEEP_PERCENT / 100));
  const clampTarget = (value: number) => Math.min(maxTarget, Math.max(minTarget, Math.round(value)));

  const startTarget = () => clampTarget(Math.min(sourceTriangles / 2, fitTriangles ?? Infinity));

  const mouseSchemeRef = useRef(mouseScheme);
  mouseSchemeRef.current = mouseScheme;
  const stageRef = useRef<HTMLDivElement | null>(null);
  const stateRef = useRef<CompareState | null>(null);
  const movable = useMovablePanel<HTMLDivElement>("layerling.editor.meshComparePosition", COMPARE_PANEL);
  // The size the stylesheet gives the docked panel; a floating panel keeps it.
  const [dockedSize, setDockedSize] = useState<{ width: number; height: number } | null>(null);
  const [target, setTarget] = useState(startTarget);
  const [targetDraft, setTargetDraft] = useState<string | null>(null);
  const [percentDraft, setPercentDraft] = useState<string | null>(null);
  const [result, setResult] = useState<SimplifiedMesh | null>(null);
  const [busy, setBusy] = useState(true);
  // The last count asked for could not be worked out: the panel says so instead of working on forever (#2163).
  const [failed, setFailed] = useState(false);
  const [loadFailed, setLoadFailed] = useState(false);
  // The lines of a large mesh take a list of six numbers per triangle from the view (48 MB and as much graphics memory
  // for two million triangles) and blur into grey anyway: they start switched off there.
  // Apply at work: carrying the paint over can take seconds. Cancel, a body changed meanwhile and leaving call it off.
  const [applying, setApplying] = useState(false);
  const applyRef = useRef<AbortController | null>(null);
  useEffect(() => () => {
    applyRef.current?.abort();
    applyRef.current = null;
    setApplying(false);
  }, [shape]);
  const apply = async (simplified: number[]) => {
    if (applyRef.current) return;
    const controller = new AbortController();
    applyRef.current = controller;
    setApplying(true);
    try {
      await onApply(simplified, keepEdges, controller.signal);
    } finally {
      if (applyRef.current === controller) {
        applyRef.current = null;
        setApplying(false);
      }
    }
  };
  const [showTriangles, setShowTriangles] = useState(() => sourceTriangles <= WIRE_FROM_START_TRIANGLES);
  // The worker keeps the mesh between two counts; it lets it go with the panel.
  useEffect(() => forgetSimplifySourceOffThread, []);
  const [keepEdges, setKeepEdges] = useState(storedKeepEdges);
  // The panel leaves the settings panel free, so the body's name and size stay in view.
  const [rightInset, setRightInset] = useState(16);
  const percent = sourceTriangles > 0 ? target / sourceTriangles * 100 : 0;
  const minPercent = sourceTriangles > 0 ? minTarget / sourceTriangles * 100 : MIN_KEEP_PERCENT;
  const subPercent = minPercent < MIN_KEEP_PERCENT;
  const sliderMin = subPercent ? Math.floor(minPercent * 10) / 10 : MIN_KEEP_PERCENT;
  const sliderValue = target <= minTarget ? sliderMin : subPercent ? Math.round(percent * 10) / 10 : Math.round(percent);
  const percentLabel = percent < 1 ? `${Number(percent.toFixed(percent < 0.1 ? 2 : 1))} %` : `${Math.round(percent)} %`;

  // A mesh that changed under the panel (applied, undone) starts over at half of what it has now.
  useEffect(() => {
    setTarget(startTarget());
    setTargetDraft(null);
    setPercentDraft(null);
    setResult(null);
    // startTarget only depends on sourceTriangles and on the count it was opened with.
  }, [positions, sourceTriangles]);

  useEffect(() => {
    if (!positions) return;
    let stale = false;
    // A value that is no longer wanted is called off in the worker too (lib/geometryWorker.ts).
    const controller = new AbortController();
    setBusy(true);
    setFailed(false);
    setLoadFailed(false);
    // The slider reports every step of a drag; only where it rests is worked out.
    const timer = window.setTimeout(() => {
      simplifyKeptSourceOffThread(positions, target, controller.signal, { keepEdges })
        .then((next) => {
          if (stale) return;
          setResult(next);
          setBusy(false);
        })
        .catch((error: unknown) => {
          if (stale) return;
          setResult(null);
          setBusy(false);
          setFailed(true);
          setLoadFailed(isProgramLoadError(error));
        });
    }, 180);
    return () => {
      stale = true;
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [keepEdges, positions, target]);

  useEffect(() => {
    const measure = () => {
      const inspector = document.querySelector(".shape-inspector")?.getBoundingClientRect();
      setRightInset(inspector && inspector.width > 0 ? Math.max(16, window.innerWidth - inspector.left + 12) : 16);
    };
    measure();
    window.addEventListener("resize", measure);
    return () => window.removeEventListener("resize", measure);
  }, []);

  useEffect(() => {
    const panel = movable.panelRef.current;
    if (!panel || movable.moved) return;
    const observer = new ResizeObserver(() => {
      if (panel.offsetWidth > 0 && panel.offsetHeight > 0) setDockedSize({ width: panel.offsetWidth, height: panel.offsetHeight });
    });
    observer.observe(panel);
    return () => observer.disconnect();
  }, [movable.moved, movable.panelRef]);

  useEffect(() => {
    // On the document, after React's handlers (the fields keep their Esc) and ahead of the editor's listener on the
    // window, which would otherwise take the body's selection away with the same key (round 24). A dialog open above
    // the panel has the key for itself, as it has every key from the editor.
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== "Escape" || event.isComposing || event.defaultPrevented || escapeWasHandled(event) || editorKeysHeld() || (isTypingTarget(event.target) && !isNonTextControl(event.target))) return;
      markEscapeHandled(event);
      onCancel();
    };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [onCancel]);

  useEffect(() => {
    const stage = stageRef.current;
    if (!stage) return;
    // The canvas is made here, not by React: a context given up below cannot be
    // used again, and a remount (React's development double run among them)
    // must not inherit a canvas whose context is lost.
    const canvas = document.createElement("canvas");
    stage.prepend(canvas);
    installSafariBufferUploads();
    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
    } catch {
      canvas.remove();
      return;
    }
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setScissorTest(true);
    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(35, 1, 0.1, 10000);
    // The light travels with the camera, so no side of the body is ever in the dark.
    const light = new THREE.DirectionalLight(0xffffff, 2.2);
    light.position.set(0.4, 0.7, 1);
    camera.add(light);
    scene.add(camera, new THREE.AmbientLight(0xffffff, 0.9));

    const solid = new THREE.MeshStandardMaterial({
      flatShading: true,
      side: THREE.DoubleSide,
      roughness: 0.75,
      polygonOffset: true,
      polygonOffsetFactor: 1,
      polygonOffsetUnits: 1,
    });
    const wire = new THREE.MeshBasicMaterial({ color: 0x000000, wireframe: true, transparent: true, opacity: 0.16 });
    const side = () => {
      const group = new THREE.Group();
      const empty = new THREE.BufferGeometry();
      group.add(new THREE.Mesh(empty, solid), new THREE.Mesh(empty, wire));
      scene.add(group);
      return group;
    };
    const controls = new OrbitControls(camera, canvas);
    installDragZoom(controls);
    controls.enableDamping = false;
    // The same buttons as on the workplane, so a hand used to the editor needs no second habit here.
    controls.mouseButtons = { LEFT: null, ...cameraButtonsFor(mouseSchemeRef.current) };
    const onPointerDown = (event: PointerEvent) => {
      const scheme = mouseSchemeRef.current;
      controls.mouseButtons.LEFT = leftButtonCameraAction(event) ?? (slicerLeftTurn(scheme, event) ? THREE.MOUSE.ROTATE : null);
      Object.assign(controls.mouseButtons, cameraButtonsFor(scheme, event));
    };
    const resetButtons = () => {
      controls.mouseButtons.LEFT = null;
      Object.assign(controls.mouseButtons, cameraButtonsFor(mouseSchemeRef.current));
    };
    canvas.addEventListener("pointerdown", onPointerDown, { capture: true });
    const cameraDragGuard = guardOrbitCameraDrags(controls, canvas, { onReset: resetButtons });
    const state: CompareState = { renderer, scene, camera, controls, sides: [side(), side()], solid, wire, needsRender: true };
    stateRef.current = state;
    controls.addEventListener("change", () => { state.needsRender = true; });
    const uprightForMouseTurn = () => {
      const turning = (controls as unknown as { state: number }).state;
      if (camera.up.y < 0 && (turning === 0 || turning === 3 || turning === 6)) camera.up.set(0, 1, 0);
    };
    controls.addEventListener("start", uprightForMouseTurn);
    // three.js keeps a lost context and uploads everything again once it is back; the panel draws only on a change.
    const onContextRestored = () => { state.needsRender = true; };
    canvas.addEventListener("webglcontextrestored", onContextRestored);

    const resize = () => {
      const width = canvas.clientWidth;
      const height = canvas.clientHeight;
      if (width < 2 || height < 2) return;
      renderer.setSize(width, height, false);
      camera.aspect = width / 2 / height;
      camera.updateProjectionMatrix();
      state.needsRender = true;
    };
    const observer = new ResizeObserver(resize);
    observer.observe(canvas);
    resize();

    // The pointer counts in the half it is over, as each half is a view of its own.
    let pointer: { x: number; y: number } | null = null;
    const onPointerMove = (event: PointerEvent) => {
      const rect = canvas.getBoundingClientRect();
      const half = Math.max(1, rect.width / 2);
      const across = (event.clientX - rect.left) % half;
      pointer = { x: (across / half) * 2 - 1, y: 1 - ((event.clientY - rect.top) / Math.max(1, rect.height)) * 2 };
    };
    const onPointerLeave = () => { pointer = null; };
    canvas.addEventListener("pointermove", onPointerMove);
    canvas.addEventListener("pointerleave", onPointerLeave);
    const raycaster = new THREE.Raycaster();
    const unregisterSpaceMouse = registerSpaceMouseDriverView(createNavlibCameraModel({
      camera: () => camera,
      target: () => controls.target,
      held: () => document.visibilityState !== "visible" || spaceMouseHeld(),
      motion: spaceMouseDriverMotion,
      zoomRange: () => ({ min: controls.minZoom, max: controls.maxZoom }),
      minDistance: () => Math.max(controls.minDistance, camera.near * 2),
      modelBox: () => {
        const box = new THREE.Box3().setFromObject(state.sides[0]);
        return box.isEmpty() ? null : box;
      },
      selectionBox: () => null,
      hitTest: (origin, direction) => {
        raycaster.set(origin, direction);
        return raycaster.intersectObject(state.sides[0], true)[0]?.point ?? null;
      },
      pointer: () => pointer,
      changed: () => { state.needsRender = true; },
      showPivot: () => undefined,
      moving: () => { state.needsRender = true; },
    }));

    let frame = 0;
    const draw = () => {
      frame = window.requestAnimationFrame(draw);
      if (!state.needsRender) return;
      state.needsRender = false;
      const height = canvas.clientHeight;
      const half = canvas.clientWidth / 2;
      state.sides.forEach((_group, index) => {
        state.sides[0].visible = index === 0;
        state.sides[1].visible = index === 1;
        renderer.setViewport(index * half, 0, half, height);
        renderer.setScissor(index * half, 0, half, height);
        renderer.render(scene, camera);
      });
    };
    draw();

    return () => {
      window.cancelAnimationFrame(frame);
      unregisterSpaceMouse();
      canvas.removeEventListener("pointermove", onPointerMove);
      canvas.removeEventListener("pointerleave", onPointerLeave);
      observer.disconnect();
      canvas.removeEventListener("pointerdown", onPointerDown, { capture: true });
      cameraDragGuard.dispose();
      canvas.removeEventListener("webglcontextrestored", onContextRestored);
      controls.removeEventListener("start", uprightForMouseTurn);
      disposeOrbitControls(controls);
      state.sides.forEach((group) => setSideGeometry(group, null).dispose());
      solid.dispose();
      wire.dispose();
      renderer.dispose();
      // Browsers keep only a handful of WebGL contexts; giving this one up
      // right away means opening the panel again and again never runs out.
      renderer.forceContextLoss();
      canvas.remove();
      stateRef.current = null;
    };
  }, []);

  const scale = useMemo<[number, number, number]>(() => mesh && !asStanding ? [
    shapeWidth(shape) / Math.max(0.001, mesh.baseWidth),
    shape.height / Math.max(0.001, mesh.baseHeight),
    shapeDepth(shape) / Math.max(0.001, mesh.baseDepth),
  ] : [1, 1, 1], [asStanding, mesh, shape.width, shape.depth, shape.height, shape.size]);

  const { rotation, rotationX, rotationZ, mirrorX, mirrorY, mirrorZ } = shape;

  // The mesh as it is: also what the camera is set up for, once per mesh.
  useEffect(() => {
    const state = stateRef.current;
    if (!state || !positions) return;
    const geometry = setSideGeometry(state.sides[0], positions);
    geometry.computeBoundingBox();
    const box = geometry.boundingBox ?? new THREE.Box3();
    const stretch = new THREE.Vector3(...scale);
    const radius = Math.max(0.5, box.getSize(new THREE.Vector3()).multiply(stretch).length() / 2);
    const verticalFov = THREE.MathUtils.degToRad(state.camera.fov);
    const horizontalFov = 2 * Math.atan(Math.tan(verticalFov / 2) * state.camera.aspect);
    const distance = radius / Math.sin(Math.min(verticalFov, horizontalFov) / 2) * 1.05;
    state.camera.position.set(0.55, 0.5, 0.67).normalize().multiplyScalar(distance);
    state.camera.near = distance / 200;
    state.camera.far = distance * 20;
    state.camera.updateProjectionMatrix();
    state.controls.target.set(0, 0, 0);
    state.controls.update();
    state.needsRender = true;
  }, [positions, scale]);

  // Both halves lie as the body does on the workplane. Apart from the camera: turning or mirroring the body while the
  // panel is open leaves the view as it was set.
  useEffect(() => {
    const state = stateRef.current;
    if (!state || !positions) return;
    const source = state.sides[0].children[0];
    const box = (source instanceof THREE.Mesh ? source.geometry.boundingBox : null) ?? new THREE.Box3();
    const pose = simplifyPreviewPose({ rotation, rotationX, rotationZ, mirrorX, mirrorY, mirrorZ }, scale, box.getCenter(new THREE.Vector3()));
    state.sides.forEach((group) => {
      group.scale.copy(pose.scale);
      group.quaternion.copy(pose.quaternion);
      group.position.copy(pose.position);
    });
    state.needsRender = true;
  }, [positions, scale, rotation, rotationX, rotationZ, mirrorX, mirrorY, mirrorZ]);

  useEffect(() => {
    const state = stateRef.current;
    if (!state) return;
    setSideGeometry(state.sides[1], result?.positions ?? null);
    state.needsRender = true;
  }, [result]);

  useEffect(() => {
    const state = stateRef.current;
    if (!state) return;
    state.solid.color.set(shape.color);
    state.wire.visible = showTriangles;
    state.needsRender = true;
  }, [shape.color, showTriangles]);

  const locale = numberLocale();
  const count = (triangles: number) => triangles.toLocaleString(locale);
  const reduces = Boolean(result && result.triangleCount < sourceTriangles);
  // The count is a target: kept edges or the mesh's holes and walls can stop the simplifier well above it,
  // and the result then looks the same whatever is asked for, so the panel says why (#1335).
  const stoppedShort = Boolean(!busy && result && simplifyStoppedShort(result.triangleCount, target));
  // A cut or merge keeps its parts for "Edit group"; the simplified mesh cannot, and should say so beforehand.
  const dissolvesGroup = Boolean(shape.groupedShapes?.length);
  // A field left empty keeps the count it had; Number("") would be 0 and drop the target to the least (#2163).
  // Escape drops what was typed: the blur it ends with must not take the draft after all (Antigravity round 32).
  const draftCancelledRef = useRef(false);
  const commitTargetDraft = () => {
    if (draftCancelledRef.current) {
      draftCancelledRef.current = false;
      setTargetDraft(null);
      return;
    }
    const parsed = parseMeasurementInput(targetDraft ?? "");
    if (targetDraft?.trim() && Number.isFinite(parsed)) setTarget(clampTarget(parsed));
    setTargetDraft(null);
  };
  const commitPercentDraft = () => {
    if (draftCancelledRef.current) {
      draftCancelledRef.current = false;
      setPercentDraft(null);
      return;
    }
    const parsed = parseMeasurementInput(percentDraft ?? "");
    if (percentDraft?.trim() && Number.isFinite(parsed)) setTarget(clampTarget(sourceTriangles * parsed / 100));
    setPercentDraft(null);
  };
  const percentStep = subPercent ? 0.1 : 1;
  const readPercentStepStart = () => {
    if (applying || sourceTriangles <= 0) return { ok: false as const, value: Number.NaN, canDecrease: false, canIncrease: false };
    let current = percent;
    if (percentDraft !== null) {
      const parsed = parseMeasurementInput(percentDraft);
      if (Number.isFinite(parsed)) current = parsed;
    }
    if (!Number.isFinite(current)) return { ok: false as const, value: Number.NaN, canDecrease: false, canIncrease: false };
    return {
      ok: true as const,
      value: current,
      canDecrease: target > minTarget && current > minPercent + STEP_LIMIT_EPS,
      canIncrease: target < maxTarget && current < MAX_KEEP_PERCENT - STEP_LIMIT_EPS,
    };
  };
  const percentStepState = showStepButtons ? readPercentStepStart() : null;
  const percentStepHold = useStepHold({
    enabled: showStepButtons,
    disabled: applying,
    value: percent,
    containerSelector: ".mesh-compare-field",
    inputRef: percentInputRef,
    readStart: readPercentStepStart,
    perform: (direction, modifiers, from) => {
      if (applying || sourceTriangles <= 0 || !Number.isFinite(from)) return null;
      const base = stepButtonBaseStep({
        isLength: false,
        min: sliderMin,
        max: MAX_KEEP_PERCENT,
        controlStep: percentStep,
        explicitStep: percentStep,
        unit: "%",
      });
      const currentTarget = clampTarget(sourceTriangles * from / 100);
      let nextPercent = Math.min(MAX_KEEP_PERCENT, Math.max(minPercent, wheelNextValue(from, direction, base, modifiers)));
      let nextTarget = clampTarget(sourceTriangles * nextPercent / 100);
      if (nextTarget === currentTarget) {
        const nudged = clampTarget(currentTarget + direction);
        if (nudged !== currentTarget) {
          nextTarget = nudged;
          nextPercent = Math.min(MAX_KEEP_PERCENT, Math.max(minPercent, (nextTarget / sourceTriangles) * 100));
        }
      }
      setTarget(nextTarget);
      if (percentDraft !== null) setPercentDraft(String(Math.round(nextPercent * 10) / 10));
      const atLimit = direction < 0 ? nextTarget <= minTarget || nextPercent <= minPercent + STEP_LIMIT_EPS : nextTarget >= maxTarget || nextPercent >= MAX_KEEP_PERCENT - STEP_LIMIT_EPS;
      return { nextDisplay: nextPercent, nextModel: nextPercent, atLimit };
    },
  });
  const blurOnEnter = (event: React.KeyboardEvent<HTMLInputElement>) => {
    if (event.nativeEvent.isComposing || event.keyCode === 229) return;
    if (event.key === "Enter") event.currentTarget.blur();
    // Escape belongs to the field while one is being typed into; marked, so the panel's listener on the document leaves it.
    // It puts the value back and leaves the field, so the next Escape closes the panel and keys reach the view again.
    if (event.key === "Escape") markEscapeHandled(event.nativeEvent);
    if (event.key === "Escape") {
      event.preventDefault();
      setTargetDraft(null);
      setPercentDraft(null);
      draftCancelledRef.current = true;
      event.currentTarget.blur();
      draftCancelledRef.current = false;
    }
    event.stopPropagation();
  };

  return (
    <div
      ref={movable.panelRef}
      className={`mesh-compare ${movable.moved ? "floating" : ""} ${movable.dragging ? "moving" : ""}`}
      role="dialog"
      aria-label={t("simplify.title")}
      data-help-panel={t("simplify.title")}
      style={movable.moved ? { ...movable.style, width: dockedSize?.width, height: dockedSize?.height } : { right: rightInset }}
    >
      <div className="mesh-compare-header movable" title={t("panel.moveHint")} {...movable.handleProps}>
        <div>
          <strong>{t("simplify.title")}</strong>
          <span>{displayShapeName(shape)}</span>
        </div>
        <label className="mesh-compare-check" onPointerDown={(event) => event.stopPropagation()}>
          <input type="checkbox" checked={showTriangles} onChange={(event) => setShowTriangles(event.currentTarget.checked)} />
          <span {...settingHintProps(t("simplify.showTriangles"), t("simplify.showTrianglesHint"))}>{t("simplify.showTriangles")}</span>
        </label>
        <GuideHelpLink section="simplifyMesh" />
        <button type="button" className="mesh-compare-close" aria-label={t("common.cancel")} title={t("common.cancel")} onClick={onCancel}>
          <X size={18} strokeWidth={2.5} />
        </button>
      </div>
      <div className="mesh-compare-stage" ref={stageRef}>
        <span className="mesh-compare-label before">{t("simplify.before", { count: count(sourceTriangles) })}</span>
        <span className={`mesh-compare-label after ${busy ? "busy" : ""}`}>
          {result ? t("simplify.after", { count: count(result.triangleCount) }) : t(failed ? "simplify.failed" : "simplify.working")}
        </span>
        <span className="mesh-compare-divider" aria-hidden="true" />
        <span className="mesh-compare-hint">{t("simplify.hint")}</span>
      </div>
      <div className="mesh-compare-footer">
        {dissolvesGroup ? (
          <p className="mesh-compare-warning" role="status">
            <AlertTriangle size={17} strokeWidth={2.4} aria-hidden="true" />
            <span>{t("simplify.groupNote")}</span>
          </p>
        ) : null}
        {failed ? (
          <p className="mesh-compare-warning" role="alert">
            <AlertTriangle size={17} strokeWidth={2.4} aria-hidden="true" />
            <span>{t(loadFailed ? "error.programPartLoadFailed" : "simplify.failedHint")}</span>
          </p>
        ) : null}
        {stoppedShort && result ? (
          <p className="mesh-compare-warning" role="status">
            <AlertTriangle size={17} strokeWidth={2.4} aria-hidden="true" />
            <span>{t(keepEdges ? "simplify.stoppedEdges" : "simplify.stoppedShape", { count: count(result.triangleCount) })}</span>
          </p>
        ) : null}
        <label className="mesh-compare-check keep-edges" title={t("simplify.keepEdgesHint")}>
          <input
            type="checkbox"
            checked={keepEdges}
            disabled={applying}
            onChange={(event) => {
              const next = event.currentTarget.checked;
              setKeepEdges(next);
              try {
                window.localStorage.setItem(KEEP_EDGES_KEY, String(next));
              } catch {
                // A browser that keeps nothing still simplifies; the box starts ticked next time.
              }
            }}
          />
          <span {...settingHintProps(t("simplify.keepEdges"), t("simplify.keepEdgesHint"))}>{t("simplify.keepEdges")}</span>
        </label>
        <label className="mesh-compare-slider">
          <span {...settingHintProps(t("simplify.keep"), t("simplify.keepHint"))}>{t("simplify.keep")}</span>
          <input
            type="range"
            min={sliderMin}
            max={MAX_KEEP_PERCENT}
            step={subPercent ? 0.1 : 1}
            value={sliderValue}
            disabled={applying}
            aria-valuetext={percentLabel}
            aria-description={t("simplify.keepHint")}
            onChange={(event) => setTarget(clampTarget(sourceTriangles * Number(event.currentTarget.value) / 100))}
          />
        </label>
        <label className="mesh-compare-field percent" htmlFor={percentInputId}>
          {(() => {
            const percentField = (
              <span className="mesh-compare-field-box">
                <input
                  id={percentInputId}
                  ref={percentInputRef}
                  type="text"
                  inputMode="decimal"
                  aria-label={t("simplify.keepPercent")}
                  aria-description={t("simplify.keepHint")}
                  disabled={applying}
                  value={percentDraft ?? String(Math.round(percent * 10) / 10)}
                  onChange={(event) => setPercentDraft(event.currentTarget.value)}
                  onBlur={commitPercentDraft}
                  onKeyDown={blurOnEnter}
                />
                <span>%</span>
              </span>
            );
            return showStepButtons ? (
              <span className="range-value-stepper">
                <StepButton direction={-1} label={t("simplify.keep")} disabled={!percentStepState?.canDecrease} handlers={percentStepHold.buttonHandlers(-1)} />
                {percentField}
                <StepButton direction={1} label={t("simplify.keep")} disabled={!percentStepState?.canIncrease} handlers={percentStepHold.buttonHandlers(1)} />
              </span>
            ) : percentField;
          })()}
        </label>
        <label className="mesh-compare-field triangles">
          <input
            type="text"
            inputMode="numeric"
            data-wheel-step="100"
            aria-label={t("simplify.targetTriangles")}
            disabled={applying}
            value={targetDraft ?? String(target)}
            onChange={(event) => setTargetDraft(event.currentTarget.value)}
            onBlur={commitTargetDraft}
            onKeyDown={blurOnEnter}
          />
          <span>{t("simplify.triangles")}</span>
        </label>
        <div className="mesh-compare-actions">
          <button type="button" className="secondary" onClick={onCancel}>{t("common.cancel")}</button>
          <button type="button" className="primary" disabled={busy || applying || !result || !reduces || bodyLocked(shape)} onClick={() => result && void apply(result.positions)}>
            {busy || applying ? <LoaderCircle className="edge-modifier-spinner" size={17} /> : <Check size={17} />}
            {t("simplify.apply")}
          </button>
        </div>
      </div>
    </div>
  );
}
