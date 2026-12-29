'use client';

import {useEffect, useRef, useState, type KeyboardEvent, type PointerEvent} from 'react';
import {Box, CarFront, Headset, Layers3, Pause, Play} from 'lucide-react';
import type {SceneMode, SceneMotion} from '../../lib/portfolio-scene';

const modes: {id: SceneMode; title: string; icon: typeof Headset; description: string}[] = [
  {id: 'headset', title: 'XR development', icon: Headset, description: 'Headset & controllers'},
  {id: 'showroom', title: 'Product worlds', icon: CarFront, description: 'Car showroom concept'},
  {id: 'world', title: 'Worldbuilding', icon: Layers3, description: 'A miniature world'},
];

export default function HeroScene({available: _available}: {available: boolean}) {
  const host = useRef<HTMLDivElement>(null);
  const state = useRef<SceneMotion>({yaw: -.43, pitch: .07, paused: false, dragging: false, mode: 'headset'});
  const pointer = useRef<{x: number; y: number; yaw: number; pitch: number} | null>(null);
  const [mode, setMode] = useState<SceneMode>('headset');
  const [paused, setPaused] = useState(false);
  const [status, setStatus] = useState<'loading' | 'ready' | 'fallback'>('loading');
  const active = modes.find(item => item.id === mode)!;

  useEffect(() => {
    const element = host.current;
    if (!element) return;
    let cancelled = false;
    let dispose: (() => void) | undefined;
    const media = window.matchMedia('(prefers-reduced-motion: reduce)');
    const preference = () => {state.current.paused = media.matches; setPaused(media.matches);};
    preference(); media.addEventListener('change', preference);
    import('../../lib/portfolio-scene').then(({createPortfolioScene}) => {
      if (cancelled) return;
      try {dispose = createPortfolioScene(element, state.current, () => {if (!cancelled) setStatus('ready');}, () => {if (!cancelled) setStatus('fallback');});}
      catch {if (!cancelled) setStatus('fallback');}
    }).catch(() => {if (!cancelled) setStatus('fallback');});
    return () => {cancelled = true; dispose?.(); media.removeEventListener('change', preference);};
  }, []);

  function choose(next: SceneMode) {state.current.mode = next; state.current.yaw = next === 'showroom' ? -.55 : -.43; state.current.pitch = .07; setMode(next);}
  function start(event: PointerEvent<HTMLDivElement>) {if (status !== 'ready') return; pointer.current = {x: event.clientX, y: event.clientY, yaw: state.current.yaw, pitch: state.current.pitch}; state.current.dragging = true; event.currentTarget.setPointerCapture(event.pointerId);}
  function move(event: PointerEvent<HTMLDivElement>) {if (!pointer.current) return; state.current.yaw = pointer.current.yaw + (event.clientX - pointer.current.x) * .009; state.current.pitch = Math.max(-.45, Math.min(.5, pointer.current.pitch + (event.clientY - pointer.current.y) * .004));}
  function stop() {pointer.current = null; state.current.dragging = false;}
  function keyboard(event: KeyboardEvent<HTMLDivElement>) {
    if (!['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Home'].includes(event.key)) return;
    event.preventDefault();
    if (event.key === 'Home') {state.current.yaw = -.43; state.current.pitch = .07; return;}
    state.current.yaw += event.key === 'ArrowLeft' ? -.18 : event.key === 'ArrowRight' ? .18 : 0;
    state.current.pitch = Math.max(-.45, Math.min(.5, state.current.pitch + (event.key === 'ArrowUp' ? -.1 : event.key === 'ArrowDown' ? .1 : 0)));
  }

  return <div className="xr-scene" data-scene-status={status}>
    <div className="xr-scene-glow" aria-hidden="true"/>
    <div className="xr-scene-top"><span><Box size={14}/>THE INTERACTIVE CORNER</span><span>3D / REAL-TIME</span></div>
    <div className="xr-scene-stage" tabIndex={status === 'ready' ? 0 : -1} role="region" aria-label={`${active.description}. Drag horizontally or use the arrow keys to rotate the 3D model. Press Home to reset.`} onPointerDown={start} onPointerMove={move} onPointerUp={stop} onPointerCancel={stop} onLostPointerCapture={stop} onKeyDown={keyboard}>
      <div className={'xr-canvas-host ' + (status === 'ready' ? 'is-ready' : '')} ref={host}/>
      {status !== 'ready' && <div className="xr-scene-fallback"><img src="/images/headset.svg" alt="Illustrated virtual reality headset"/><span>{status === 'loading' ? 'Opening the 3D studio…' : '3D preview is unavailable on this device.'}</span></div>}
    </div>
    <div className="xr-scene-label"><span className="xr-scene-label-mark" aria-hidden="true"/><div><strong>{active.description}</strong><span>Original 3D study · illustrative concept</span></div><span className="xr-live-label">{status === 'ready' ? 'LIVE 3D' : 'PREVIEW'}</span></div>
    <div className="xr-scene-switcher" role="group" aria-label="Choose a 3D scene">{modes.map(item => <button type="button" key={item.id} onClick={() => choose(item.id)} disabled={status !== 'ready'} aria-label={item.title} aria-pressed={mode === item.id} className={mode === item.id ? 'is-active' : ''}><item.icon size={17}/><span className="xr-mode-label">{item.title}</span><span className="xr-mode-short" aria-hidden="true">{item.id === 'headset' ? 'XR' : item.id === 'showroom' ? 'Products' : 'Worlds'}</span></button>)}</div>
    <div className="xr-scene-bottom"><span>{status === 'ready' ? 'Drag to rotate · keyboard friendly' : 'An idea, in another dimension.'}</span><div><button type="button" disabled={status !== 'ready'} onClick={() => {state.current.yaw = -.43; state.current.pitch = .07;}}>Reset view</button><button type="button" disabled={status !== 'ready'} aria-pressed={paused} aria-label={paused ? 'Resume 3D animation' : 'Pause 3D animation'} onClick={() => {state.current.paused = !paused; setPaused(!paused);}}>{paused ? <Play size={13}/> : <Pause size={13}/>}<span>{paused ? 'Play' : 'Pause'}</span></button></div></div>
  </div>;
}
