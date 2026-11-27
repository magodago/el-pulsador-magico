import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useLocalState } from './instinct-files';
import cardback from './photos/cardquad.jpg';

type Phase = 'ready' | 'unscrewing' | 'revealed' | 'gone';
type CardBack = 'rojo' | 'azul';

interface Settings { rings: number; back: CardBack }

/* ---------- sonido (WebAudio, sin archivos) ---------- */
let actx: AudioContext | null = null;
function audio(): AudioContext {
    if (!actx) actx = new (window.AudioContext || (window as any).webkitAudioContext)();
    if (actx.state === 'suspended') void actx.resume();
    return actx;
}
function unlockAudio() {
    try {
        const c = audio();
        void c.resume();
        const o = c.createOscillator(); const g = c.createGain();
        g.gain.value = 0.0001;
        o.connect(g); g.connect(c.destination);
        o.start(); o.stop(c.currentTime + 0.03);
    } catch { /* noop */ }
}
function tone(freqs: number[], gains: number[], dur: number, vol: number) {
    const c = audio();
    void c.resume().then(() => {
        const t = c.currentTime;
        freqs.forEach((f, i) => {
            const o = c.createOscillator(); const g = c.createGain();
            o.type = 'sine'; o.frequency.value = f;
            g.gain.setValueAtTime(0.0001, t);
            g.gain.exponentialRampToValueAtTime(vol * gains[i], t + 0.004);
            g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
            o.connect(g); g.connect(c.destination); o.start(t); o.stop(t + dur + 0.05);
        });
    }).catch(() => { /* noop */ });
}
function noiseBurst(dur: number, filterFreq: number, q: number, vol: number, sweepTo?: number) {
    const c = audio();
    void c.resume().then(() => {
        const t = c.currentTime;
        const buf = c.createBuffer(1, Math.max(1, Math.floor(c.sampleRate * dur)), c.sampleRate);
        const d = buf.getChannelData(0);
        for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / d.length);
        const n = c.createBufferSource(); n.buffer = buf;
        const f = c.createBiquadFilter(); f.type = 'bandpass'; f.frequency.setValueAtTime(filterFreq, t); f.Q.value = q;
        if (sweepTo) f.frequency.exponentialRampToValueAtTime(sweepTo, t + dur);
        const g = c.createGain(); g.gain.value = vol;
        n.connect(f); f.connect(g); g.connect(c.destination); n.start(t);
    }).catch(() => { /* noop */ });
}
function playBell() { tone([2093, 2790, 4186], [1, 0.45, 0.18], 1.4, 0.4); }
function playStuck() {
    const c = audio();
    void c.resume().then(() => {
        const t = c.currentTime;
        const o = c.createOscillator(); const g = c.createGain();
        o.type = 'sine'; o.frequency.setValueAtTime(150, t); o.frequency.exponentialRampToValueAtTime(52, t + 0.12);
        g.gain.setValueAtTime(0.6, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.18);
        o.connect(g); g.connect(c.destination); o.start(t); o.stop(t + 0.2);
        noiseBurst(0.09, 800, 2, 0.22);
    }).catch(() => { /* noop */ });
}
function playRatchet() { noiseBurst(0.035, 1500, 5, 0.16); }
function playFwip() { noiseBurst(0.18, 500, 1.2, 0.3, 2400); }
function vibrate(ms: number) { try { (navigator as any).vibrate?.(ms); } catch { /* noop */ } }

/* ---------- carta doblada en cuatro (dorso Bicycle real) ---------- */
function CardFace({ back }: { back: CardBack }) {
    const tone = back === 'azul'
        ? 'hue-rotate(185deg) saturate(1.35) contrast(1.04) brightness(1.05)'
        : 'saturate(1.5) contrast(1.05) brightness(1.12)';
    return (
        <div className="mb-cardface">
            <div className="mb-quad mb-l1"><img src={cardback} alt="" style={{ filter: `${tone} brightness(.38)` }} /></div>
            <div className="mb-quad mb-l2"><img src={cardback} alt="" style={{ filter: `${tone} brightness(.6)` }} /></div>
            <div className="mb-quad mb-topl"><img src={cardback} alt="" style={{ filter: tone }} /></div>
        </div>
    );
}

/* ---------- app ---------- */
const TURNS_TO_OPEN = 3;
const RATCHET_EVERY = 30; // grados por clic de rosca
const STEM_MAX = 70; // px que se ve la rosca
const CARD_W = 170;
const CARD_H = 240;

export function App() {
    const [settings, setSettings, saved] = useLocalState<Settings>('pulsador.settings.v1', { rings: 3, back: 'rojo' });
    const [phase, setPhase] = useState<Phase>('ready');
    const [pressCount, setPressCount] = useState(0);
    const [pressed, setPressed] = useState(false);
    const [jammed, setJammed] = useState(false);
    const [angle, setAngle] = useState(0);
    const [cardPos, setCardPos] = useState<{ x: number; y: number } | null>(null);
    const [cardFlying, setCardFlying] = useState(false);
    const [dialogOpen, setDialogOpen] = useState(false);

    const buttonRef = useRef<HTMLDivElement>(null);
    const dialogRef = useRef<HTMLDialogElement>(null);
    const gesture = useRef<{ active: boolean; id: number; last: number }>({ active: false, id: -1, last: 0 });
    const drag = useRef<{ active: boolean; dx: number; dy: number; vx: number; vy: number; lx: number; ly: number }>({ active: false, dx: 0, dy: 0, vx: 0, vy: 0, lx: 0, ly: 0 });
    const cornerTaps = useRef<number[]>([]);
    const angleRef = useRef(0);
    const ratchetRef = useRef(0);

    const armed = pressCount > settings.rings;

    useEffect(() => {
        const set = () => document.documentElement.style.setProperty('--mb-h', `${window.innerHeight}px`);
        set();
        window.addEventListener('resize', set);
        const unlock = () => unlockAudio();
        document.addEventListener('touchstart', unlock, { once: true });
        return () => { window.removeEventListener('resize', set); document.removeEventListener('touchstart', unlock); };
    }, []);

    useEffect(() => {
        const d = dialogRef.current;
        if (!d) return;
        if (dialogOpen && !d.open) d.showModal();
        if (!dialogOpen && d.open) d.close();
    }, [dialogOpen]);

    const buttonCenter = useCallback(() => {
        const r = buttonRef.current?.getBoundingClientRect();
        return r ? { cx: r.left + r.width / 2, cy: r.top + r.height / 2 } : { cx: window.innerWidth / 2, cy: window.innerHeight / 2 };
    }, []);

    const reset = useCallback(() => {
        setPhase('ready'); setPressCount(0); setJammed(false); setPressed(false);
        angleRef.current = 0; ratchetRef.current = 0; setAngle(0);
        setCardPos(null); setCardFlying(false);
    }, []);

    /* pulsaciones: un toque suena; un giro que empieza en el tapón es rosca, no pulsación */
    const pressStartAngle = useRef(0);
    const onButtonDown = (_e: React.PointerEvent) => {
        if (phase !== 'ready') return;
        pressStartAngle.current = angleRef.current;
        setPressed(true);
        unlockAudio();
    };
    const onButtonUp = (_e: React.PointerEvent) => {
        if (phase !== 'ready' || !pressed) return;
        setPressed(false);
        if (Math.abs(angleRef.current - pressStartAngle.current) > 30) return; // fue rosca
        const next = pressCount + 1;
        setPressCount(next);
        if (next <= settings.rings) {
            playBell(); vibrate(20);
        } else {
            playStuck(); vibrate(60);
            setJammed(true);
            window.setTimeout(() => setJammed(false), 350);
        }
    };

    /* gesto de rosca (solo cuando está armado) */
    const onStageDown = (e: React.PointerEvent) => {
        unlockAudio();
        // esquina secreta: 4 toques rápidos arriba a la izquierda
        if (e.clientX < 84 && e.clientY < 84) {
            const now = Date.now();
            cornerTaps.current = cornerTaps.current.filter(t => now - t < 1200);
            cornerTaps.current.push(now);
            if (cornerTaps.current.length >= 4) { cornerTaps.current = []; setDialogOpen(true); }
            return;
        }
        // truco ya hecho: un toque en la base rearma el pulsador
        if (phase === 'gone') { reset(); return; }
        if (!armed || phase !== 'ready') return;
        if (gesture.current.active) return; // un solo dedo gira; el segundo no cuenta doble
        const { cx, cy } = buttonCenter();
        gesture.current = { active: true, id: e.pointerId, last: Math.atan2(e.clientY - cy, e.clientX - cx) * 180 / Math.PI };
    };
    const onStageMove = (e: React.PointerEvent) => {
        if (!gesture.current.active || e.pointerId !== gesture.current.id || phase !== 'ready') return;
        const { cx, cy } = buttonCenter();
        const a = Math.atan2(e.clientY - cy, e.clientX - cx) * 180 / Math.PI;
        let delta = a - gesture.current.last;
        if (delta > 180) delta -= 360;
        if (delta < -180) delta += 360;
        gesture.current.last = a;
        // cerca del centro el ángulo salta con cualquier temblor: solo cuenta el giro con el dedo sobre el aro
        const r = Math.hypot(e.clientX - cx, e.clientY - cy);
        if (r < 55) return;
        angleRef.current += Math.abs(delta);
        ratchetRef.current += Math.abs(delta);
        if (ratchetRef.current >= RATCHET_EVERY) { ratchetRef.current = 0; playRatchet(); vibrate(5); }
        setAngle(angleRef.current);
        if (angleRef.current >= TURNS_TO_OPEN * 360) {
            gesture.current.active = false;
            setPhase('unscrewing');
            playFwip(); vibrate(30);
            const c = buttonCenter();
            window.setTimeout(() => {
                setCardPos({ x: c.cx - CARD_W / 2, y: c.cy - CARD_H / 2 });
                setPhase('revealed');
            }, 750);
        }
    };
    const onStageUp = (e: React.PointerEvent) => {
        if (e.pointerId === gesture.current.id) gesture.current.active = false;
        setPressed(false);
    };

    /* arrastrar la carta */
    const onCardDown = (e: React.PointerEvent) => {
        if (phase !== 'revealed' || !cardPos) return;
        e.stopPropagation();
        try { (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId); } catch { /* algunos navegadores no lo permiten */ }
        drag.current = { active: true, dx: e.clientX - cardPos.x, dy: e.clientY - cardPos.y, vx: 0, vy: 0, lx: e.clientX, ly: e.clientY };
    };
    const onCardMove = (e: React.PointerEvent) => {
        if (!drag.current.active || !cardPos) return;
        e.stopPropagation();
        drag.current.vx = e.clientX - drag.current.lx;
        drag.current.vy = e.clientY - drag.current.ly;
        drag.current.lx = e.clientX; drag.current.ly = e.clientY;
        setCardPos({ x: e.clientX - drag.current.dx, y: e.clientY - drag.current.dy });
    };
    const onCardUp = (e: React.PointerEvent) => {
        if (!drag.current.active || !cardPos) return;
        e.stopPropagation();
        drag.current.active = false;
        const cx = cardPos.x + CARD_W / 2;
        const cy = cardPos.y + CARD_H / 2;
        const m = 30; // centro cerca del borde: la carta sale de escena
        const out = cx < m || cy < m || cx > window.innerWidth - m || cy > window.innerHeight - m;
        if (out) {
            setCardFlying(true);
            setCardPos({ x: cardPos.x + drag.current.vx * 14, y: cardPos.y + drag.current.vy * 14 });
            // la carta sale de escena y el tapón se queda quitado; un toque en la base rearma
            window.setTimeout(() => { setCardPos(null); setCardFlying(false); setPhase('gone'); }, 260);
        }
    };

    const progress = Math.min(angle, TURNS_TO_OPEN * 360) / (TURNS_TO_OPEN * 360);
    const stemH = Math.round(progress * STEM_MAX);
    const capTransform = phase === 'unscrewing'
        ? 'translateY(-230px) rotate(-1400deg) scale(.92)'
        : `translateY(${pressed ? 7 : -stemH}px) rotate(${-angle * 0.5}deg)`;

    return (
        <div
            className="mb-stage"
            onPointerDown={onStageDown}
            onPointerMove={onStageMove}
            onPointerUp={onStageUp}
            onPointerCancel={onStageUp}
        >
            <div className="mb-spot" />

            {/* botón: la base siempre queda; el tapón desaparece al salir la carta y se repone con un toque */}
            {(
                <div ref={buttonRef} className="mb-button" style={{ left: '50%', top: '50%' }}>
                    <div className="mb-base" />
                    <div className="mb-base-ring" />
                    {/* la rosca es la pared interior del aro (vista cenital): aros concéntricos que aparecen al desenroscar y quedan en el hueco */}
                    <div className="mb-thread" style={{ opacity: Math.min(1, progress * 1.15) }} />
                    {(phase === 'ready' || phase === 'unscrewing') && (
                        <div
                            className="mb-cap-wrap"
                            style={{ transform: capTransform, transition: phase === 'unscrewing' ? 'transform .75s cubic-bezier(.5,-0.2,.6,1), opacity .75s' : pressed ? 'none' : 'transform .09s', opacity: phase === 'unscrewing' ? 0 : 1 }}
                            onPointerDown={onButtonDown}
                            onPointerUp={onButtonUp}
                        >
                            <div className={`mb-cap${jammed ? ' is-jammed' : ''}`} />
                        </div>
                    )}
                </div>
            )}

            {/* carta doblada */}
            {cardPos && (
                <div
                    className={`mb-card${cardFlying ? ' is-flying' : ''}${phase === 'revealed' && !cardFlying ? ' is-in' : ''}`}
                    style={{ left: cardPos.x, top: cardPos.y }}
                    onPointerDown={onCardDown}
                    onPointerMove={onCardMove}
                    onPointerUp={onCardUp}
                    onPointerCancel={onCardUp}
                >
                    <CardFace back={settings.back} />
                </div>
            )}

            {/* configuración secreta */}
            <dialog ref={dialogRef} className="mb-dialog" onClose={() => setDialogOpen(false)}>
                <div className="mb-sheet" onPointerDown={e => e.stopPropagation()}>
                    <h2>Ajustes del truco</h2>
                    <div className="mb-row">
                        <span>Timbrazos antes de atascarse</span>
                        <div className="mb-stepper">
                            <button type="button" onClick={() => saved.ready && setSettings({ ...settings, rings: Math.max(1, settings.rings - 1) })}>-</button>
                            <b>{settings.rings}</b>
                            <button type="button" onClick={() => saved.ready && setSettings({ ...settings, rings: Math.min(10, settings.rings + 1) })}>+</button>
                        </div>
                    </div>
                    <div className="mb-row">
                        <span>Dorso de la carta</span>
                        <div className="mb-stepper">
                            <button type="button" data-on={settings.back === 'rojo'} onClick={() => saved.ready && setSettings({ ...settings, back: 'rojo' })}>Rojo</button>
                            <button type="button" data-on={settings.back === 'azul'} onClick={() => saved.ready && setSettings({ ...settings, back: 'azul' })}>Azul</button>
                        </div>
                    </div>
                    <div className="mb-row">
                        <span>Probar sonidos</span>
                        <div className="mb-stepper">
                            <button type="button" onClick={playBell}>Campana</button>
                            <button type="button" onClick={playStuck}>Atascado</button>
                        </div>
                    </div>
                    <p className="mb-hint">Reinicia el truco sacando la carta de la pantalla. {saved.message}</p>
                    <button type="button" className="mb-close" onClick={() => setDialogOpen(false)}>Cerrar</button>
                </div>
            </dialog>
        </div>
    );
}
