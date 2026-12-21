import { useEffect, useRef, useState } from "react";
import { t } from "@/lib/i18n";
import { flipSpaceMouseInvert, readSpaceMouseInvert, readSpaceMouseSpeed, saveSpaceMouseInvert, saveSpaceMouseSpeed, SPACE_MOUSE_SPEED_DEFAULT, SPACE_MOUSE_SPEED_MAX, SPACE_MOUSE_SPEED_MIN, type SpaceMouseInvert, type SpaceMouseWay } from "@/lib/spaceMouse";
import { connectSpaceMouse, knownSpaceMice, SPACE_MOUSE_WAY_EVENT, spaceMouseWay, webHid } from "@/components/workplane/useSpaceMouse";
import { onSpaceMouseDriverChange, retrySpaceMouseDriver, setSpaceMouseDriverSettings, SPACE_MOUSE_DRIVER_PAGE, spaceMouseDriverClaimsMouse, startSpaceMouseDriver, useSpaceMouseDriverSettings, useSpaceMouseDriverStatus } from "@/lib/spaceMouseConnection";

const INVERTS = [
  ["shift", "workspace.spaceMouseInvertShift"],
  ["lift", "workspace.spaceMouseInvertLift"],
  ["zoom", "workspace.spaceMouseInvertZoom"],
  ["tilt", "workspace.spaceMouseInvertTilt"],
  ["twist", "workspace.spaceMouseInvertTwist"],
] as const;

/**
 * The 3D mouse in the settings (#1013): a button that lets the browser ask which device the site may use, and the name of
 * the one it uses. Where the browser has no WebHID (Firefox, Safari), a line says where it works instead. The reversed
 * directions shown and ticked are those of the way the mouse is read right now, WebHID or game controller (#1871, #2257).
 * Its own speed slider sits below them (#2010): Zoom speed and Pan speed are for the regular mouse only.
 *
 * The third way, through 3DxWare, 3Dconnexion's driver, has a switch of its own and works in every browser. While it is
 * ticked and 3DxWare answers, the page reads the mouse no other way (Issue #2257), so it is the way the directions and the
 * speed are set for; ticked but not found, the mouse is read as without it.
 */
export function SpaceMouseSetting() {
  const [supported, setSupported] = useState(false);
  const [names, setNames] = useState<string[]>([]);
  const [failed, setFailed] = useState(false);
  const [way, setWay] = useState<SpaceMouseWay>("hid");
  const [invert, setInvert] = useState<SpaceMouseInvert>(() => readSpaceMouseInvert("hid"));
  const [speed, setSpeed] = useState(SPACE_MOUSE_SPEED_DEFAULT);
  const lookSeqRef = useRef(0);
  const driverSettings = useSpaceMouseDriverSettings();
  const driver = useSpaceMouseDriverStatus();
  const driverActive = driverSettings.enabled && driver.state === "connected";
  // 3DxWare holding the mouse leaves no other way, as in the editor: then the directions shown and ticked are its own.
  // Read on every change of the status (useSpaceMouseDriverStatus above re-renders).
  const driverHasMouse = driverSettings.enabled && spaceMouseDriverClaimsMouse();
  const activeWay: SpaceMouseWay = driverHasMouse ? "3dx" : way;
  const controlsVisible = supported || driverHasMouse || activeWay === "pad";
  const changeSpeed = (step: number) => {
    setSpeed(step);
    saveSpaceMouseSpeed(step);
  };
  useEffect(() => {
    setInvert(readSpaceMouseInvert(activeWay));
  }, [activeWay]);
  useEffect(() => {
    startSpaceMouseDriver();
    setSupported(webHid() !== null);
    setSpeed(readSpaceMouseSpeed());
    let gone = false;
    const look = () => {
      const seq = ++lookSeqRef.current;
      void knownSpaceMice().then((found) => {
        if (!gone && seq === lookSeqRef.current) setNames(found);
      });
      void spaceMouseWay().then((found) => {
        if (gone || seq !== lookSeqRef.current) return;
        const active = found === "3dx" || !found ? "hid" : found;
        setWay(active);
      });
    };
    look();
    // A mouse found as a game controller shows up once it is moved (#1013); the editor says when it took one up over WebHID.
    window.addEventListener("gamepadconnected", look);
    window.addEventListener("gamepaddisconnected", look);
    window.addEventListener(SPACE_MOUSE_WAY_EVENT, look);
    const stopDriverChange = onSpaceMouseDriverChange(look);
    return () => {
      gone = true;
      stopDriverChange();
      window.removeEventListener("gamepadconnected", look);
      window.removeEventListener("gamepaddisconnected", look);
      window.removeEventListener(SPACE_MOUSE_WAY_EVENT, look);
    };
  }, []);
  const connect = async () => {
    setFailed(false);
    try {
      const name = await connectSpaceMouse();
      if (name) {
        lookSeqRef.current += 1;
        setNames((current) => (current.includes(name) ? current : [...current, name]));
        // From here on the mouse is read over WebHID, with the directions ticked for it (unless 3DxWare drives the view).
        setWay("hid");
      }
    } catch {
      setFailed(true);
    }
  };
  return (
    <div className="workspace-select" data-help={t("workspace.spaceMouse")}>
      <span>{t("workspace.spaceMouse")}</span>
      {supported ? (
        <button type="button" className="workspace-custom-snap-add" onClick={() => void connect()}>
          {t("workspace.spaceMouseConnect")}
        </button>
      ) : (
        <span />
      )}
      <small>
        {!supported
          ? (driverActive ? null : names.length ? t("workspace.spaceMouseConnected", { name: names.join(", ") }) : t("workspace.spaceMouseUnsupported"))
          : failed
            ? t("workspace.spaceMouseFailed")
            : names.length
              ? t("workspace.spaceMouseConnected", { name: names.join(", ") })
              : t("workspace.spaceMouseHint")}
      </small>
      <fieldset className="workspace-space-mouse-invert" aria-label={t("workspace.spaceMouse3dx")}>
        <label>
          <input
            type="checkbox"
            checked={driverSettings.enabled}
            onChange={(event) => setSpaceMouseDriverSettings({ enabled: event.currentTarget.checked })}
          />
          {t("workspace.spaceMouse3dx")}
        </label>
        <small className="workspace-space-mouse-invert-way" role="status">
          {!driverSettings.enabled || driver.state === "off"
            ? t("workspace.spaceMouse3dxHint")
            : driver.state === "connected"
              ? t("workspace.spaceMouse3dxConnected", { version: driver.serverVersion ?? "" })
              : driver.state === "notFound"
                ? t("workspace.spaceMouse3dxNotFound")
                : t("workspace.spaceMouse3dxSearching")}
        </small>
        {driverSettings.enabled && driver.state === "notFound" ? (
          <>
            <button type="button" className="workspace-custom-snap-add" onClick={retrySpaceMouseDriver}>
              {t("workspace.spaceMouse3dxRetry")}
            </button>
            <small className="workspace-space-mouse-invert-way">
              {t("workspace.spaceMouse3dxCertificate")}{" "}
              <a href={SPACE_MOUSE_DRIVER_PAGE} target="_blank" rel="noopener noreferrer">{SPACE_MOUSE_DRIVER_PAGE}</a>
            </small>
          </>
        ) : null}
      </fieldset>
      {controlsVisible ? (
        <fieldset className="workspace-space-mouse-invert" aria-label={t("workspace.spaceMouseInvert")}>
          <span className="workspace-space-mouse-invert-title">{t("workspace.spaceMouseInvert")}</span>
          {INVERTS.map(([key, label]) => (
            <label key={key}>
              <input
                type="checkbox"
                checked={invert[key]}
                onChange={(event) => {
                  const next = { ...invert, [key]: event.currentTarget.checked };
                  setInvert(next);
                  saveSpaceMouseInvert(next, activeWay);
                }}
              />
              {t(label)}
            </label>
          ))}
          <button
            type="button"
            className="workspace-custom-snap-add"
            onClick={() => {
              const next = flipSpaceMouseInvert(invert);
              setInvert(next);
              saveSpaceMouseInvert(next, activeWay);
            }}
          >
            {t("workspace.spaceMouseFlipAll")}
          </button>
          {activeWay === "pad" && supported ? <small className="workspace-space-mouse-invert-way">{t("workspace.spaceMouseInvertPad")}</small> : null}
        </fieldset>
      ) : null}
      {controlsVisible ? (
        <label className="workspace-range workspace-space-mouse-speed" data-help={t("workspace.spaceMouseSpeedHint")}>
          <span>{t("workspace.spaceMouseSpeed")}</span>
          <input
            type="range"
            min={SPACE_MOUSE_SPEED_MIN}
            max={SPACE_MOUSE_SPEED_MAX}
            step={1}
            value={speed}
            onChange={(event) => changeSpeed(Number(event.currentTarget.value))}
            onDoubleClick={() => changeSpeed(SPACE_MOUSE_SPEED_DEFAULT)}
          />
          <small>
            <span>{t("workspace.slow")}</span>
            <span>{t("workspace.fast")}</span>
          </small>
        </label>
      ) : null}
    </div>
  );
}
