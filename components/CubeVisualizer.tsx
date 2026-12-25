import React, { useRef } from 'react';
import { Cubie, ColorData, FacePosition, Axis } from '../types';
import { colorToString, inferCubeSize } from '../utils/cubeLogic';

interface Props {
  cubies: Cubie[];
  rotation: { x: number; y: number };
  onApplyColor: (cubieId: number, face: FacePosition, color: ColorData) => void;
  onFaceClick?: (cubieId: number, face: FacePosition) => void;
  animating: { axis: Axis; layers: number[]; amount: number; active: boolean } | null;
  baseColor: ColorData;
  duration: number; // Animation duration in ms
  backFaceOpacity: number;
  zoom: number;
  isPerspective: boolean;
}

const CubeVisualizer: React.FC<Props> = ({ cubies, rotation, onApplyColor, onFaceClick, animating, baseColor, duration, backFaceOpacity, zoom, isPerspective }) => {
  const containerRef = useRef<HTMLDivElement>(null);

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    e.dataTransfer.dropEffect = 'copy';
  };

  const handleDrop = (e: React.DragEvent, cubieId: number, face: FacePosition) => {
    e.preventDefault();
    e.stopPropagation();
    try {
      const data = e.dataTransfer.getData('application/json');
      const color = JSON.parse(data) as ColorData;
      onApplyColor(cubieId, face, color);
    } catch (err) {
      console.error("Invalid color data dropped");
    }
  };

  const handleClick = (e: React.MouseEvent, cubieId: number, face: FacePosition) => {
      e.stopPropagation();
      if (onFaceClick) {
          onFaceClick(cubieId, face);
      }
  };

  // Keep the whole cube the same overall size (180px) whatever N is:
  // 3x3 -> 60px cubies (as before), 4x4 -> 45px cubies
  const cubeSize = inferCubeSize(cubies) ?? 3;
  const CUBIE_SIZE = 180 / cubeSize;
  const SPACING = CUBIE_SIZE;

  const baseColorStr = colorToString(baseColor);

  const getTransform = (cubie: Cubie) => {
    const xPos = cubie.x * SPACING;
    const yPos = -cubie.y * SPACING; 
    const zPos = cubie.z * SPACING;

    const isAnimating = animating && animating.layers.includes(cubie[animating.axis]);

    if (isAnimating) {
        const { axis, amount, active } = animating;
        
        const px = 0; const py = 0; const pz = 0;
        const rx = xPos - px;
        const ry = yPos - py;
        const rz = zPos - pz;

        let angle = active ? amount * 90 : 0;
        if (axis === 'y') angle = -angle;

        const rotateStr = 
            axis === 'x' ? `rotateX(${angle}deg)` :
            axis === 'y' ? `rotateY(${angle}deg)` :
            `rotateZ(${angle}deg)`;

        return `translate3d(${px}px, ${py}px, ${pz}px) ${rotateStr} translate3d(${rx}px, ${ry}px, ${rz}px)`;
    }

    return `translate3d(${xPos}px, ${yPos}px, ${zPos}px)`;
  };

  return (
    <div 
        className="relative w-full h-full flex items-center justify-center overflow-hidden select-none"
        style={{ perspective: isPerspective ? '800px' : '5000px' }}
    >
      <style>{`
        .cube-container {
          transform-style: preserve-3d;
          transition: transform 0.1s linear;
        }
        .cubie {
          position: absolute;
          width: ${CUBIE_SIZE}px;
          height: ${CUBIE_SIZE}px;
          margin-left: -${CUBIE_SIZE / 2}px; 
          margin-top: -${CUBIE_SIZE / 2}px; 
          transform-style: preserve-3d;
          box-sizing: border-box;
        }

        .face {
          position: absolute;
          width: 100%;
          height: 100%;
          transform-style: preserve-3d;
          display: flex;
          align-items: center;
          justify-content: center;
        }
        
        .sticker-layer {
          position: absolute;
          width: 86%;
          height: 86%;
          backface-visibility: hidden;
        }

        .sticker-front {
            z-index: 2;
        }
        
        .sticker-back {
            z-index: 1;
            transform: rotateY(180deg);
        }

        .face.drag-over .sticker-layer {
            box-shadow: inset 0 0 20px cyan;
        }
      `}</style>

      <div
        className="cube-container"
        style={{
          transform: `scale(${zoom}) rotateX(${rotation.x}deg) rotateY(${rotation.y}deg)`,
        }}
        ref={containerRef}
      >
        {cubies.map((cubie) => {
            const transform = getTransform(cubie);
            const isAnimating = animating && animating.layers.includes(cubie[animating.axis]);
            
            const transitionStyle = (isAnimating && animating?.active) 
                ? `transform ${duration}ms cubic-bezier(0.4, 0.0, 0.2, 1)` 
                : 'none';

            return (
              <div
                key={cubie.id}
                className="cubie"
                style={{ 
                    transform,
                    transition: transitionStyle
                }}
              >
                {[
                  { pos: FacePosition.Front, trans: `translateZ(${CUBIE_SIZE/2}px)` },
                  { pos: FacePosition.Back, trans: `rotateY(180deg) translateZ(${CUBIE_SIZE/2}px)` },
                  { pos: FacePosition.Right, trans: `rotateY(90deg) translateZ(${CUBIE_SIZE/2}px)` },
                  { pos: FacePosition.Left, trans: `rotateY(-90deg) translateZ(${CUBIE_SIZE/2}px)` },
                  { pos: FacePosition.Top, trans: `rotateX(90deg) translateZ(${CUBIE_SIZE/2}px)` },
                  { pos: FacePosition.Bottom, trans: `rotateX(-90deg) translateZ(${CUBIE_SIZE/2}px)` },
                ].map((faceDef) => {
                  const sticker = cubie.stickers.find((s) => s.face === faceDef.pos);
                  const stickerColor = sticker ? colorToString(sticker.color) : 'transparent';
                  
                  return (
                    <div
                      key={faceDef.pos}
                      className={`face ${faceDef.pos}`}
                      style={{ 
                          transform: faceDef.trans,
                          backgroundColor: baseColorStr,
                      }}
                      onDragOver={handleDragOver}
                      onDrop={(e) => handleDrop(e, cubie.id, faceDef.pos)}
                      onClick={(e) => handleClick(e, cubie.id, faceDef.pos)}
                      data-cubie-id={cubie.id}
                      data-face={faceDef.pos}
                    >
                        <div
                          className="sticker-layer sticker-front"
                          style={{ 
                              backgroundColor: stickerColor,
                              opacity: 1
                          }}
                        />
                        <div
                          className="sticker-layer sticker-back"
                          style={{ 
                              backgroundColor: stickerColor,
                              opacity: backFaceOpacity
                          }}
                        />
                    </div>
                  );
                })}
              </div>
            );
        })}
      </div>
    </div>
  );
};

export default CubeVisualizer;