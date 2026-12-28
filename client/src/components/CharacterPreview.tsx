import type { Appearance, ClassId, RaceId, SlotId } from '@echoes/shared';
import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { animateHumanoid, newAnim } from '../game/characters/animate';
import { buildHumanoid, dressed, humanoidGeometry, playerLook } from '../game/characters/humanoid';
import { beastPainting, heroPainting } from '../game/render/models';

type P = { race: RaceId; cls: ClassId; appearance: Appearance; equipment: Partial<Record<SlotId, string>> };
function lit() { const s = new THREE.Scene(), k = new THREE.DirectionalLight('#ffe2b0', 3.2), r = new THREE.DirectionalLight('#7f9cff', 2.4); k.position.set(2, 3, 4); r.position.set(-3, 2.4, -3); s.add(new THREE.HemisphereLight('#a7a4e0', '#4a3040', 1.5), k, r); return s; }

/** Turntable view of a character with its real in-game model. Drag to spin. */
export function CharacterPreview({ race, cls, appearance, equipment, className = '' }: P & { className?: string }) {
  const ref = useRef<HTMLCanvasElement>(null), rig = useRef<ReturnType<typeof buildHumanoid> | null>(null), /* A scythe needs a step back. */ step = useRef(1), [failed, setFailed] = useState(false), key = JSON.stringify([race, cls, appearance, equipment]);
  useEffect(() => {
    const canvas = ref.current!; let gl: THREE.WebGLRenderer; try { gl = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true }); } catch { setFailed(true); return; }
    gl.toneMapping = THREE.ACESFilmicToneMapping; gl.setPixelRatio(Math.min(2, devicePixelRatio)); const scene = lit(), cam = new THREE.PerspectiveCamera(30, 1, 0.1, 30), r = (rig.current = buildHumanoid(playerLook(cls, appearance, equipment, race))), anim = newAnim(); anim.combat = true; scene.add(r.root);
    const disc = new THREE.Mesh(new THREE.CylinderGeometry(0.88, 1, 0.16, 48), new THREE.MeshLambertMaterial({ color: '#4d4760' })); disc.position.y = -0.08; scene.add(disc);
    let raf = 0, last = performance.now(), yaw = -0.35, spin = 0, drag = false; const loop = (t: number) => { raf = requestAnimationFrame(loop); const dt = Math.min(0.1, (t - last) / 1000); last = t; const w = canvas.clientWidth, h = canvas.clientHeight; if (canvas.width !== Math.floor(w * gl.getPixelRatio())) { gl.setSize(w, h, false); cam.aspect = w / Math.max(1, h); cam.updateProjectionMatrix(); } const d = Math.max(4.7, 3.2 / Math.max(0.35, cam.aspect)) * step.current; cam.position.set(0, 1.45, d); cam.lookAt(0, 1.02, 0); if (!drag) spin *= 0.94; yaw += spin; r.root.rotation.y = yaw; animateHumanoid(r, anim, dt); gl.render(scene, cam); }; raf = requestAnimationFrame(loop);
    const down = (e: PointerEvent) => { drag = true; canvas.setPointerCapture(e.pointerId); }, move = (e: PointerEvent) => { if (drag) { spin = e.movementX * 0.012; yaw += spin; spin *= 0.5; } }, up = () => { drag = false; }; canvas.addEventListener('pointerdown', down); canvas.addEventListener('pointermove', move); canvas.addEventListener('pointerup', up);
    return () => { cancelAnimationFrame(raf); r.dispose(); rig.current = null; disc.geometry.dispose(); disc.material.dispose(); heroPainting.dispose(); beastPainting.dispose(); gl.dispose();
      // Browsers allow about 16 live contexts and then drop the oldest, which would be the game itself.
      gl.forceContextLoss(); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  useEffect(() => { const look = playerLook(cls, appearance, equipment, race); step.current = look.weapon === 'scythe' ? 1.16 : 1; if (rig.current) { rig.current.setGeometry(humanoidGeometry(look)); dressed(rig.current, look); } /* key covers every input */ }, [key]); // eslint-disable-line react-hooks/exhaustive-deps
  return failed ? <p className="dim">Preview needs WebGL.</p> : <canvas ref={ref} className={`preview ${className}`} />;
}

/** Renders one head-and-shoulders picture for the HUD. */
export function usePortrait(p: P | null) {
  const [src, set] = useState<string>(), key = p && JSON.stringify([p.race, p.cls, p.appearance, p.equipment]);
  useEffect(() => { if (!p) return; try { const gl = new THREE.WebGLRenderer({ alpha: true, antialias: true, preserveDrawingBuffer: true }); gl.setSize(160, 160); gl.toneMapping = THREE.ACESFilmicToneMapping; const scene = lit(), cam = new THREE.PerspectiveCamera(24, 1, 0.1, 10), r = buildHumanoid(playerLook(p.cls, p.appearance, p.equipment, p.race)); r.root.rotation.y = 0.35; scene.add(r.root); cam.position.set(0, 1.72, 2.1); cam.lookAt(0, 1.66, 0); gl.render(scene, cam); set(gl.domElement.toDataURL()); r.dispose(); heroPainting.dispose(); beastPainting.dispose(); gl.dispose(); gl.forceContextLoss(); } catch { set(undefined); } }, [key]); // eslint-disable-line react-hooks/exhaustive-deps
  return src;
}
