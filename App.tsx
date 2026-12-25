import React, { useState, useEffect, useCallback, useRef } from 'react';
import CubeVisualizer from './components/CubeVisualizer';
import UnifiedControlPanel from './components/UnifiedControlPanel';
import { createSolvedCube, rotateLayer, colorToString, parseMove, parseSequence, inferCubeSize } from './utils/cubeLogic';
import { Cubie, ColorData, FacePosition, Axis, DEFAULT_COLORS } from './types';
import { Move, MousePointer2, RefreshCw, Grid3X3, Layers, Expand, Rotate3D, Save, FolderOpen, Play, Terminal, Zap, Rewind, SkipBack, Dumbbell } from 'lucide-react';

const randomVariant = (base: string): string | null => {
    const variants = [null, base, `${base}'`, `${base}2`];
    return variants[Math.floor(Math.random() * variants.length)];
};

const invertSequence = (moves: { axis: Axis; layers: number[]; amount: number }[]) =>
    [...moves].reverse().map(m => ({ ...m, amount: m.amount * -1 }));

const App: React.FC = () => {
  const [cubies, setCubies] = useState<Cubie[]>([]);
  const [cubeSize, setCubeSize] = useState(3);
  const [rotation, setRotation] = useState({ x: -25, y: -45 });
  const [zoom, setZoom] = useState(1.0);
  const [isPerspective, setIsPerspective] = useState(true);
  const [selectedColor, setSelectedColor] = useState<ColorData>({ r: 0, g: 255, b: 255, a: 0.8 });
  const [baseColor, setBaseColor] = useState<ColorData>({ r: 0, g: 0, b: 0, a: 0.4 });
  const [backgroundColor, setBackgroundColor] = useState<ColorData>({ r: 5, g: 5, b: 5, a: 1 });
  const [moveSpeed, setMoveSpeed] = useState(2.0);
  const [backFaceOpacity, setBackFaceOpacity] = useState(0.2);

  const [palette, setPalette] = useState<ColorData[]>([
    { ...DEFAULT_COLORS[FacePosition.Front], name: 'Front (Green)' },
    { ...DEFAULT_COLORS[FacePosition.Right], name: 'Right (Red)' },
    { ...DEFAULT_COLORS[FacePosition.Back], name: 'Back (Blue)' },
    { ...DEFAULT_COLORS[FacePosition.Left], name: 'Left (Orange)' },
    { ...DEFAULT_COLORS[FacePosition.Top], name: 'Top (White)' },
    { ...DEFAULT_COLORS[FacePosition.Bottom], name: 'Bottom (Yellow)' },
    { r: 255, g: 255, b: 255, a: 0, name: 'Glass' },
  ]);

  const [isDragging, setIsDragging] = useState(false);
  const [lastMousePos, setLastMousePos] = useState({ x: 0, y: 0 });

  const [activeToolColor, setActiveToolColor] = useState<ColorData | null>(null);
  const [mousePos, setMousePos] = useState({ x: 0, y: 0 });

  const [draggedColor, setDraggedColor] = useState<ColorData | null>(null);
  const [dragPos, setDragPos] = useState({ x: 0, y: 0 });

  const [sequenceText, setSequenceText] = useState('');
  const [isRunningSequence, setIsRunningSequence] = useState(false);

  const [preMoveType, setPreMoveType] = useState<string | null>(null);
  const [postMoveType, setPostMoveType] = useState<string | null>(null);
  const [awaitingMoveFor, setAwaitingMoveFor] = useState<'pre' | 'post' | null>(null);

  const [animating, setAnimating] = useState<{
    axis: Axis;
    layers: number[];
    amount: number;
    active: boolean;
    duration?: number;
  } | null>(null);

  const animationTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Refs so the keydown handler always sees current values without needing re-registration
  const isRunningSequenceRef = useRef(isRunningSequence);
  const animatingRef = useRef(animating);
  const sequenceTextRef = useRef(sequenceText);
  const preMoveTypeRef = useRef(preMoveType);
  const postMoveTypeRef = useRef(postMoveType);
  const cubeSizeRef = useRef(cubeSize);

  useEffect(() => { isRunningSequenceRef.current = isRunningSequence; }, [isRunningSequence]);
  useEffect(() => { animatingRef.current = animating; }, [animating]);
  useEffect(() => { sequenceTextRef.current = sequenceText; }, [sequenceText]);
  useEffect(() => { preMoveTypeRef.current = preMoveType; }, [preMoveType]);
  useEffect(() => { postMoveTypeRef.current = postMoveType; }, [postMoveType]);
  useEffect(() => { cubeSizeRef.current = cubeSize; }, [cubeSize]);

  // When the cube size changes, drop any pre/post move that doesn't exist on the new size (e.g. M on a 4x4)
  useEffect(() => {
    setAwaitingMoveFor(null);
    setPreMoveType(p => (p !== null && parseMove(p, cubeSize) === null ? null : p));
    setPostMoveType(p => (p !== null && parseMove(p, cubeSize) === null ? null : p));
  }, [cubeSize]);

  useEffect(() => {
    setCubies(createSolvedCube());
  }, []);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
        const target = e.target as HTMLElement;
        if (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA') return;

        const key = e.key;
        if (e.shiftKey && /^Digit[0-9]$/.test(e.code)) {
            const digit = e.code.replace('Digit', '');
            const index = digit === '0' ? 9 : parseInt(digit) - 1;
            if (index < palette.length) {
                const color = palette[index];
                if (activeToolColor === color) {
                    setActiveToolColor(null);
                } else {
                    setActiveToolColor(color);
                    setSelectedColor(color);
                }
            }
        } else if (key === 'Escape') {
            setActiveToolColor(null);
            setAwaitingMoveFor(null);
        } else if (key === 'Enter') {
            // Use refs so this always sees fresh state
            if (isRunningSequenceRef.current || animatingRef.current) return;
            const lines = sequenceTextRef.current.split('\n').map(l => l.trim()).filter(l => l.length > 0);
            if (lines.length === 0) return;

            const allMoves: { axis: Axis; layers: number[]; amount: number }[] = [];

            const pre = preMoveTypeRef.current;
            if (pre) {
                const variant = randomVariant(pre);
                if (variant) {
                    const m = parseMove(variant, cubeSizeRef.current);
                    if (m && m.layers.length > 0) allMoves.push(m);
                }
            }

            const randomLine = lines[Math.floor(Math.random() * lines.length)];
            const lineMoves = parseSequence(randomLine, cubeSizeRef.current);
            invertSequence(lineMoves).forEach(m => { if (m.layers.length > 0) allMoves.push(m); });

            const post = postMoveTypeRef.current;
            if (post) {
                const variant = randomVariant(post);
                if (variant) {
                    const m = parseMove(variant, cubeSizeRef.current);
                    if (m && m.layers.length > 0) allMoves.push(m);
                }
            }

            setCubies(prev => {
                let next = prev;
                for (const move of allMoves) {
                    next = rotateLayer(next, move.axis, move.layers, move.amount);
                }
                return next;
            });
        } else {
            const keyMoveMap: Record<string, string> = {
                '1': "S'", '2': 'E', '5': 'M', '6': 'M', '9': "E'", '0': 'S',
                'q': "z'", 'w': 'B', 'e': "L'", 'r': "l'", 't': 'x', 'y': 'x', 'u': 'r', 'i': 'R', 'o': "B'", 'p': 'z',
                'a': "y'", 's': 'D', 'd': 'L', 'f': "U'", 'g': "F'", 'h': 'F', 'j': 'U', 'k': "R'", 'l': "D'", ';': 'y',
                'z': 'd', 'x': "M'", 'c': "u'", 'v': 'l', 'b': "x'", 'n': "x'", 'm': "r'", ',': 'u', '.': "M'", '/': "d'",
            };
            const mapped = keyMoveMap[e.key.toLowerCase()] ?? keyMoveMap[e.key];
            if (mapped !== undefined) {
                const move = parseMove(mapped, cubeSizeRef.current);
                if (move && move.layers.length > 0) {
                    setCubies(prev => rotateLayer(prev, move.axis, move.layers, move.amount));
                }
            }
        }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [palette, activeToolColor]); // only these two still need to be reactive here

  // Accepts any cube state (presets, saved states) and adopts its size
  const handleCubiesChange = (next: Cubie[]) => {
    const n = inferCubeSize(next);
    if (n === null) return;
    setCubies(next);
    setCubeSize(n);
  };

  const handleSizeChange = (n: number) => {
    if (n === cubeSize || isRunningSequence || animating) return;
    setCubeSize(n);
    setCubies(createSolvedCube(n));
  };

  const handleReset = () => {
     setCubies(createSolvedCube(cubeSize));
     setRotation({ x: -25, y: -45 });
     setZoom(1.0);
  };

  const handleSaveState = () => {
    try {
      localStorage.setItem('chromacube_state', JSON.stringify(cubies));
    } catch (e) {
      console.error("Failed to save state", e);
    }
  };

  const handleLoadState = () => {
    try {
      const saved = localStorage.getItem('chromacube_state');
      if (saved) {
        handleCubiesChange(JSON.parse(saved));
      }
    } catch (e) {
      console.error("Failed to load state", e);
    }
  };

  const handleMouseDown = (e: React.MouseEvent) => {
    const target = e.target as HTMLElement;
    if (
        target.closest('button') ||
        target.closest('.sticker') ||
        target.closest('input') ||
        target.closest('textarea') ||
        target.closest('aside') ||
        target.closest('[draggable]')
    ) return;

    setIsDragging(true);
    setLastMousePos({ x: e.clientX, y: e.clientY });
  };

  const handleGlobalDragStart = () => {
    setIsDragging(false);
  };

  const handleMouseMove = useCallback((e: MouseEvent) => {
    setMousePos({ x: e.clientX, y: e.clientY });

    if ((e.buttons & 1) === 0) {
        if (isDragging) setIsDragging(false);
        return;
    }

    if (isDragging) {
      const deltaX = e.clientX - lastMousePos.x;
      const deltaY = e.clientY - lastMousePos.y;
      setRotation((prev) => ({
        x: Math.max(-90, Math.min(90, prev.x - deltaY * 0.5)),
        y: Math.max(-180, Math.min(180, prev.y + deltaX * 0.5)),
      }));
      setLastMousePos({ x: e.clientX, y: e.clientY });
    }
  }, [isDragging, lastMousePos]);

  const handleMouseUp = () => setIsDragging(false);

  useEffect(() => {
    window.addEventListener('mousemove', handleMouseMove);
    window.addEventListener('mouseup', handleMouseUp);
    return () => {
      window.removeEventListener('mousemove', handleMouseMove);
      window.removeEventListener('mouseup', handleMouseUp);
    };
  }, [handleMouseMove]);

  const handleTouchStart = (e: React.TouchEvent) => {
    const target = e.target as HTMLElement;
    if (
        target.closest('button') ||
        target.closest('input') ||
        target.closest('textarea') ||
        target.closest('aside') ||
        target.closest('[draggable]') ||
        draggedColor
    ) return;

    setIsDragging(true);
    const touch = e.touches[0];
    setLastMousePos({ x: touch.clientX, y: touch.clientY });
  };

  const handleTouchMove = useCallback((e: TouchEvent) => {
    if (isDragging && !draggedColor) {
      if (e.cancelable) e.preventDefault();
      const touch = e.touches[0];
      const deltaX = touch.clientX - lastMousePos.x;
      const deltaY = touch.clientY - lastMousePos.y;
      setRotation((prev) => ({
        x: Math.max(-90, Math.min(90, prev.x - deltaY * 0.5)),
        y: Math.max(-180, Math.min(180, prev.y + deltaX * 0.5)),
      }));
      setLastMousePos({ x: touch.clientX, y: touch.clientY });
    }
  }, [isDragging, lastMousePos, draggedColor]);

  const handleTouchEnd = () => setIsDragging(false);

  const handleColorTouchStart = (e: React.TouchEvent, color: ColorData) => {
    const touch = e.touches[0];
    setDraggedColor(color);
    setDragPos({ x: touch.clientX, y: touch.clientY });
  };

  const handleColorTouchMove = useCallback((e: TouchEvent) => {
    if (draggedColor) {
      if (e.cancelable) e.preventDefault();
      const touch = e.touches[0];
      setDragPos({ x: touch.clientX, y: touch.clientY });
    }
  }, [draggedColor]);

  const handleColorTouchEnd = useCallback((e: TouchEvent) => {
    if (draggedColor) {
       const touch = e.changedTouches[0];
       const target = document.elementFromPoint(touch.clientX, touch.clientY);
       const faceEl = target?.closest('.face') as HTMLElement;

       if (faceEl && faceEl.dataset.cubieId && faceEl.dataset.face) {
           handleApplyColor(
               parseInt(faceEl.dataset.cubieId),
               faceEl.dataset.face as FacePosition,
               draggedColor
           );
       }
       setDraggedColor(null);
    }
  }, [draggedColor]);

  useEffect(() => {
    window.addEventListener('touchmove', handleTouchMove, { passive: false });
    window.addEventListener('touchend', handleTouchEnd);
    window.addEventListener('touchmove', handleColorTouchMove, { passive: false });
    window.addEventListener('touchend', handleColorTouchEnd);

    return () => {
        window.removeEventListener('touchmove', handleTouchMove);
        window.removeEventListener('touchend', handleTouchEnd);
        window.removeEventListener('touchmove', handleColorTouchMove);
        window.removeEventListener('touchend', handleColorTouchEnd);
    };
  }, [handleTouchMove, handleColorTouchMove, handleColorTouchEnd]);

  const triggerMove = (axis: Axis, layers: number[], amount: number, customDuration?: number) => {
    return new Promise<void>((resolve) => {
        if (layers.length === 0) { resolve(); return; }

        const totalDurationMs = customDuration !== undefined ? customDuration * 1000 : 1000 / moveSpeed;

        if ((moveSpeed >= 20 && customDuration === undefined) || totalDurationMs < 20) {
            setCubies(prev => rotateLayer(prev, axis, layers, amount));
            resolve();
            return;
        }

        const startDelay = 10;
        const transitionDuration = totalDurationMs - startDelay;

        setAnimating({ axis, layers, amount, active: false, duration: transitionDuration });
        if (animationTimeoutRef.current) clearTimeout(animationTimeoutRef.current);

        setTimeout(() => {
            setAnimating({ axis, layers, amount, active: true, duration: transitionDuration });
        }, startDelay);

        animationTimeoutRef.current = setTimeout(() => {
            setCubies(prev => rotateLayer(prev, axis, layers, amount));
            setAnimating(null);
            resolve();
        }, totalDurationMs);
    });
  };

  const handleMove = (moveName: string) => {
    // "type" of a move = everything except the trailing count/prime: R2' -> R, 2R' -> 2R, 3Rw2 -> 3Rw
    const baseMatch = moveName.match(/^(\d*[a-zA-Z]+|\.)/);
    const base = baseMatch ? baseMatch[1] : null;

    if (awaitingMoveFor && base) {
        if (parseMove(base, cubeSize) !== null) {
            if (awaitingMoveFor === 'pre') {
                setPreMoveType(base);
            } else {
                setPostMoveType(base);
            }
            setAwaitingMoveFor(null);
            return;
        }
    }

    if (animating) return;

    const move = parseMove(moveName, cubeSize);
    if (!move) return;

    triggerMove(move.axis, move.layers, move.amount);
  };

  const runSequence = async (inverse: boolean = false) => {
    if (isRunningSequence) return;

    let moves = parseSequence(sequenceText, cubeSize);
    if (moves.length === 0) return;

    if (inverse) {
        moves = moves.reverse().map(m => ({ ...m, amount: m.amount * -1 }));
    }

    setIsRunningSequence(true);

    for (const move of moves) {
        await triggerMove(move.axis, move.layers, move.amount, move.duration);
    }

    setIsRunningSequence(false);
  };

  const runInstant = (inverse: boolean = false) => {
    if (isRunningSequence || animating) return;

    let moves = parseSequence(sequenceText, cubeSize);
    if (inverse) {
        moves = moves.reverse().map(m => ({ ...m, amount: m.amount * -1 }));
    }

    setCubies(prev => {
        let next = prev;
        for (const move of moves) {
             next = rotateLayer(next, move.axis, move.layers, move.amount);
        }
        return next;
    });
  };

  // Train: instantly executes pre-move variant + inverse of a random line + post-move variant
  const runTrain = () => {
    if (isRunningSequence || animating) return;

    const lines = sequenceText.split('\n').map(l => l.trim()).filter(l => l.length > 0);
    if (lines.length === 0) return;

    const allMoves: { axis: Axis; layers: number[]; amount: number }[] = [];

    if (preMoveType) {
        const variant = randomVariant(preMoveType);
        if (variant) {
            const m = parseMove(variant, cubeSize);
            if (m && m.layers.length > 0) allMoves.push(m);
        }
    }

    const randomLine = lines[Math.floor(Math.random() * lines.length)];
    const lineMoves = parseSequence(randomLine, cubeSize);
    invertSequence(lineMoves).forEach(m => { if (m.layers.length > 0) allMoves.push(m); });

    if (postMoveType) {
        const variant = randomVariant(postMoveType);
        if (variant) {
            const m = parseMove(variant, cubeSize);
            if (m && m.layers.length > 0) allMoves.push(m);
        }
    }

    setCubies(prev => {
        let next = prev;
        for (const move of allMoves) {
            next = rotateLayer(next, move.axis, move.layers, move.amount);
        }
        return next;
    });
  };

  const handleApplyColor = (cubieId: number, face: FacePosition, color: ColorData) => {
    setCubies(prev => prev.map(c => {
      if (c.id !== cubieId) return c;
      return {
        ...c,
        stickers: c.stickers.map(s =>
          s.face === face ? { ...s, color } : s
        )
      };
    }));
  };

  const handleFaceClick = (cubieId: number, face: FacePosition) => {
    if (activeToolColor) {
        handleApplyColor(cubieId, face, activeToolColor);
    }
  };

  const renderButton = (move: string) => (
    <button
        key={move}
        onClick={() => handleMove(move)}
        disabled={isRunningSequence && !awaitingMoveFor}
        className={`btn-notation disabled:opacity-50 disabled:cursor-not-allowed ${awaitingMoveFor ? 'ring-1 ring-cyan-400/50 hover:ring-cyan-400' : ''}`}
        title={move}
        style={move.length > 3 ? { fontSize: '8px' } : undefined}
    >
        {move}
    </button>
  );

  return (
    <div
        className="flex h-screen w-full text-white font-sans overflow-hidden select-none touch-none transition-colors duration-500"
        style={{ backgroundColor: colorToString(backgroundColor) }}
    >
      <main
        className="flex-1 relative cursor-move flex items-center justify-center touch-none"
        onMouseDown={handleMouseDown}
        onDragStart={handleGlobalDragStart}
        onTouchStart={handleTouchStart}
        style={{ cursor: activeToolColor ? 'none' : 'move' }}
      >
        <aside className="absolute left-8 top-8 bottom-8 z-20 flex flex-col pointer-events-none">
             <div className="pointer-events-auto h-full flex flex-col">
                <UnifiedControlPanel
                    baseColor={baseColor}
                    onBaseColorChange={setBaseColor}
                    moveSpeed={moveSpeed}
                    onMoveSpeedChange={setMoveSpeed}
                    rotation={rotation}
                    onCameraChange={setRotation}
                    onCameraReset={handleReset}
                    selectedColor={selectedColor}
                    onSelectedColorChange={setSelectedColor}
                    palette={palette}
                    onPaletteChange={setPalette}
                    onTouchDragStart={handleColorTouchStart}
                    backgroundColor={backgroundColor}
                    onApplyToBackground={(color) => setBackgroundColor(color)}
                    backFaceOpacity={backFaceOpacity}
                    onBackFaceOpacityChange={setBackFaceOpacity}
                    zoom={zoom}
                    onZoomChange={setZoom}
                    activeToolColor={activeToolColor}
                    cubies={cubies}
                    onCubiesChange={handleCubiesChange}
                    isPerspective={isPerspective}
                    onPerspectiveChange={setIsPerspective}
                />
             </div>
        </aside>

        <div className="absolute top-8 right-8 z-10 flex gap-4 pointer-events-none">
            <div className="bg-black/40 backdrop-blur-md border border-white/10 px-3 py-1.5 rounded-full flex items-center gap-2 text-[10px] text-neutral-400 font-mono">
                <Move size={12} className="text-cyan-400" /> ROTATE VIEW
            </div>
            <div className="bg-black/40 backdrop-blur-md border border-white/10 px-3 py-1.5 rounded-full flex items-center gap-2 text-[10px] text-neutral-400 font-mono">
                 <MousePointer2 size={12} className="text-cyan-400" /> DRAG COLORS / KEYS 1-0
            </div>
            <div className="pointer-events-auto bg-neutral-900/80 backdrop-blur-md border border-white/10 rounded-full flex items-center p-0.5 font-mono text-[10px]">
                {[3, 4].map(n => (
                    <button
                        key={n}
                        onClick={() => handleSizeChange(n)}
                        disabled={isRunningSequence || !!animating}
                        className={`px-2.5 h-7 rounded-full transition-all disabled:opacity-50 disabled:cursor-not-allowed ${
                            cubeSize === n ? 'bg-cyan-500/20 text-cyan-300' : 'text-neutral-400 hover:text-cyan-400'
                        }`}
                        title={`${n}x${n}x${n} cube (resets the cube)`}
                    >
                        {n}x{n}
                    </button>
                ))}
            </div>
             <button
                onClick={handleSaveState}
                className="pointer-events-auto bg-neutral-900/80 hover:bg-neutral-800 backdrop-blur-md border border-white/10 w-8 h-8 rounded-full flex items-center justify-center text-neutral-400 hover:text-cyan-400 transition-all hover:scale-110 active:scale-95"
                title="Save State"
            >
                 <Save size={14} />
            </button>
             <button
                onClick={handleLoadState}
                className="pointer-events-auto bg-neutral-900/80 hover:bg-neutral-800 backdrop-blur-md border border-white/10 w-8 h-8 rounded-full flex items-center justify-center text-neutral-400 hover:text-cyan-400 transition-all hover:scale-110 active:scale-95"
                title="Load State"
            >
                 <FolderOpen size={14} />
            </button>
             <button
                onClick={handleReset}
                className="pointer-events-auto bg-cyan-950/50 hover:bg-cyan-900/80 backdrop-blur-md border border-cyan-500/30 w-8 h-8 rounded-full flex items-center justify-center text-cyan-400 transition-all hover:scale-110 active:scale-95"
                title="Reset Cube"
            >
                 <RefreshCw size={14} />
            </button>
        </div>

        <CubeVisualizer
          cubies={cubies}
          rotation={rotation}
          onApplyColor={handleApplyColor}
          onFaceClick={handleFaceClick}
          animating={animating}
          baseColor={baseColor}
          duration={animating?.duration ?? (1000 / moveSpeed)}
          backFaceOpacity={backFaceOpacity}
          zoom={zoom}
          isPerspective={isPerspective}
        />

        {activeToolColor && (
            <div
                className="fixed z-50 pointer-events-none rounded-md shadow-lg border border-white/50 flex items-center justify-center"
                style={{
                    left: mousePos.x,
                    top: mousePos.y,
                    width: '24px',
                    height: '24px',
                    transform: 'translate(10px, 10px)',
                    backgroundColor: colorToString(activeToolColor),
                }}
            >
                <div className="absolute -top-1 -left-1 w-2 h-2 bg-white rounded-full shadow-sm" />
            </div>
        )}
      </main>

      <aside className="absolute right-8 top-32 z-20 flex flex-col gap-3 max-h-[80vh] overflow-y-auto custom-scrollbar pr-1">
        <div className="control-group">
            <div className="flex items-center gap-2 mb-2 pb-1 border-b border-white/5">
                <Terminal size={12} className="text-green-400"/>
                <span className="control-header">Sequence</span>
            </div>
            <div className="flex gap-2 items-start">
                <textarea
                    value={sequenceText}
                    onChange={(e) => setSequenceText(e.target.value)}
                    placeholder={cubeSize === 3 ? "R2 U' M2' u2" : "R2 U' 2R Rw2 3Rw'"}
                    className="flex-1 w-full bg-black/40 border border-white/10 rounded px-2 py-2 text-[11px] font-mono text-cyan-400 placeholder-neutral-600 focus:outline-none focus:border-cyan-500/50 resize-y min-h-[80px]"
                    onKeyDown={(e) => {
                        if (e.key === 'Enter' && !e.shiftKey) {
                            e.preventDefault();
                            runSequence(false);
                        }
                    }}
                />
                <div className="flex flex-col gap-2">
                    {/* Row 1: Play + Rewind */}
                    <div className="flex gap-1">
                        <button
                            onClick={() => runSequence(false)}
                            disabled={isRunningSequence || !sequenceText}
                            className="w-8 h-8 flex shrink-0 items-center justify-center rounded bg-green-900/50 text-green-400 border border-green-700/50 hover:bg-green-800 hover:text-green-300 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                            title="Play Sequence"
                        >
                            <Play size={12} fill="currentColor" />
                        </button>
                        <button
                            onClick={() => runSequence(true)}
                            disabled={isRunningSequence || !sequenceText}
                            className="w-8 h-8 flex shrink-0 items-center justify-center rounded bg-red-900/50 text-red-400 border border-red-700/50 hover:bg-red-800 hover:text-red-300 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                            title="Play Inverse Sequence"
                        >
                            <Rewind size={12} fill="currentColor" />
                        </button>
                    </div>
                    {/* Row 2: Zap + SkipBack */}
                    <div className="flex gap-1">
                        <button
                            onClick={() => runInstant(false)}
                            disabled={isRunningSequence || !sequenceText || !!animating}
                            className="w-8 h-8 flex shrink-0 items-center justify-center rounded bg-yellow-900/50 text-yellow-400 border border-yellow-700/50 hover:bg-yellow-800 hover:text-yellow-300 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                            title="Instant Execution"
                        >
                            <Zap size={12} fill="currentColor" />
                        </button>
                        <button
                            onClick={() => runInstant(true)}
                            disabled={isRunningSequence || !sequenceText || !!animating}
                            className="w-8 h-8 flex shrink-0 items-center justify-center rounded bg-orange-900/50 text-orange-400 border border-orange-700/50 hover:bg-orange-800 hover:text-orange-300 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                            title="Instant Inverse Execution"
                        >
                            <SkipBack size={12} fill="currentColor" />
                        </button>
                    </div>
                    {/* Row 3: Pre-move + Post-move */}
                    <div className="flex gap-1">
                        <button
                            onClick={() => setAwaitingMoveFor(prev => prev === 'pre' ? null : 'pre')}
                            className={`w-8 h-8 flex shrink-0 items-center justify-center rounded border transition-all font-mono text-[11px] font-bold
                                ${awaitingMoveFor === 'pre'
                                    ? 'bg-cyan-500/30 text-cyan-300 border-cyan-400 shadow-[0_0_8px_rgba(0,255,255,0.4)] animate-pulse'
                                    : 'bg-neutral-800/60 text-neutral-300 border-white/10 hover:bg-neutral-700 hover:text-cyan-400 hover:border-cyan-500/40'
                                }`}
                            title={preMoveType ? `Pre-move: ${preMoveType} (click to reassign)` : 'Set Pre-move (click, then pick a move below)'}
                        >
                            {preMoveType ?? '.'}
                        </button>
                        <button
                            onClick={() => setAwaitingMoveFor(prev => prev === 'post' ? null : 'post')}
                            className={`w-8 h-8 flex shrink-0 items-center justify-center rounded border transition-all font-mono text-[11px] font-bold
                                ${awaitingMoveFor === 'post'
                                    ? 'bg-cyan-500/30 text-cyan-300 border-cyan-400 shadow-[0_0_8px_rgba(0,255,255,0.4)] animate-pulse'
                                    : 'bg-neutral-800/60 text-neutral-300 border-white/10 hover:bg-neutral-700 hover:text-cyan-400 hover:border-cyan-500/40'
                                }`}
                            title={postMoveType ? `Post-move: ${postMoveType} (click to reassign)` : 'Set Post-move (click, then pick a move below)'}
                        >
                            {postMoveType ?? '.'}
                        </button>
                    </div>
                    {/* Row 4: Train */}
                    <button
                        onClick={runTrain}
                        disabled={isRunningSequence || !sequenceText || !!animating}
                        className="w-full h-8 flex items-center justify-center gap-1 rounded bg-violet-900/50 text-violet-300 border border-violet-700/50 hover:bg-violet-800 hover:text-violet-200 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                        title="Train: pre-move → random inverse line → post-move (instant)"
                    >
                        <Dumbbell size={12} />
                    </button>
                </div>
            </div>
        </div>

        <div className="control-group">
            <div className="flex items-center gap-2 mb-2 pb-1 border-b border-white/5">
                <Grid3X3 size={12} className="text-cyan-400"/>
                <span className="control-header">Basic</span>
            </div>
            <div className="grid grid-cols-4 gap-2">
                {['U', "U'", 'F', "F'"].map(renderButton)}
                {['D', "D'", 'B', "B'"].map(renderButton)}
                {['R', "R'", 'L', "L'"].map(renderButton)}
            </div>
        </div>

        {cubeSize === 3 ? (
        <div className="control-group">
            <div className="flex items-center gap-2 mb-2 pb-1 border-b border-white/5">
                <Layers size={12} className="text-purple-400"/>
                <span className="control-header">Slices</span>
            </div>
            <div className="grid grid-cols-6 gap-2">
                {['M', "M'", 'E', "E'", 'S', "S'"].map(renderButton)}
            </div>
        </div>
        ) : (
        <div className="control-group">
            <div className="flex items-center gap-2 mb-2 pb-1 border-b border-white/5">
                <Layers size={12} className="text-purple-400"/>
                <span className="control-header">Inner Slices</span>
            </div>
            <div className="grid grid-cols-4 gap-2">
                {['2U', "2U'", '2D', "2D'"].map(renderButton)}
                {['2R', "2R'", '2L', "2L'"].map(renderButton)}
                {['2F', "2F'", '2B', "2B'"].map(renderButton)}
            </div>
        </div>
        )}

        <div className="control-group">
            <div className="flex items-center gap-2 mb-2 pb-1 border-b border-white/5">
                <Expand size={12} className="text-emerald-400"/>
                <span className="control-header">Wide</span>
            </div>
            <div className="grid grid-cols-4 gap-2">
                {['u', "u'", 'f', "f'"].map(renderButton)}
                {['d', "d'", 'b', "b'"].map(renderButton)}
                {['r', "r'", 'l', "l'"].map(renderButton)}
            </div>
        </div>

        {cubeSize !== 3 && (
        <div className="control-group">
            <div className="flex items-center gap-2 mb-2 pb-1 border-b border-white/5">
                <Expand size={12} className="text-teal-400"/>
                <span className="control-header">Wide x3</span>
            </div>
            <div className="grid grid-cols-4 gap-2">
                {['3Uw', "3Uw'", '3Dw', "3Dw'"].map(renderButton)}
                {['3Rw', "3Rw'", '3Lw', "3Lw'"].map(renderButton)}
                {['3Fw', "3Fw'", '3Bw', "3Bw'"].map(renderButton)}
            </div>
        </div>
        )}

        <div className="control-group">
            <div className="flex items-center gap-2 mb-2 pb-1 border-b border-white/5">
                <Rotate3D size={12} className="text-orange-400"/>
                <span className="control-header">Rotate</span>
            </div>
            <div className="grid grid-cols-6 gap-2">
                 {['x', "x'", 'y', "y'", 'z', "z'", '.'].map(renderButton)}
            </div>
        </div>

      </aside>

      {draggedColor && (
        <div
            className="fixed z-50 pointer-events-none rounded-lg shadow-2xl border border-white/50"
            style={{
                left: dragPos.x,
                top: dragPos.y,
                width: '60px',
                height: '60px',
                transform: 'translate(-50%, -50%)',
                backgroundColor: colorToString(draggedColor)
            }}
        />
      )}

      <style>{`
        .control-group {
            @apply bg-neutral-900/80 backdrop-blur-md border border-white/5 p-3 rounded-xl shadow-2xl flex flex-col;
        }
        .control-header {
            @apply text-[10px] font-bold text-neutral-400 uppercase tracking-widest;
        }
        .btn-notation {
            @apply w-8 h-8 rounded-lg bg-white/5 hover:bg-cyan-500/20 text-neutral-300 hover:text-cyan-400 border border-transparent hover:border-cyan-500/50 transition-all active:scale-95 flex items-center justify-center font-mono text-[11px] font-bold;
        }
      `}</style>
    </div>
  );
};

export default App;