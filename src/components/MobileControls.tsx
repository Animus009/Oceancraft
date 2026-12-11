import React, { useEffect, useRef, useState } from 'react';
import { Anchor, ArrowUp, Crosshair, Hammer, Hand, RotateCw, Trash2, Zap } from 'lucide-react';
import type { GameSettings } from '../game/types';

interface MobileControlsProps {
  settings: GameSettings;
  buildMode: boolean;
  hasInteract: boolean;
  hasGun: boolean;
  onMove: (x: number, y: number) => void;
  onLook: (dx: number, dy: number) => void;
  onPrimary: () => void;
  onSecondary: () => void;
  onInteract: () => void;
  onJump: () => void;
  onSprintChange: (active: boolean) => void;
  onReload: () => void;
  onRotateBuild: () => void;
  onOpenBuild: () => void;
  onSelectHook: () => void;
}

function readViewport() {
  if (typeof window === 'undefined') {
    return { shortLandscape: false, narrowPortrait: false };
  }
  const w = window.innerWidth;
  const h = window.innerHeight;
  return {
    shortLandscape: h < 520 && w >= h,
    narrowPortrait: w < 560,
  };
}

export function MobileControls({
  settings,
  buildMode,
  hasInteract,
  hasGun,
  onMove,
  onLook,
  onPrimary,
  onSecondary,
  onInteract,
  onJump,
  onSprintChange,
  onReload,
  onRotateBuild,
  onOpenBuild,
  onSelectHook,
}: MobileControlsProps) {
  const joyPointerId = useRef<number | null>(null);
  const joyCenter = useRef<{ x: number; y: number }>({ x: 0, y: 0 });
  const lookPointerId = useRef<number | null>(null);
  const lastLook = useRef<{ x: number; y: number }>({ x: 0, y: 0 });

  const [knob, setKnob] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const [sprinting, setSprinting] = useState(false);
  const [vp, setVp] = useState(readViewport);

  useEffect(() => {
    const onResize = () => setVp(readViewport());
    window.addEventListener('resize', onResize);
    window.addEventListener('orientationchange', onResize);
    return () => {
      window.removeEventListener('resize', onResize);
      window.removeEventListener('orientationchange', onResize);
    };
  }, []);

  const joySize = vp.shortLandscape
    ? Math.min(Math.max(settings.joystickSize * 0.8, 88), 102)
    : vp.narrowPortrait
      ? Math.min(settings.joystickSize, 96)
      : Math.min(Math.max(settings.joystickSize, 102), 124);
  const maxR = joySize * 0.37;

  const primarySize = vp.shortLandscape ? 54 : vp.narrowPortrait ? 52 : Math.max(54, Math.min(settings.buttonSize + 6, 62));
  const subSize = vp.shortLandscape ? 42 : vp.narrowPortrait ? 42 : Math.max(44, Math.min(settings.buttonSize, 50));
  const opacity = Math.min(Math.max(settings.buttonOpacity, 0.4), 0.88);

  const handleJoyDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.stopPropagation();
    e.currentTarget.setPointerCapture(e.pointerId);
    const rect = e.currentTarget.getBoundingClientRect();
    joyPointerId.current = e.pointerId;
    joyCenter.current = { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 };
    updateJoy(e.clientX, e.clientY);
  };

  const updateJoy = (cx: number, cy: number) => {
    const dx = cx - joyCenter.current.x;
    const dy = cy - joyCenter.current.y;
    const dist = Math.hypot(dx, dy);
    const clamped = Math.min(dist, maxR);
    const angle = Math.atan2(dy, dx);
    const kx = Math.cos(angle) * clamped;
    const ky = Math.sin(angle) * clamped;
    setKnob({ x: kx, y: ky });
    onMove(kx / maxR, -ky / maxR);
  };

  const handleJoyMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (joyPointerId.current !== e.pointerId) return;
    updateJoy(e.clientX, e.clientY);
  };

  const handleJoyUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (joyPointerId.current !== e.pointerId) return;
    joyPointerId.current = null;
    setKnob({ x: 0, y: 0 });
    onMove(0, 0);
  };

  const handleLookDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    lookPointerId.current = e.pointerId;
    lastLook.current = { x: e.clientX, y: e.clientY };
  };

  const handleLookMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (lookPointerId.current !== e.pointerId) return;
    const dx = e.clientX - lastLook.current.x;
    const dy = e.clientY - lastLook.current.y;
    lastLook.current = { x: e.clientX, y: e.clientY };
    onLook(dx * 1.45, dy * 1.45);
  };

  const handleLookUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (lookPointerId.current !== e.pointerId) return;
    lookPointerId.current = null;
  };

  const toggleSprint = () => {
    const next = !sprinting;
    setSprinting(next);
    onSprintChange(next);
  };

  const leftHanded = settings.leftHandedMobile;
  const bottomAnchor = vp.narrowPortrait
    ? 'calc(4.1rem + env(safe-area-inset-bottom, 0px))'
    : 'calc(0.55rem + env(safe-area-inset-bottom, 0px))';

  const edgeInset = vp.shortLandscape ? '0.7rem' : '0.9rem';

  const primaryLabel = buildMode ? 'Place' : hasGun ? 'Fire' : 'Action';
  const primaryColorClass = buildMode
    ? 'bg-[#c98e32]/72 active:bg-[#e2a84b] border-[#ffe3a8]/80 text-[#111c26]'
    : 'bg-[#b8372f]/70 active:bg-[#d9473e] border-[#ffd6a5]/75 text-white';

  return (
    <div className="fixed inset-0 z-15 pointer-events-none select-none">
      {/* Touch Camera Look Surface (covers open side opposite joystick) */}
      <div
        onPointerDown={handleLookDown}
        onPointerMove={handleLookMove}
        onPointerUp={handleLookUp}
        onPointerCancel={handleLookUp}
        className={`fixed top-12 bottom-14 w-[56%] pointer-events-auto touch-none ${
          leftHanded ? 'left-0' : 'right-0'
        }`}
        aria-label="Touch camera look area"
      />

      {/* LEFT THUMB ZONE: Minimalist Virtual Joystick + Quiet Sprint Pill */}
      <div
        data-mobile-zone="joystick"
        style={{
          opacity,
          bottom: bottomAnchor,
          ...(leftHanded
            ? { right: `calc(${edgeInset} + env(safe-area-inset-right, 0px))` }
            : { left: `calc(${edgeInset} + env(safe-area-inset-left, 0px))` }),
        }}
        className="fixed pointer-events-none flex flex-col items-start gap-1.5"
      >
        <button
          type="button"
          onPointerDown={(e) => {
            e.stopPropagation();
            toggleSprint();
          }}
          className={`pointer-events-auto touch-none h-8 min-w-[44px] px-2.5 rounded-full border flex items-center justify-center gap-1 text-[10px] font-medium transition-colors ${
            sprinting
              ? 'bg-[#d49b42]/85 border-[#fff1c9] text-[#111c26] font-semibold'
              : 'bg-[#051420]/38 border-white/18 text-[#e6f1f8]'
          }`}
          aria-label="Toggle Sprint"
        >
          <Zap className="w-3 h-3" />
          <span>{sprinting ? 'Run On' : 'Run'}</span>
        </button>

        <div
          onPointerDown={handleJoyDown}
          onPointerMove={handleJoyMove}
          onPointerUp={handleJoyUp}
          onPointerCancel={handleJoyUp}
          style={{ width: joySize, height: joySize }}
          className="pointer-events-auto touch-none rounded-full bg-[#051420]/34 border border-white/22 flex items-center justify-center relative"
          aria-label="Movement Joystick"
        >
          <div className="w-1.5 h-1.5 rounded-full bg-white/22 pointer-events-none" />
          <div
            style={{
              width: joySize * 0.4,
              height: joySize * 0.4,
              transform: `translate(${knob.x}px, ${knob.y}px)`,
            }}
            className="absolute rounded-full bg-[#e0a64c]/80 border border-[#fff3d1]/85 pointer-events-none"
          />
        </div>
      </div>

      {/* RIGHT THUMB ARC: Clean Minimal Cluster (no duplicate Build button) */}
      <div
        data-mobile-zone="actions"
        style={{
          opacity,
          bottom: bottomAnchor,
          ...(leftHanded
            ? { left: `calc(${edgeInset} + env(safe-area-inset-left, 0px))` }
            : { right: `calc(${edgeInset} + env(safe-area-inset-right, 0px))` }),
        }}
        className="fixed pointer-events-none flex flex-col items-end gap-1.5"
      >
        {/* Upper Context Row */}
        <div className="flex items-end gap-1.5 pointer-events-auto touch-none">
          {buildMode ? (
            <>
              <button
                type="button"
                onPointerDown={(e) => {
                  e.stopPropagation();
                  onRotateBuild();
                }}
                style={{ width: subSize, height: subSize }}
                className="rounded-full bg-[#051420]/44 active:bg-[#143754] border border-[#e6b86a]/55 flex flex-col items-center justify-center text-[#fff3d1]"
                aria-label="Rotate Build Piece"
              >
                <RotateCw className="w-3.5 h-3.5" />
                <span className="text-[9px] font-medium leading-none mt-0.5">Rot</span>
              </button>
              <button
                type="button"
                onPointerDown={(e) => {
                  e.stopPropagation();
                  onSecondary();
                }}
                style={{ width: subSize, height: subSize }}
                className="rounded-full bg-[#2a1214]/52 active:bg-[#4a1d21] border border-[#ef6351]/55 flex flex-col items-center justify-center text-[#ffd6d6]"
                aria-label="Remove Block"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span className="text-[9px] font-medium leading-none mt-0.5">Del</span>
              </button>
            </>
          ) : hasGun ? (
            <>
              <button
                type="button"
                onPointerDown={(e) => {
                  e.stopPropagation();
                  onReload();
                }}
                style={{ width: subSize, height: subSize }}
                className="rounded-full bg-[#051420]/44 active:bg-[#143754] border border-white/22 flex flex-col items-center justify-center text-[#e6f2fa]"
                aria-label="Reload Weapon"
              >
                <RotateCw className="w-3.5 h-3.5" />
                <span className="text-[9px] font-medium leading-none mt-0.5">Reload</span>
              </button>
              <button
                type="button"
                onPointerDown={(e) => {
                  e.stopPropagation();
                  onSecondary();
                }}
                style={{ width: subSize, height: subSize }}
                className="rounded-full bg-[#051420]/44 active:bg-[#143754] border border-[#64c4e8]/48 flex flex-col items-center justify-center text-[#dff5ff]"
                aria-label="Aim Sight"
              >
                <Crosshair className="w-3.5 h-3.5" />
                <span className="text-[9px] font-medium leading-none mt-0.5">Aim</span>
              </button>
            </>
          ) : (
            <button
              type="button"
              onPointerDown={(e) => {
                e.stopPropagation();
                onSelectHook();
                onPrimary();
              }}
              style={{ width: subSize, height: subSize }}
              className="rounded-full bg-[#051420]/44 active:bg-[#143754] border border-[#48cae4]/45 flex flex-col items-center justify-center text-[#dff5ff]"
              aria-label="Cast Hook"
            >
              <Anchor className="w-3.5 h-3.5" />
              <span className="text-[9px] font-medium leading-none mt-0.5">Hook</span>
            </button>
          )}

          <button
            type="button"
            onPointerDown={(e) => {
              e.stopPropagation();
              onJump();
            }}
            style={{ width: subSize + 2, height: subSize + 2 }}
            className="rounded-full bg-[#051420]/44 active:bg-[#163a59] border border-white/26 flex flex-col items-center justify-center text-white"
            aria-label="Jump"
          >
            <ArrowUp className="w-3.5 h-3.5" />
            <span className="text-[9px] font-medium leading-none mt-0.5">Jump</span>
          </button>
        </div>

        {/* Lower Thumb Row: Use/Interact + Primary Action */}
        <div className="flex items-center gap-2 pointer-events-auto touch-none">
          <button
            type="button"
            onPointerDown={(e) => {
              e.stopPropagation();
              onInteract();
            }}
            style={{ width: subSize + 4, height: subSize + 4 }}
            className={`rounded-full border flex flex-col items-center justify-center transition-colors ${
              hasInteract
                ? 'bg-[#c98e32]/82 active:bg-[#e2a84b] border-[#fff3d1] text-[#111c26]'
                : 'bg-[#051420]/44 active:bg-[#143754] border-white/22 text-[#eef5fa]'
            }`}
            aria-label="Interact"
          >
            <Hand className="w-4 h-4" />
            <span className="text-[9px] font-medium leading-none mt-0.5">Use</span>
          </button>

          <button
            type="button"
            onPointerDown={(e) => {
              e.stopPropagation();
              onPrimary();
            }}
            style={{ width: primarySize, height: primarySize }}
            className={`rounded-full border flex flex-col items-center justify-center ${primaryColorClass}`}
            aria-label={primaryLabel}
          >
            {buildMode ? <Hammer className="w-4 h-4" /> : <Crosshair className="w-4 h-4" />}
            <span className="text-[10px] font-semibold leading-none mt-0.5">{primaryLabel}</span>
          </button>
        </div>
      </div>
    </div>
  );
}
