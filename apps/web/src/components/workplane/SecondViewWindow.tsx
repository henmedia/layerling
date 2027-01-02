"use client";

import * as THREE from "three";
import { pressedKey } from "@/lib/keyPressed";
import { installSafariBufferUploads } from "@/lib/safariBufferUploads";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { useCallback, useEffect, useRef, useState, type RefObject } from "react";
import { createPortal } from "react-dom";
import {
  cameraMaxDistanceOf,
  cameraSceneSpanOf,
  fitCameraDepthRange,
  frameBounds,
  keepCameraSound,
  reportSoundMovesOnly,
  orthographicZoomRange,
  resetCamera,
  selectionBounds,
  setCameraToViewFace,
  stepCameraTurn,
  syncViewCube,
  toggleCameraProjection,
  updateCameraViewport,
  zoomCameraBy,
  type CameraRig,
} from "@/components/workplane/cameraRig";
import { saveViewInSlot, showViewInSlot } from "@/components/workplane/cameraViews";
import { disposeCutPreviewResources, renderFrame } from "@/components/workplane/renderFrame";
import { releaseDisposeListeners, trackDisposeListeners } from "@/components/workplane/rendererListeners";
import { disposeOrbitControls, viewPixelRatioFor } from "@/components/workplane/viewportScene";
import { applyViewCentre } from "@/components/workplane/viewCentre";
import { SecondViewCameraBar } from "@/components/workplane/SecondViewCameraBar";
import { ViewCube } from "@/components/workplane/ViewCube";
import { RENDER_LAYER_HELPERS, type ThreeState } from "@/components/workplane/ViewportOverlays";
import { cameraButtonsFor, guardOrbitCameraDrags, installDragZoom, leftButtonCameraAction, slicerLeftTurn } from "@/lib/cameraMouseButtons";
import { t } from "@/lib/i18n";
import { useLanguage } from "@/lib/useLanguage";
import { placementOf, writeSecondViewPlacement } from "@/lib/secondViewPlacement";
import { localStorageOrNull, viewPageReady } from "@/components/workplane/secondViewWindowSupport";
import { orbitViewBy, panViewBy, viewArrowStep } from "@/lib/viewArrowKeys";
import { savedViewForKey } from "@/lib/designView";
import { viewFaceForKey } from "@/lib/viewCubeDrag";
import { ZOOM_STEP_IN, ZOOM_STEP_OUT } from "@/lib/workplaneSettings";
import { timedCameraDamping } from "@/lib/cameraInertia";
import { onTheWorkplane, suppressHoverHints } from "@/lib/hoverHints";
import { holdPageZoom } from "@/lib/holdPageZoom";

/**
 * A second view of the design in a window of its own: the same scene, seen through a camera of
 * its own. The window holds no copy of the design; it draws the 3D view's scene with its own
 * renderer, so whatever changes there shows here on the next frame. In the window the mouse and
 * the view keys turn its camera only; the design is edited in the main window.
 */

/** The OrbitControls settings the second view keeps in sync with the 3D view while open. */
const LIVE_CONTROL_SETTINGS = [
  "enableDamping",
  "rotateSpeed",
  "zoomSpeed",
  "panSpeed",
  "screenSpacePanning",
  "zoomToCursor",
] as const;

/** Copies live camera-control settings and mouse-scheme buttons from the main 3D view to the second view. */
export function syncSecondViewControlSettings(
  controls: Pick<OrbitControls, (typeof LIVE_CONTROL_SETTINGS)[number] | "mouseButtons">,
  main: Pick<ThreeState, "controls" | "mouseScheme">,
) {
  const target = controls as unknown as Record<string, unknown>;
  const source = main.controls as unknown as Record<string, unknown>;
  for (const name of LIVE_CONTROL_SETTINGS) {
    if (target[name] !== source[name]) target[name] = source[name];
  }
  const buttons = cameraButtonsFor(main.mouseScheme);
  if (controls.mouseButtons.MIDDLE !== buttons.MIDDLE) controls.mouseButtons.MIDDLE = buttons.MIDDLE;
  if (controls.mouseButtons.RIGHT !== buttons.RIGHT) controls.mouseButtons.RIGHT = buttons.RIGHT;
}

/** What the left button does on pointerdown in the second view, following the active mouse scheme. */
export function secondViewLeftButtonAction(
  scheme: ThreeState["mouseScheme"],
  event: Pick<PointerEvent, "button" | "pointerType" | "shiftKey" | "altKey" | "ctrlKey" | "metaKey">,
  mac?: boolean,
): THREE.MOUSE | null {
  return leftButtonCameraAction(event, mac) ?? (slicerLeftTurn(scheme, event) ? THREE.MOUSE.ROTATE : null);
}

/** Pending close timers keyed by popup Window, so a rapid unmount+remount reusing the same window cancels the old close. */
const pendingCloseTimers = new WeakMap<Window, number>();

type SecondViewWindowProps = {
  popup: Window;
  /** Off takes the browser's hover hints away in this window as well (Discussion #2400). */
  showHoverHints?: boolean;
  /** Hover hints off only over the view itself (Discussion #2459). */
  hoverHintsOffOnWorkplaneOnly?: boolean;
  /** The 3D view whose scene the window draws. */
  threeRef: RefObject<ThreeState | null>;
  /** The design, whose four saved views (7, 8, 9, 0) this window shares with the 3D view. */
  projectId: string | null | undefined;
  /** The main window's selection, which F frames here too. */
  getSelectedIds: () => readonly string[];
  /** The window was closed by the user, or went away with a reload. */
  onClosed: () => void;
};

export function SecondViewWindow({ popup, showHoverHints = true, hoverHintsOffOnWorkplaneOnly = false, threeRef, projectId, getSelectedIds, onClosed }: SecondViewWindowProps) {
  const language = useLanguage();
  const [container, setContainer] = useState<HTMLElement | null>(null);
  const hostRef = useRef<HTMLDivElement | null>(null);
  const cubeRef = useRef<HTMLDivElement | null>(null);
  const rigRef = useRef<CameraRig | null>(null);
  const onClosedRef = useRef(onClosed);
  onClosedRef.current = onClosed;
  const getSelectedIdsRef = useRef(getSelectedIds);
  getSelectedIdsRef.current = getSelectedIds;
  const projectIdRef = useRef(projectId);
  projectIdRef.current = projectId;
  // A message of this window's own (a view saved, an empty key): the editor's may be hidden behind it.
  const [notice, setNotice] = useState<string | null>(null);
  const noticeTimerRef = useRef(0);
  const showNotice = useCallback((message: string) => {
    setNotice(message);
    window.clearTimeout(noticeTimerRef.current);
    noticeTimerRef.current = window.setTimeout(() => setNotice(null), 2500);
  }, []);
  useEffect(() => () => window.clearTimeout(noticeTimerRef.current), []);
  // The container's own document: the window's page is replaced when /view.html has loaded.
  useEffect(
    () => (!container || showHoverHints ? undefined : suppressHoverHints(container.ownerDocument, hoverHintsOffOnWorkplaneOnly ? onTheWorkplane : undefined)),
    [container, showHoverHints, hoverHintsOffOnWorkplaneOnly],
  );
  // Ctrl/Cmd + wheel (and trackpad pinch) never zoom the second view popup page either (Discussion #2837).
  useEffect(() => (container ? holdPageZoom(popup) : undefined), [container, popup]);
  const getRig = useCallback(() => rigRef.current, []);
  const [orthographic, setOrthographic] = useState(false);
  // Shown or hidden in each window on its own: the plate is the 3D view's, so while this view draws
  // it takes this window's choice, and the 3D view's own after.
  const [workplaneHidden, setWorkplaneHidden] = useState(false);
  const workplaneHiddenRef = useRef(workplaneHidden);
  workplaneHiddenRef.current = workplaneHidden;

  /** Moves this window's camera, then turns the cube along and asks for a frame. */
  const moveCamera = useCallback((move: (rig: CameraRig) => void) => {
    const rig = rigRef.current;
    if (!rig) return;
    move(rig);
    setOrthographic(rig.camera instanceof THREE.OrthographicCamera);
    syncViewCube(rig, cubeRef.current);
    rig.needsRender = true;
  }, []);

  /** Frames the main window's selection; false when nothing is selected there. */
  const focusSelection = useCallback((rig: CameraRig) => {
    const state = threeRef.current;
    const bounds = state ? selectionBounds(state, getSelectedIdsRef.current()) : null;
    if (bounds) frameBounds(rig, bounds);
    return Boolean(bounds);
  }, [threeRef]);

  const toggleWorkplane = useCallback(() => {
    setWorkplaneHidden((hidden) => !hidden);
    if (rigRef.current) rigRef.current.needsRender = true;
  }, []);

  // Keep the popup window title in sync when the editor language changes while open.
  useEffect(() => {
    if (container) container.ownerDocument.title = t("secondView.title");
  }, [container, language]);

  // The window's page: the editor's styles and theme, and a place for the view.
  useEffect(() => {
    // React's development mode or a rapid close-and-reopen reuses the same popup window: cancel any pending close.
    const pendingClose = pendingCloseTimers.get(popup);
    if (pendingClose !== undefined) {
      window.clearTimeout(pendingClose);
      pendingCloseTimers.delete(popup);
    }
    const remember = () => {
      if (popup.closed) return;
      try {
        writeSecondViewPlacement(localStorageOrNull(), placementOf(popup));
      } catch {
        // Cross-origin popup: keep closing cleanly without storing placement.
      }
    };
    const closeWithEditor = () => {
      remember();
      popup.close();
    };
    // Registered immediately so an editor pagehide closes the popup even before /view.html finishes loading.
    window.addEventListener("pagehide", closeWithEditor);
    let takeDown = () => {};
    const setUp = () => {
      const doc = popup.document;
      // The page's own text goes, and so does the view of a window kept from before (the editor was reloaded).
      doc.head.replaceChildren();
      doc.body.replaceChildren();
      // Only now: the title is an element in the head, and clearing the head took it away.
      doc.title = t("secondView.title");
      const copyStyle = (node: Node) => {
        if (!(node instanceof HTMLStyleElement) && !(node instanceof HTMLLinkElement && node.rel === "stylesheet")) return;
        const copy = node.cloneNode(true) as HTMLElement;
        // Copied with the full address, as the editor's page resolved it.
        if (node instanceof HTMLLinkElement) copy.setAttribute("href", node.href);
        doc.head.appendChild(copy);
      };
      document.head.childNodes.forEach(copyStyle);
      const copyTheme = () => {
        const source = document.documentElement;
        const target = doc.documentElement;
        // An attribute taken away counts too: Medium is the toolbar size without one.
        for (const { name } of Array.from(target.attributes)) {
          if (!source.hasAttribute(name)) target.removeAttribute(name);
        }
        for (const { name, value } of Array.from(source.attributes)) {
          target.setAttribute(name, value);
        }
      };
      copyTheme();
      // Styles that arrive later (a part of the page loaded on demand) and a theme switch follow along.
      const styleObserver = new MutationObserver((records) => records.forEach((record) => record.addedNodes.forEach(copyStyle)));
      styleObserver.observe(document.head, { childList: true });
      const themeObserver = new MutationObserver(copyTheme);
      themeObserver.observe(document.documentElement, { attributes: true });

      const root = doc.createElement("div");
      root.className = "second-view-root";
      doc.body.appendChild(root);
      setContainer(root);

      // Its place and size are kept for next time: when it is resized, and before it closes.
      const closed = () => {
        remember();
        onClosedRef.current();
      };
      popup.addEventListener("pagehide", closed);
      popup.addEventListener("resize", remember);
      takeDown = () => {
        styleObserver.disconnect();
        themeObserver.disconnect();
        popup.removeEventListener("pagehide", closed);
        popup.removeEventListener("resize", remember);
      };
    };
    // A new window is still on its way to its page; the view is built once that has loaded.
    const waitTimer = window.setInterval(() => {
      if (popup.closed) {
        window.clearInterval(waitTimer);
        onClosedRef.current();
      } else if (viewPageReady(popup)) {
        window.clearInterval(waitTimer);
        setUp();
      }
    }, 30);
    return () => {
      window.clearInterval(waitTimer);
      window.removeEventListener("pagehide", closeWithEditor);
      takeDown();
      setContainer(null);
      const timer = window.setTimeout(() => {
        if (pendingCloseTimers.get(popup) === timer) pendingCloseTimers.delete(popup);
        remember();
        try {
          popup.close();
        } catch {
          // Popup already gone or inaccessible.
        }
      });
      pendingCloseTimers.set(popup, timer);
    };
  }, [popup]);

  // The camera, its controls and the frame loop, once the view's place is on the page.
  useEffect(() => {
    const host = hostRef.current;
    const main = threeRef.current;
    if (!container || !host || !main || popup.closed) return;

    const canvas = popup.document.createElement("canvas");
    installSafariBufferUploads();
    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: "high-performance", preserveDrawingBuffer: false, stencil: true });
    } catch {
      onClosedRef.current();
      return;
    }
    trackDisposeListeners(renderer);
    renderer.localClippingEnabled = true;
    renderer.outputColorSpace = main.renderer.outputColorSpace;
    renderer.shadowMap.type = main.renderer.shadowMap.type;
    host.appendChild(canvas);

    // It opens looking where the 3D view looks.
    // Nothing lies over this window, so the shift the main view has for its properties panel does not come along.
    const camera = main.camera.clone();
    applyViewCentre(camera, main.renderer.domElement.clientWidth, main.renderer.domElement.clientHeight, 0);
    // OrbitControls bakes `object.up` into its internal frame once at construction: build it upright even if the main
    // camera is upside down from 3DxWare, then restore the cloned up vector.
    const initialUp = camera.up.clone();
    camera.up.set(0, 1, 0);
    const controls = new OrbitControls(camera, canvas);
    camera.up.copy(initialUp);
    installDragZoom(controls);
    reportSoundMovesOnly(controls);
    controls.minDistance = main.controls.minDistance;
    controls.maxDistance = main.controls.maxDistance;
    controls.minPolarAngle = main.controls.minPolarAngle;
    controls.maxPolarAngle = main.controls.maxPolarAngle;
    controls.minZoom = main.controls.minZoom;
    controls.maxZoom = main.controls.maxZoom;
    controls.mouseButtons = { LEFT: null, ...cameraButtonsFor(main.mouseScheme) };
    syncSecondViewControlSettings(controls, main);
    controls.target.copy(main.controls.target);
    controls.update();
    const rig: CameraRig = { renderer, camera, controls, needsRender: true, focusReach: null, sceneSpan: main.sceneSpan };
    rigRef.current = rig;
    setOrthographic(camera instanceof THREE.OrthographicCamera);

    const requestRender = () => {
      rig.needsRender = true;
    };
    // Follow the main view's mouse scheme and Ctrl/Cmd left-drag (#654, #1013).
    const configureMouseButtons = (event: PointerEvent) => {
      const scheme = threeRef.current?.mouseScheme;
      controls.mouseButtons.LEFT = secondViewLeftButtonAction(scheme, event);
      Object.assign(controls.mouseButtons, cameraButtonsFor(scheme, event));
    };
    const resetMouseButtons = () => {
      controls.mouseButtons.LEFT = null;
      Object.assign(controls.mouseButtons, cameraButtonsFor(threeRef.current?.mouseScheme));
    };
    const preventContextMenu = (event: MouseEvent) => event.preventDefault();
    const resize = () => {
      const width = Math.max(1, host.clientWidth);
      const height = Math.max(1, host.clientHeight);
      const state = threeRef.current;
      if (state) {
        const popupPixelRatio = viewPixelRatioFor(state, popup.devicePixelRatio || 1);
        if (renderer.getPixelRatio() !== popupPixelRatio) renderer.setPixelRatio(popupPixelRatio);
      }
      renderer.setSize(width, height);
      updateCameraViewport(rig.camera, width, height);
      rig.needsRender = true;
    };
    // The view keys of the 3D view; there is nothing to move here, so the arrows always turn the view.
    const handleKeyDown = (event: KeyboardEvent) => {
      const arrow = viewArrowStep(event);
      if (arrow) {
        event.preventDefault();
        moveCamera((view) => {
          if (arrow.pan) panViewBy(view, ...arrow.pan);
          else orbitViewBy(view, ...arrow.orbit);
        });
        return;
      }
      if (event.ctrlKey || event.metaKey || event.altKey) return;
      // 7, 8, 9 and 0 bring back the design's saved views, Shift with them saves this window's view there.
      const savedView = savedViewForKey(event.key, event.code, event.shiftKey);
      if (savedView) {
        event.preventDefault();
        if (savedView.save) showNotice(saveViewInSlot(projectIdRef.current, rig, savedView.slot));
        else moveCamera((view) => {
          const empty = showViewInSlot(projectIdRef.current, view, savedView.slot);
          if (empty) showNotice(empty);
        });
        return;
      }
      const face = viewFaceForKey(event.key, event.code, event.shiftKey);
      const key = pressedKey(event);
      let move: ((view: CameraRig) => void) | null = null;
      if (face) {
        move = (view) => {
          setCameraToViewFace(view, face);
          // With Shift, frame the selection from the new side, as in the 3D view.
          if (event.shiftKey) focusSelection(view);
        };
      } else if (key === "f" && event.shiftKey) move = focusSelection;
      else if (key === "f") move = (view) => {
        if (!focusSelection(view)) resetCamera(view);
      };
      else if (event.key === "Home") move = resetCamera;
      else if (key === "o" && !event.shiftKey) move = toggleCameraProjection;
      else if (event.key === "+" || event.key === "=") move = (view) => zoomCameraBy(view, ZOOM_STEP_IN);
      else if (event.key === "-" || event.key === "_") move = (view) => zoomCameraBy(view, ZOOM_STEP_OUT);
      if (!move) return;
      event.preventDefault();
      moveCamera(move);
    };

    controls.addEventListener("change", requestRender);
    // Any camera input (drag, wheel, touch) takes over from a view cube turn that is still running.
    const cancelCameraTurn = () => { rig.cameraTurn = null; };
    controls.addEventListener("start", cancelCameraTurn);
    const uprightForMouseTurn = () => {
      const turning = (controls as unknown as { state: number }).state;
      if (rig.camera.up.y < 0 && (turning === 0 || turning === 3 || turning === 6)) rig.camera.up.set(0, 1, 0);
    };
    controls.addEventListener("start", uprightForMouseTurn);
    canvas.addEventListener("pointerdown", configureMouseButtons, { capture: true });
    const cameraDragGuard = guardOrbitCameraDrags(controls, canvas, { onReset: resetMouseButtons });
    canvas.addEventListener("contextmenu", preventContextMenu);
    // three.js keeps a lost context and uploads everything again once it is back; this view draws only on a change.
    canvas.addEventListener("webglcontextrestored", requestRender);
    // A window just opened may not have its size yet: the view follows its box, not the resize event.
    // The window's own observer, as the box is on its page.
    const resizeObserver = new (popup as Window & typeof globalThis).ResizeObserver(resize);
    resizeObserver.observe(host);
    popup.addEventListener("resize", resize);
    popup.addEventListener("keydown", handleKeyDown);
    resize();

    // A frame is drawn when this camera moved, or when the 3D view drew one: that is when the scene changed.
    let lastMainFrame = -1;
    let frameId = 0;
    let lastFrameAt = performance.now();
    const animate = () => {
      frameId = popup.requestAnimationFrame(animate);
      const state = threeRef.current;
      if (!state) return;
      syncSecondViewControlSettings(controls, state);
      const mainSpan = cameraSceneSpanOf(state);
      const mainMaxDistance = cameraMaxDistanceOf(state);
      rig.sceneSpan = mainSpan;
      if (controls.maxDistance !== mainMaxDistance) {
        controls.maxDistance = mainMaxDistance;
        if (rig.camera instanceof THREE.OrthographicCamera) {
          const range = orthographicZoomRange(rig.camera, mainMaxDistance);
          controls.minZoom = range.min;
          controls.maxZoom = range.max;
        }
      }
      const now = performance.now();
      const turning = stepCameraTurn(rig, now);
      controls.dampingFactor = timedCameraDamping(now - lastFrameAt);
      lastFrameAt = now;
      const moved = controls.update();
      if (!keepCameraSound(rig)) rig.needsRender = true;
      const mainFrame = state.renderer.info.render.frame;
      if (!turning && !moved && !rig.needsRender && mainFrame === lastMainFrame) return;
      lastMainFrame = mainFrame;
      rig.needsRender = false;
      renderer.shadowMap.enabled = state.renderer.shadowMap.enabled;
      // Its own screen's density, as the view's settings give it there (fast mode draws one pixel per point).
      const popupPixelRatio = viewPixelRatioFor(state, popup.devicePixelRatio || 1);
      if (renderer.getPixelRatio() !== popupPixelRatio) renderer.setPixelRatio(popupPixelRatio);
      // The layer view cuts the design off below the layer it shows, here as there (Antigravity round 25).
      renderer.clippingPlanes = state.renderer.clippingPlanes;
      // The handles and guides stand where the 3D view's camera needs them; this view shows the design.
      rig.camera.layers.mask = state.camera.layers.mask & ~(1 << RENDER_LAYER_HELPERS);
      fitCameraDepthRange(rig.camera, controls.target, mainSpan);
      rig.camera.updateMatrixWorld();
      syncViewCube(rig, cubeRef.current);
      const plateVisible = state.workplaneLayer.visible;
      // The 3D view's own switch puts the plates away on the layer's children; this view has a switch of its own and
      // decides alone, so the plates are shown or hidden here whatever the 3D view does (Discussion #2545).
      const plateChildren = state.workplaneLayer.children.map((child) => [child, child.visible] as const);
      // The layer stays on like in the 3D view: the plates go, a workplane on a face stays (it has its own eye there).
      state.workplaneLayer.visible = true;
      for (const [child] of plateChildren) if (child.userData.faceWorkplane !== true) child.visible = !workplaneHiddenRef.current;
      try {
        renderFrame({ renderer, scene: state.scene, camera: rig.camera, controls, shapeLayer: state.shapeLayer, shapeRecords: state.shapeRecords, sectionPlane: state.sectionPlane });
      } finally {
        state.workplaneLayer.visible = plateVisible;
        for (const [child, visible] of plateChildren) child.visible = visible;
      }
    };
    frameId = popup.requestAnimationFrame(animate);

    return () => {
      popup.cancelAnimationFrame(frameId);
      controls.removeEventListener("change", requestRender);
      controls.removeEventListener("start", cancelCameraTurn);
      controls.removeEventListener("start", uprightForMouseTurn);
      canvas.removeEventListener("pointerdown", configureMouseButtons, { capture: true });
      cameraDragGuard.dispose();
      canvas.removeEventListener("contextmenu", preventContextMenu);
      canvas.removeEventListener("webglcontextrestored", requestRender);
      resizeObserver.disconnect();
      popup.removeEventListener("resize", resize);
      popup.removeEventListener("keydown", handleKeyDown);
      disposeOrbitControls(controls);
      disposeCutPreviewResources(renderer);
      renderer.dispose();
      releaseDisposeListeners(renderer);
      // Browsers keep only a handful of WebGL contexts: this one is given up at once, not when the canvas is collected.
      renderer.forceContextLoss();
      canvas.remove();
      rigRef.current = null;
    };
  }, [container, focusSelection, moveCamera, popup, showNotice, threeRef]);

  if (!container) return null;
  return createPortal(
    <main className="second-view-stage">
      <div className="second-view-canvas" ref={hostRef} />
      <ViewCube getRig={getRig} cubeRef={cubeRef} />
      {notice ? <p className="editor-status second-view-notice" role="status">{notice}</p> : null}
      <SecondViewCameraBar
        orthographic={orthographic}
        workplaneHidden={workplaneHidden}
        onHome={() => moveCamera(resetCamera)}
        // As F does: with nothing selected the whole scene (#1082).
        onFocusSelection={() => moveCamera((view) => {
          if (!focusSelection(view)) resetCamera(view);
        })}
        onZoomIn={() => moveCamera((rig) => zoomCameraBy(rig, ZOOM_STEP_IN))}
        onZoomOut={() => moveCamera((rig) => zoomCameraBy(rig, ZOOM_STEP_OUT))}
        onToggleProjection={() => moveCamera(toggleCameraProjection)}
        onToggleWorkplane={toggleWorkplane}
      />
    </main>,
    container,
  );
}
