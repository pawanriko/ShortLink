/**
 * Ambient decoration layer.
 *
 * Web: drifting aurora blobs, a faint grain, a focus-aware cursor follower
 * (the native cursor is never hidden) and the global glass/motion CSS used
 * by `data-sl-*` hooks in the shared primitives.
 *
 * Native: two soft translucent glow orbs, no DOM, no extra dependencies.
 * Everything here is decorative: pointerEvents="none", aria-hidden.
 */
import React, { useEffect } from 'react';
import { Platform, StyleSheet, View } from 'react-native';
import { useReducedMotion, useTheme } from '../store';

const STYLE_ID = 'shortlink-ambient-css';

const CSS = `
:root{
  --sl-ease:cubic-bezier(.22,1,.36,1);
  --sl-accent:#2563eb;
  --sl-accent-2:#0d9488;
}
html{scroll-behavior:smooth}
body{-webkit-font-smoothing:antialiased;-moz-osx-font-smoothing:grayscale;text-rendering:optimizeLegibility}
::selection{background:rgba(37,99,235,.22)}
::-webkit-scrollbar{width:10px;height:10px}
::-webkit-scrollbar-track{background:transparent}
::-webkit-scrollbar-thumb{background:rgba(100,116,139,.32);border-radius:999px;border:3px solid transparent;background-clip:padding-box}
::-webkit-scrollbar-thumb:hover{background:rgba(100,116,139,.5);border:3px solid transparent;background-clip:padding-box}

/* ---------------------------------------------------------------- aurora */
.sl-aurora{position:fixed;inset:0;z-index:0;overflow:hidden;pointer-events:none}
.sl-blob{position:absolute;width:54vw;height:54vw;min-width:380px;min-height:380px;border-radius:50%;filter:blur(74px);opacity:.55;will-change:transform}
.sl-blob-a{top:-16vw;left:-10vw;background:radial-gradient(circle at 32% 32%,rgba(59,130,246,.55),rgba(59,130,246,0) 68%)}
.sl-blob-b{top:14vh;right:-16vw;background:radial-gradient(circle at 60% 40%,rgba(13,148,136,.42),rgba(13,148,136,0) 68%)}
.sl-blob-c{bottom:-22vw;left:22vw;background:radial-gradient(circle at 50% 50%,rgba(139,92,246,.34),rgba(139,92,246,0) 70%)}
.sl-grain{position:absolute;inset:0;opacity:.05;background-image:radial-gradient(rgba(15,23,42,.55) 1px,transparent 1px);background-size:3px 3px}
html[data-sl-theme="dark"] .sl-blob{opacity:.4}
html[data-sl-theme="dark"] .sl-grain{opacity:.06;background-image:radial-gradient(rgba(226,232,240,.6) 1px,transparent 1px)}

@media (prefers-reduced-motion:no-preference){
  .sl-blob{animation:sl-drift 28s var(--sl-ease) infinite alternate}
  .sl-blob-b{animation-duration:36s;animation-delay:-9s}
  .sl-blob-c{animation-duration:44s;animation-delay:-18s}
}
@keyframes sl-drift{
  0%{transform:translate3d(0,0,0) scale(1)}
  50%{transform:translate3d(5vw,4vh,0) scale(1.12)}
  100%{transform:translate3d(-4vw,-3vh,0) scale(.94)}
}

/* ---------------------------------------------------------- glass cards */
[data-sl-card="lift"]{transition:transform .35s var(--sl-ease),box-shadow .35s var(--sl-ease),border-color .35s var(--sl-ease);will-change:transform}
@media (hover:hover){
  [data-sl-card="lift"]:hover{transform:translateY(-4px);border-color:rgba(37,99,235,.38)!important;box-shadow:0 20px 44px -16px rgba(15,23,42,.32)!important}
}
[data-sl-modal]{animation:sl-pop .32s var(--sl-ease) both}
@keyframes sl-pop{from{opacity:0;transform:translateY(14px) scale(.97)}to{opacity:1;transform:translateY(0) scale(1)}}
[data-sl-toast]{animation:sl-toast-in .32s var(--sl-ease) both}
@keyframes sl-toast-in{from{opacity:0;transform:translateY(-8px) scale(.98)}to{opacity:1;transform:translateY(0) scale(1)}}

/* --------------------------------------------------------------- buttons */
[data-sl-btn]{transition:transform .24s var(--sl-ease),box-shadow .24s var(--sl-ease),filter .24s var(--sl-ease),background-color .24s var(--sl-ease)}
[data-sl-btn="primary"]{background-image:linear-gradient(135deg,var(--sl-accent) 0%,var(--sl-accent-2) 100%)}
@media (hover:hover){
  [data-sl-btn="primary"]:hover{transform:translateY(-1.5px);box-shadow:0 12px 26px -10px var(--sl-accent);filter:saturate(1.12) brightness(1.04)}
  [data-sl-btn="secondary"]:hover,[data-sl-btn="ghost"]:hover{border-color:var(--sl-accent)!important;background-color:rgba(37,99,235,.07)}
}
[data-sl-btn="primary"]:active,[data-sl-btn="secondary"]:active,[data-sl-btn="ghost"]:active,[data-sl-btn="danger"]:active{transform:scale(.975);box-shadow:none}
[data-sl-btn]:focus-visible{outline:2px solid var(--sl-accent);outline-offset:2px}

/* ------------------------------------------------------------- app nav */
[data-sl-nav]{transition:background-color .24s var(--sl-ease),transform .24s var(--sl-ease)}
@media (hover:hover){
  [data-sl-nav]:hover{background-color:rgba(255,255,255,.07)}
  [data-sl-nav][data-sl-active="true"]:hover{background-color:rgba(59,130,246,.26)}
}

/* ------------------------------------------------------------ text links */
[data-sl-link]{position:relative;transition:opacity .24s var(--sl-ease)}
[data-sl-link]::after{content:"";position:absolute;left:0;right:100%;bottom:-3px;height:2px;border-radius:2px;background:linear-gradient(90deg,var(--sl-accent),var(--sl-accent-2));transition:right .32s var(--sl-ease)}
@media (hover:hover){
  [data-sl-link]:hover::after{right:0}
  [data-sl-link]:hover{opacity:.92}
}

/* ---------------------------------------------------------- gradient text */
.sl-grad-text{background-image:linear-gradient(112deg,var(--sl-accent) 6%,var(--sl-accent-2) 52%,#8b5cf6 96%);-webkit-background-clip:text;background-clip:text;color:transparent;-webkit-text-fill-color:transparent}

/* ----------------------------------------------------------- cursor ring */
.sl-cursor,.sl-cursor-dot{position:fixed;top:0;left:0;border-radius:999px;pointer-events:none;z-index:2147483647;opacity:0;will-change:transform}
.sl-cursor{width:30px;height:30px;margin:-15px 0 0 -15px;border:1.5px solid var(--sl-accent);background:rgba(37,99,235,.06);transition:width .22s var(--sl-ease),height .22s var(--sl-ease),margin .22s var(--sl-ease),background-color .22s var(--sl-ease),border-color .22s var(--sl-ease),opacity .2s linear}
.sl-cursor.is-on{width:46px;height:46px;margin:-23px 0 0 -23px;border-color:var(--sl-accent-2);background:rgba(13,148,136,.11)}
.sl-cursor.is-down{width:24px;height:24px;margin:-12px 0 0 -12px}
.sl-cursor-dot{width:5px;height:5px;margin:-2.5px 0 0 -2.5px;background:var(--sl-accent)}

@media (hover:none), (pointer:coarse){.sl-cursor,.sl-cursor-dot{display:none}}
@media (prefers-reduced-motion:reduce){
  .sl-blob{animation:none!important}
  .sl-cursor,.sl-cursor-dot{display:none}
  [data-sl-card="lift"],[data-sl-btn]{transition:none}
}
`;

/** Inject the global stylesheet once and keep theme CSS variables in sync. */
function useAmbientCss() {
  const { mode, colors } = useTheme();
  useEffect(() => {
    if (Platform.OS !== 'web') return;
    let el = document.getElementById(STYLE_ID) as HTMLStyleElement | null;
    if (!el) {
      el = document.createElement('style');
      el.id = STYLE_ID;
      el.textContent = CSS;
      document.head.appendChild(el);
    }
    document.documentElement.setAttribute('data-sl-theme', mode);
    document.documentElement.style.setProperty('--sl-accent', colors.primary);
    document.documentElement.style.setProperty('--sl-accent-2', colors.teal);
    // Keep the browser chrome (mobile address bar) in sync with the app bg.
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute('content', colors.pageBg);
  }, [mode, colors.primary, colors.teal, colors.pageBg]);
}

/** Smooth dot + trailing ring. Native cursor stays visible for accessibility. */
function CursorFollower() {
  const reduced = useReducedMotion();
  useEffect(() => {
    if (Platform.OS !== 'web' || reduced) return;
    if (typeof window === 'undefined') return;
    if (!window.matchMedia?.('(pointer: fine)').matches) return;

    const ring = document.createElement('div');
    const dot = document.createElement('div');
    ring.className = 'sl-cursor';
    dot.className = 'sl-cursor-dot';
    ring.setAttribute('aria-hidden', 'true');
    dot.setAttribute('aria-hidden', 'true');
    document.body.appendChild(ring);
    document.body.appendChild(dot);

    let targetX = window.innerWidth / 2;
    let targetY = window.innerHeight / 2;
    let x = targetX;
    let y = targetY;
    let visible = false;
    let running = false;
    let raf = 0;
    let interactive = false;

    const paint = (node: HTMLElement, px: number, py: number) => {
      node.style.transform = `translate3d(${px}px, ${py}px, 0)`;
    };

    const tick = () => {
      x += (targetX - x) * 0.18;
      y += (targetY - y) * 0.18;
      paint(ring, x, y);
      paint(dot, targetX, targetY);
      if (Math.abs(targetX - x) > 0.08 || Math.abs(targetY - y) > 0.08) {
        raf = requestAnimationFrame(tick);
      } else {
        running = false;
      }
    };

    const kick = () => {
      if (running) return;
      running = true;
      raf = requestAnimationFrame(tick);
    };

    const show = () => {
      if (visible) return;
      visible = true;
      ring.style.opacity = '1';
      dot.style.opacity = '1';
    };

    const hide = () => {
      visible = false;
      ring.style.opacity = '0';
      dot.style.opacity = '0';
    };

    const onMove = (e: MouseEvent) => {
      targetX = e.clientX;
      targetY = e.clientY;
      show();
      const target = e.target as Element | null;
      const onInteractive = !!target?.closest?.(
        'a,button,input,textarea,select,[role="button"],[role="tab"],[role="link"],[data-sl-card="lift"]',
      );
      if (onInteractive !== interactive) {
        interactive = onInteractive;
        ring.classList.toggle('is-on', interactive);
      }
      kick();
    };

    const onDown = () => ring.classList.add('is-down');
    const onUp = () => ring.classList.remove('is-down');
    const onLeave = () => hide();

    window.addEventListener('mousemove', onMove, { passive: true });
    window.addEventListener('mousedown', onDown, { passive: true });
    window.addEventListener('mouseup', onUp, { passive: true });
    document.documentElement.addEventListener('mouseleave', onLeave);

    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('mousemove', onMove);
      window.removeEventListener('mousedown', onDown);
      window.removeEventListener('mouseup', onUp);
      document.documentElement.removeEventListener('mouseleave', onLeave);
      ring.remove();
      dot.remove();
    };
  }, [reduced]);
  return null;
}

export function Ambient() {
  useAmbientCss();
  const { colors, mode } = useTheme();

  if (Platform.OS !== 'web') {
    // Native: soft colour orbs; no DOM, no extra native modules.
    return (
      <View pointerEvents="none" style={StyleSheet.absoluteFill as never}>
        <View
          style={{
            position: 'absolute',
            top: -140,
            left: -120,
            width: 360,
            height: 360,
            borderRadius: 180,
            backgroundColor: colors.primary,
            opacity: mode === 'dark' ? 0.16 : 0.1,
          }}
        />
        <View
          style={{
            position: 'absolute',
            bottom: -160,
            right: -130,
            width: 380,
            height: 380,
            borderRadius: 190,
            backgroundColor: colors.teal,
            opacity: mode === 'dark' ? 0.12 : 0.08,
          }}
        />
      </View>
    );
  }

  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill as never}>
      {React.createElement(
        'div',
        { className: 'sl-aurora', 'aria-hidden': 'true' },
        React.createElement('div', { className: 'sl-blob sl-blob-a' }),
        React.createElement('div', { className: 'sl-blob sl-blob-b' }),
        React.createElement('div', { className: 'sl-blob sl-blob-c' }),
        React.createElement('div', { className: 'sl-grain' }),
      )}
      {React.createElement(CursorFollower)}
    </View>
  );
}
