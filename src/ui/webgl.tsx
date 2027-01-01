import { Component, useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { Icon } from './Icon';

/**
 * Helpers for surviving WebGL context loss ("THREE.WebGLRenderer: Context
 * Lost"). The browser can drop the GPU context at any time (tab backgrounding,
 * driver reset, too many contexts). We listen on the canvas, prevent the
 * default so the browser may restore it, and surface a clear message with a
 * button that rebuilds the canvas when the context does not come back.
 */

export interface GLLossHandlers {
  onLost: () => void;
  onRestored: () => void;
}

/** Attach context loss listeners to a renderer's canvas. Returns a cleanup. */
export function watchGLContext(gl: import('three').WebGLRenderer, handlers: GLLossHandlers): () => void {
  const el = gl.domElement;
  const onLost = (e: Event) => {
    // Calling preventDefault tells the browser we want a contextrestored event.
    e.preventDefault();
    handlers.onLost();
  };
  const onRestored = () => handlers.onRestored();
  el.addEventListener('webglcontextlost', onLost, false);
  el.addEventListener('webglcontextrestored', onRestored, false);
  return () => {
    el.removeEventListener('webglcontextlost', onLost, false);
    el.removeEventListener('webglcontextrestored', onRestored, false);
  };
}

/** Try to ask the browser to restore the lost context (works in Chrome/Firefox). */
export function tryForceRestore(gl: import('three').WebGLRenderer | null): void {
  const anyGl = gl as unknown as { forceContextRestore?: () => void } | null;
  try {
    anyGl?.forceContextRestore?.();
  } catch {
    /* not supported: the caller falls back to rebuilding the canvas */
  }
}

/**
 * Hook for small 3D views (title runner, athlete card, creation preview,
 * globe): tracks context loss, catches render errors and rebuilds the canvas
 * when the player taps "Restore 3D view".
 */
export function useGLGuard() {
  const [lost, setLost] = useState(false);
  const [key, setKey] = useState(0);
  const glRef = useRef<import('three').WebGLRenderer | null>(null);
  const unwatchRef = useRef<(() => void) | null>(null);

  useEffect(() => {
    return () => {
      unwatchRef.current?.();
      unwatchRef.current = null;
    };
  }, [key]);

  const onCreated = useCallback(({ gl }: { gl: import('three').WebGLRenderer }) => {
    glRef.current = gl;
    unwatchRef.current?.();
    unwatchRef.current = watchGLContext(gl, {
      onLost: () => setLost(true),
      onRestored: () => setLost(false),
    });
  }, []);

  const onError = useCallback(() => setLost(true), []);

  const restore = useCallback(() => {
    const gl = glRef.current;
    if (gl) tryForceRestore(gl);
    setLost(false);
    setKey((k) => k + 1);
  }, []);

  return { lost, key, onCreated, onError, restore };
}

/** Catches errors thrown while a 3D canvas mounts or renders. */
export class GLBoundary extends Component<{ children: ReactNode; onError?: (message: string) => void; resetKey?: number }, { failed: boolean }> {
  state = { failed: false };

  static getDerivedStateFromError(): { failed: boolean } {
    return { failed: true };
  }

  componentDidCatch(error: unknown): void {
    this.props.onError?.(error instanceof Error ? error.message : 'The 3D view could not start.');
  }

  componentDidUpdate(prev: { resetKey?: number }): void {
    if (this.state.failed && prev.resetKey !== this.props.resetKey) {
      this.setState({ failed: false });
    }
  }

  render(): ReactNode {
    if (this.state.failed) return null;
    return this.props.children;
  }
}

interface GLFallbackProps {
  title?: string;
  message?: string;
  onRestore?: () => void;
  restoreLabel?: string;
  onQuit?: () => void;
  quitLabel?: string;
  /** `fill` covers the nearest positioned parent; `fixed` covers the screen. */
  mode?: 'fill' | 'fixed';
  zClass?: string;
  compact?: boolean;
}

/** Message shown when the 3D view has lost its graphics context. */
export function GLFallback({
  title = '3D graphics were interrupted',
  message = 'The browser lost the graphics connection (WebGL context lost). Your progress is safe. Restore the 3D view to continue.',
  onRestore,
  restoreLabel = 'Restore 3D view',
  onQuit,
  quitLabel = 'Back to Hub',
  mode = 'fill',
  zClass = 'z-40',
  compact = false,
}: GLFallbackProps) {
  return (
    <div
      role="alert"
      className={`${mode === 'fixed' ? 'fixed' : 'absolute'} inset-0 ${zClass} grid place-items-center bg-ink-950/95 px-4 text-center`}
    >
      <div className={`panel w-full overflow-hidden ${compact ? 'max-w-sm' : 'max-w-md'}`}>
        <div className="pixel-caution h-2 w-full" aria-hidden="true" />
        <div className={compact ? 'p-4' : 'p-5 sm:p-6'}>
          <div className="mx-auto grid h-12 w-12 place-items-center border-[3px] border-gold bg-gold/15 text-gold shadow-[0_3px_0_0_#030212]">
            <Icon name="camera" className="h-6 w-6" />
          </div>
          <h2 className={`h-display mt-3 ${compact ? 'text-2xl' : 'text-3xl'} text-chalk`}>{title}</h2>
          <p className="mt-1.5 text-sm leading-snug text-chalk/70">{message}</p>
          <div className="mt-4 flex flex-col gap-2 sm:flex-row sm:justify-center">
            {onRestore && (
              <button type="button" className="btn-lime !py-2.5 !text-sm" onClick={onRestore}>
                <Icon name="refresh" className="h-4 w-4" /> {restoreLabel}
              </button>
            )}
            {onQuit && (
              <button type="button" className="btn-ghost !py-2.5 !text-sm" onClick={onQuit}>
                <Icon name="exit" className="h-4 w-4" /> {quitLabel}
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
