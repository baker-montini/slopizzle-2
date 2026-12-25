import React, { useState } from 'react';
import { ColorData, DEFAULT_COLORS, FacePosition } from '../types';
import { colorToString } from '../utils/cubeLogic';
import { Plus, Palette } from 'lucide-react';

interface Props {
  selectedColor: ColorData;
  onColorChange: (c: ColorData) => void;
}

const ColorPickerPanel: React.FC<Props> = ({ selectedColor, onColorChange }) => {
  const [palette, setPalette] = useState<ColorData[]>([
    { ...DEFAULT_COLORS[FacePosition.Front], name: 'Front (Green)' },
    { ...DEFAULT_COLORS[FacePosition.Right], name: 'Right (Red)' },
    { ...DEFAULT_COLORS[FacePosition.Back], name: 'Back (Blue)' },
    { ...DEFAULT_COLORS[FacePosition.Left], name: 'Left (Orange)' },
    { ...DEFAULT_COLORS[FacePosition.Top], name: 'Top (White)' },
    { ...DEFAULT_COLORS[FacePosition.Bottom], name: 'Bottom (Yellow)' },
    { r: 255, g: 255, b: 255, a: 0.1, name: 'Glass' },
  ]);

  const updateColor = (key: keyof ColorData, value: number) => {
    onColorChange({ ...selectedColor, [key]: value });
  };

  const handleDragStart = (e: React.DragEvent, color: ColorData) => {
    e.dataTransfer.setData('application/json', JSON.stringify(color));
    e.dataTransfer.effectAllowed = 'copy';
  };

  return (
    <div className="bg-neutral-900/80 backdrop-blur-xl border border-neutral-700/50 rounded-xl flex flex-col w-full max-w-sm shadow-[0_0_30px_rgba(0,0,0,0.5)] max-h-[300px] transition-all duration-300">
      {/* Header - Fixed */}
      <div className="flex items-center gap-2 border-b border-neutral-800 p-4 shrink-0">
        <Palette size={14} className="text-cyan-400" />
        <h2 className="text-xs font-bold text-neutral-300 uppercase tracking-widest">Material Composer</h2>
      </div>
      
      {/* Scrollable Content */}
      <div className="p-5 overflow-y-auto space-y-5 custom-scrollbar">
        {/* Sliders */}
        <div className="space-y-4">
          <div className="flex gap-4">
             {/* Preview Box with Transparency Checkerboard */}
             <div 
               draggable
               onDragStart={(e) => handleDragStart(e, selectedColor)}
               className="w-16 h-16 rounded-xl border border-white/20 shadow-xl overflow-hidden relative cursor-grab active:cursor-grabbing group shrink-0"
               title="Drag me!"
             >
               {/* Checkerboard Pattern */}
               <div className="absolute inset-0 z-0 opacity-20" 
                    style={{ 
                        backgroundImage: 'linear-gradient(45deg, #888 25%, transparent 25%), linear-gradient(-45deg, #888 25%, transparent 25%), linear-gradient(45deg, transparent 75%, #888 75%), linear-gradient(-45deg, transparent 75%, #888 75%)', 
                        backgroundSize: '10px 10px', 
                        backgroundPosition: '0 0, 0 5px, 5px -5px, -5px 0px' 
                    }} 
               />
               <div className="absolute inset-0 z-10 transition-colors duration-100" style={{ backgroundColor: colorToString(selectedColor) }} />
               <div className="absolute inset-0 z-20 flex items-center justify-center opacity-0 group-hover:opacity-100 bg-black/40 text-[9px] font-bold text-white pointer-events-none uppercase tracking-wide">
                  Drag
               </div>
             </div>

             <div className="flex-1 flex flex-col justify-between py-1">
               <div className="text-[10px] text-neutral-400 font-mono space-y-1">
                 <div className="flex justify-between"><span>R</span> <span>{selectedColor.r}</span></div>
                 <div className="flex justify-between"><span>G</span> <span>{selectedColor.g}</span></div>
                 <div className="flex justify-between"><span>B</span> <span>{selectedColor.b}</span></div>
                 <div className="flex justify-between text-cyan-400"><span>Alpha</span> <span>{Math.round(selectedColor.a * 100)}%</span></div>
               </div>
             </div>
          </div>

          <div className="space-y-2">
          {(['r', 'g', 'b'] as const).map((channel) => (
            <div key={channel} className="flex items-center gap-3">
              <span className="text-[10px] uppercase font-bold w-3 text-neutral-500">{channel}</span>
              <input
                type="range"
                min="0"
                max="255"
                value={selectedColor[channel]}
                onChange={(e) => updateColor(channel, Number(e.target.value))}
                className={`flex-1 h-1.5 bg-neutral-800 rounded-full appearance-none cursor-pointer accent-neutral-200 hover:accent-cyan-400 transition-all`}
              />
            </div>
          ))}
          
          <div className="flex items-center gap-3 pt-1">
              <span className="text-[10px] uppercase font-bold w-3 text-neutral-500">A</span>
              <input
                type="range"
                min="0"
                max="1"
                step="0.01"
                value={selectedColor.a}
                onChange={(e) => updateColor('a', Number(e.target.value))}
                className="flex-1 h-1.5 bg-neutral-800 rounded-full appearance-none cursor-pointer accent-neutral-200 hover:accent-cyan-400 transition-all"
              />
          </div>
          </div>
        </div>

        <div className="h-px bg-neutral-800" />

        {/* Palette / AI Gen */}
        <div className="space-y-3">
          <div className="grid grid-cols-7 gap-2">
            {palette.map((color, idx) => (
              <div
                key={idx}
                draggable
                onDragStart={(e) => handleDragStart(e, color)}
                onClick={() => onColorChange(color)}
                className="aspect-square rounded-md border border-neutral-700 cursor-pointer hover:border-cyan-500/50 hover:scale-110 transition-all relative group overflow-hidden"
                title={color.name}
              >
                 <div className="absolute inset-0 z-0 opacity-20" 
                    style={{ 
                        backgroundImage: 'linear-gradient(45deg, #555 25%, transparent 25%), linear-gradient(-45deg, #555 25%, transparent 25%), linear-gradient(45deg, transparent 75%, #555 75%), linear-gradient(-45deg, transparent 75%, #555 75%)', 
                        backgroundSize: '4px 4px'
                    }} 
                 />
                 <div className="absolute inset-0 z-10" style={{ backgroundColor: colorToString(color) }} />
              </div>
            ))}
            
            <button 
               onClick={() => setPalette(prev => [...prev, selectedColor])}
               className="aspect-square rounded-md border border-dashed border-neutral-700 hover:border-cyan-500 text-neutral-600 hover:text-cyan-500 flex items-center justify-center transition-colors"
               title="Save current color"
            >
               <Plus size={14} />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

export default ColorPickerPanel;