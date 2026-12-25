import React, { useState, useEffect } from 'react';
import { ColorData, Cubie } from '../types';
import { colorToString } from '../utils/cubeLogic';
import { Plus, Settings2, RotateCcw, ChevronDown, ChevronRight, Gauge, Wallpaper, Eye, Save, Trash2, FolderSymlink, X, Check, Box, View, Zap } from 'lucide-react';

interface Preset {
  id: string;
  name: string;
  data: {
    baseColor: ColorData;
    backgroundColor: ColorData;
    backFaceOpacity: number;
    moveSpeed: number;
    rotation: { x: number; y: number };
    zoom: number;
    selectedColor: ColorData;
    palette: ColorData[];
    cubies: Cubie[];
    isPerspective?: boolean;
  }
}

interface Props {
  // Base Structure Props
  baseColor: ColorData;
  onBaseColorChange: (c: ColorData) => void;

  // Visibility Props
  backFaceOpacity: number;
  onBackFaceOpacityChange: (opacity: number) => void;

  // Animation Props
  moveSpeed: number;
  onMoveSpeedChange: (speed: number) => void;

  // Camera Props
  rotation: { x: number; y: number };
  onCameraChange: (rot: { x: number; y: number }) => void;
  onCameraReset: () => void;
  zoom: number;
  onZoomChange: (z: number) => void;

  // Material Composer Props
  selectedColor: ColorData;
  onSelectedColorChange: (c: ColorData) => void;
  palette: ColorData[];
  onPaletteChange: (p: ColorData[]) => void;
  
  onTouchDragStart: (e: React.TouchEvent, color: ColorData) => void;
  
  // Background Props
  backgroundColor: ColorData;
  onApplyToBackground: (c: ColorData) => void;
  
  activeToolColor: ColorData | null;

  // Cube State Props
  cubies: Cubie[];
  onCubiesChange: (cubies: Cubie[]) => void;

  // Perspective
  isPerspective: boolean;
  onPerspectiveChange: (p: boolean) => void;
}

const UnifiedControlPanel: React.FC<Props> = ({
  baseColor, onBaseColorChange,
  backFaceOpacity, onBackFaceOpacityChange,
  moveSpeed, onMoveSpeedChange,
  rotation, onCameraChange, onCameraReset,
  zoom, onZoomChange,
  selectedColor, onSelectedColorChange, 
  palette, onPaletteChange,
  onTouchDragStart,
  backgroundColor,
  onApplyToBackground,
  activeToolColor,
  cubies,
  onCubiesChange,
  isPerspective,
  onPerspectiveChange
}) => {
  // Preset State
  const [presets, setPresets] = useState<Preset[]>(() => {
    try {
        const saved = localStorage.getItem('chromacube_presets');
        return saved ? JSON.parse(saved) : [];
    } catch { return []; }
  });
  const [showSaveInput, setShowSaveInput] = useState(false);
  const [newPresetName, setNewPresetName] = useState('');
  const [selectedPresetId, setSelectedPresetId] = useState<string>('');

  // Section Collapse State
  const [openSections, setOpenSections] = useState({
    presets: true,
    base: false,
    visibility: true,
    animation: true,
    camera: true, 
    materials: true
  });

  const toggleSection = (key: keyof typeof openSections) => {
    setOpenSections(prev => ({ ...prev, [key]: !prev[key] }));
  };

  const handleSavePreset = () => {
    if (!newPresetName.trim()) return;
    const newPreset: Preset = {
        id: Date.now().toString() + Math.random().toString(36).substring(2),
        name: newPresetName.trim(),
        data: {
            baseColor,
            backgroundColor,
            backFaceOpacity,
            moveSpeed,
            rotation,
            zoom,
            selectedColor,
            palette,
            cubies,
            isPerspective
        }
    };
    const updated = [...presets, newPreset];
    setPresets(updated);
    localStorage.setItem('chromacube_presets', JSON.stringify(updated));
    setShowSaveInput(false);
    setNewPresetName('');
    setSelectedPresetId(newPreset.id);
  };

  const handleLoadPreset = (presetId: string) => {
    const preset = presets.find(p => p.id === presetId);
    if (!preset) return;
    
    setSelectedPresetId(presetId);
    
    if (preset.data.baseColor) onBaseColorChange(preset.data.baseColor);
    if (preset.data.backgroundColor) onApplyToBackground(preset.data.backgroundColor);
    if (preset.data.backFaceOpacity !== undefined) onBackFaceOpacityChange(preset.data.backFaceOpacity);
    if (preset.data.moveSpeed !== undefined) onMoveSpeedChange(preset.data.moveSpeed);
    if (preset.data.rotation) onCameraChange(preset.data.rotation);
    if (preset.data.zoom !== undefined) onZoomChange(preset.data.zoom);
    if (preset.data.selectedColor) onSelectedColorChange(preset.data.selectedColor);
    if (preset.data.palette) onPaletteChange(preset.data.palette);
    if (preset.data.cubies) onCubiesChange(preset.data.cubies);
    if (preset.data.isPerspective !== undefined) onPerspectiveChange(preset.data.isPerspective);
  };

  const handleDeletePreset = (e: React.MouseEvent, id: string) => {
      e.stopPropagation();
      const updated = presets.filter(p => p.id !== id);
      setPresets(updated);
      localStorage.setItem('chromacube_presets', JSON.stringify(updated));
      if (selectedPresetId === id) setSelectedPresetId('');
  };

  const handleBaseChange = (key: keyof ColorData, value: number) => {
    onBaseColorChange({ ...baseColor, [key]: value });
  };

  const handleCameraChange = (axis: 'x' | 'y', value: number) => {
    onCameraChange({ ...rotation, [axis]: value });
  };

  const updateSelectedColor = (key: keyof ColorData, value: number) => {
    onSelectedColorChange({ ...selectedColor, [key]: value });
  };

  const handleDragStart = (e: React.DragEvent, color: ColorData) => {
    e.dataTransfer.setData('application/json', JSON.stringify(color));
    e.dataTransfer.effectAllowed = 'copy';
  };

  return (
    <div className="bg-neutral-900/80 backdrop-blur-xl border border-neutral-700/50 rounded-xl flex flex-col w-72 shadow-[0_0_30px_rgba(0,0,0,0.5)] h-full transition-all duration-300 pointer-events-auto">
      
      <div className="flex items-center gap-2 border-b border-neutral-800 p-4 shrink-0 bg-neutral-900/50 rounded-t-xl">
        <Settings2 size={16} className="text-cyan-400" />
        <h1 className="text-sm font-bold text-white uppercase tracking-widest">Control Center</h1>
      </div>
      
      <div className="overflow-y-auto custom-scrollbar flex-1 p-2 space-y-1">

        {/* SECTION 0: PRESET SAVER */}
        <div className="bg-cyan-950/20 rounded-lg overflow-hidden border border-cyan-500/20 mb-2">
             <button 
                onClick={() => toggleSection('presets')}
                className="w-full flex items-center justify-between p-3 hover:bg-cyan-500/10 transition-colors text-left"
            >
                <div className="flex items-center gap-2">
                    <FolderSymlink size={12} className="text-cyan-400"/>
                    <span className="text-[10px] font-bold text-cyan-100 uppercase tracking-wider">Presets</span>
                </div>
                {openSections.presets ? <ChevronDown size={12} className="text-cyan-500"/> : <ChevronRight size={12} className="text-cyan-500"/>}
            </button>

            {openSections.presets && (
                <div className="p-3 pt-0 space-y-2 border-t border-cyan-500/10 mt-1">
                    {!showSaveInput ? (
                        <div className="flex gap-2 mt-2">
                             <select 
                                value={selectedPresetId}
                                onChange={(e) => handleLoadPreset(e.target.value)}
                                className="flex-1 bg-black/40 border border-cyan-500/30 text-[10px] text-cyan-300 rounded px-2 py-1.5 focus:outline-none focus:border-cyan-400"
                             >
                                <option value="" disabled>Select a preset...</option>
                                {presets.map(p => (
                                    <option key={p.id} value={p.id}>{p.name}</option>
                                ))}
                             </select>
                             <button 
                                onClick={() => setShowSaveInput(true)}
                                className="bg-cyan-600/20 hover:bg-cyan-600/40 text-cyan-400 border border-cyan-500/30 w-8 flex items-center justify-center rounded transition-colors"
                                title="Save New Preset"
                             >
                                <Plus size={12} />
                             </button>
                             {selectedPresetId && (
                                <button 
                                    onClick={(e) => handleDeletePreset(e, selectedPresetId)}
                                    className="bg-red-900/20 hover:bg-red-900/40 text-red-400 border border-red-500/30 w-8 flex items-center justify-center rounded transition-colors"
                                    title="Delete Preset"
                                >
                                    <Trash2 size={12} />
                                </button>
                             )}
                        </div>
                    ) : (
                        <div className="flex gap-2 mt-2">
                            <input 
                                type="text"
                                value={newPresetName}
                                onChange={(e) => setNewPresetName(e.target.value)}
                                placeholder="Preset Name..."
                                className="flex-1 bg-black/40 border border-cyan-500/30 text-[10px] text-cyan-300 rounded px-2 py-1.5 focus:outline-none focus:border-cyan-400"
                                autoFocus
                                onKeyDown={(e) => e.key === 'Enter' && handleSavePreset()}
                            />
                            <button 
                                onClick={handleSavePreset}
                                className="bg-green-900/20 hover:bg-green-900/40 text-green-400 border border-green-500/30 w-7 flex items-center justify-center rounded transition-colors"
                            >
                                <Check size={12} />
                            </button>
                            <button 
                                onClick={() => setShowSaveInput(false)}
                                className="bg-neutral-800 hover:bg-neutral-700 text-neutral-400 border border-neutral-600 w-7 flex items-center justify-center rounded transition-colors"
                            >
                                <X size={12} />
                            </button>
                        </div>
                    )}
                </div>
            )}
        </div>

        {/* SECTION 1: BASE STRUCTURE */}
        <div className="bg-white/5 rounded-lg overflow-hidden border border-white/5">
            <button 
                onClick={() => toggleSection('base')}
                className="w-full flex items-center justify-between p-3 hover:bg-white/5 transition-colors text-left"
            >
                <div className="flex items-center gap-2">
                    <div className={`w-1.5 h-1.5 rounded-full ${openSections.base ? 'bg-cyan-400' : 'bg-neutral-600'}`} />
                    <span className="text-[10px] font-bold text-neutral-300 uppercase tracking-wider">Base Structure</span>
                </div>
                {openSections.base ? <ChevronDown size={12} className="text-neutral-500"/> : <ChevronRight size={12} className="text-neutral-500"/>}
            </button>
            
            {openSections.base && (
                <div className="p-3 pt-0 space-y-3 border-t border-white/5 mt-1">
                     <div className="space-y-2 mt-2">
                        {/* Perspective Toggle */}
                        <div className="flex items-center justify-between mb-2">
                            <span className="text-[9px] uppercase font-bold text-neutral-400 tracking-wider">3D Perspective</span>
                            <button 
                                onClick={() => onPerspectiveChange(!isPerspective)}
                                className={`w-8 h-4 rounded-full relative transition-colors duration-200 ${isPerspective ? 'bg-cyan-500' : 'bg-neutral-700'}`}
                            >
                                <div className={`absolute top-0.5 w-3 h-3 bg-white rounded-full transition-all duration-200 shadow-sm ${isPerspective ? 'left-4.5' : 'left-0.5'}`} />
                            </button>
                        </div>

                        {(['r', 'g', 'b'] as const).map(c => (
                            <div key={c} className="flex items-center gap-2">
                                <span className="text-[9px] uppercase font-bold w-3 text-neutral-500">{c}</span>
                                <input 
                                    type="range" min="0" max="255" 
                                    value={baseColor[c]} 
                                    onChange={(e) => handleBaseChange(c, Number(e.target.value))}
                                    className="flex-1 h-1 bg-neutral-800 rounded-full appearance-none cursor-pointer accent-neutral-400 hover:accent-cyan-400 transition-colors min-w-0"
                                />
                                <span className="text-[9px] font-mono text-neutral-400 w-6 text-right tabular-nums shrink-0">{baseColor[c]}</span>
                            </div>
                        ))}
                        <div className="flex items-center gap-2 pt-2 border-t border-neutral-800/50">
                            <span className="text-[9px] uppercase font-bold w-3 text-neutral-500">A</span>
                            <input 
                                type="range" min="0" max="1" step="0.01"
                                value={baseColor.a} 
                                onChange={(e) => handleBaseChange('a', Number(e.target.value))}
                                className="flex-1 h-1 bg-neutral-800 rounded-full appearance-none cursor-pointer accent-neutral-200 hover:accent-cyan-400 transition-colors min-w-0"
                            />
                            <span className="text-[9px] font-mono text-neutral-400 w-6 text-right tabular-nums shrink-0">{Math.round(baseColor.a * 100)}%</span>
                        </div>
                    </div>
                </div>
            )}
        </div>

        {/* SECTION 1.5: VISIBILITY */}
        <div className="bg-white/5 rounded-lg overflow-hidden border border-white/5">
            <button 
                onClick={() => toggleSection('visibility')}
                className="w-full flex items-center justify-between p-3 hover:bg-white/5 transition-colors text-left"
            >
                <div className="flex items-center gap-2">
                    <div className={`w-1.5 h-1.5 rounded-full ${openSections.visibility ? 'bg-cyan-400' : 'bg-neutral-600'}`} />
                    <span className="text-[10px] font-bold text-neutral-300 uppercase tracking-wider">Visibility</span>
                </div>
                 {openSections.visibility ? <ChevronDown size={12} className="text-neutral-500"/> : <ChevronRight size={12} className="text-neutral-500"/>}
            </button>
            
            {openSections.visibility && (
                <div className="p-3 pt-0 space-y-3 border-t border-white/5 mt-1">
                    <div className="space-y-2 mt-2">
                        <div className="flex justify-between text-[9px] text-neutral-500 font-bold uppercase tracking-wider">
                            <span>Back Face Opacity</span>
                            <span className="font-mono text-cyan-400">{Math.round(backFaceOpacity * 100)}%</span>
                        </div>
                        <div className="flex items-center gap-2">
                             <Eye size={12} className="text-neutral-600" />
                             <input 
                                type="range" min="0" max="1" step="0.05" 
                                value={backFaceOpacity} 
                                onChange={(e) => onBackFaceOpacityChange(Number(e.target.value))}
                                className="flex-1 h-1 bg-neutral-800 rounded-full appearance-none cursor-pointer accent-neutral-400 hover:accent-cyan-400 transition-colors touch-none min-w-0"
                            />
                        </div>
                    </div>
                </div>
            )}
        </div>

        {/* SECTION 2: ANIMATION SPEED */}
        <div className="bg-white/5 rounded-lg overflow-hidden border border-white/5">
            <button 
                onClick={() => toggleSection('animation')}
                className="w-full flex items-center justify-between p-3 hover:bg-white/5 transition-colors text-left"
            >
                <div className="flex items-center gap-2">
                    <div className={`w-1.5 h-1.5 rounded-full ${openSections.animation ? 'bg-cyan-400' : 'bg-neutral-600'}`} />
                    <span className="text-[10px] font-bold text-neutral-300 uppercase tracking-wider">Speed Control</span>
                </div>
                 {openSections.animation ? <ChevronDown size={12} className="text-neutral-500"/> : <ChevronRight size={12} className="text-neutral-500"/>}
            </button>
            
            {openSections.animation && (
                <div className="p-3 pt-0 space-y-3 border-t border-white/5 mt-1">
                    <div className="space-y-2 mt-2">
                        <div className="flex justify-between text-[9px] text-neutral-500 font-bold uppercase tracking-wider">
                            <span>Moves Per Second</span>
                            <span className="font-mono text-cyan-400">{moveSpeed >= 20 ? '∞' : moveSpeed.toFixed(1)}</span>
                        </div>
                        <div className="flex items-center gap-2">
                             <Gauge size={12} className="text-neutral-600" />
                             <input 
                                type="range" min="0.5" max="10" step="0.1" 
                                value={Math.min(moveSpeed, 10)} 
                                onChange={(e) => onMoveSpeedChange(Number(e.target.value))}
                                className="flex-1 h-1 bg-neutral-800 rounded-full appearance-none cursor-pointer accent-neutral-400 hover:accent-cyan-400 transition-colors touch-none min-w-0"
                            />
                            <button 
                                onClick={() => onMoveSpeedChange(moveSpeed >= 20 ? 2.0 : 20)}
                                className={`shrink-0 w-8 h-6 flex items-center justify-center rounded border transition-all text-xs font-bold ${moveSpeed >= 20 ? 'bg-cyan-500 text-white border-cyan-400 shadow-[0_0_10px_rgba(34,211,238,0.3)]' : 'bg-white/5 text-neutral-500 border-white/10 hover:border-white/20'}`}
                                title="Infinite Speed (No Animation)"
                            >
                                ∞
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </div>

        {/* SECTION 3: CAMERA VIEW */}
        <div className="bg-white/5 rounded-lg overflow-hidden border border-white/5">
            <button 
                onClick={() => toggleSection('camera')}
                className="w-full flex items-center justify-between p-3 hover:bg-white/5 transition-colors text-left"
            >
                <div className="flex items-center gap-2">
                    <div className={`w-1.5 h-1.5 rounded-full ${openSections.camera ? 'bg-cyan-400' : 'bg-neutral-600'}`} />
                    <span className="text-[10px] font-bold text-neutral-300 uppercase tracking-wider">Camera View</span>
                </div>
                 {openSections.camera ? <ChevronDown size={12} className="text-neutral-500"/> : <ChevronRight size={12} className="text-neutral-500"/>}
            </button>
            
            {openSections.camera && (
                <div className="p-3 pt-0 space-y-3 border-t border-white/5 mt-1 relative">
                    <button 
                        onClick={onCameraReset}
                        className="absolute right-10 top-[-30px] text-neutral-500 hover:text-cyan-400 p-1"
                        title="Reset View"
                    >
                        <RotateCcw size={10} />
                    </button>

                    <div className="space-y-1 mt-2">
                        <div className="flex justify-between text-[9px] text-neutral-500 font-bold uppercase tracking-wider">
                            <span>Pitch</span>
                            <span className="font-mono text-cyan-400">{Math.round(rotation.x)}°</span>
                        </div>
                        <input 
                            type="range" min="-90" max="90" 
                            value={Math.max(-90, Math.min(90, rotation.x))} 
                            onChange={(e) => handleCameraChange('x', Number(e.target.value))}
                            className="w-full h-1 bg-neutral-800 rounded-full appearance-none cursor-pointer accent-neutral-400 hover:accent-cyan-400 transition-colors touch-none min-w-0"
                        />
                    </div>
                    <div className="space-y-1">
                        <div className="flex justify-between text-[9px] text-neutral-500 font-bold uppercase tracking-wider">
                            <span>Yaw</span>
                            <span className="font-mono text-cyan-400">{Math.round(rotation.y)}°</span>
                        </div>
                        <input 
                            type="range" min="-180" max="180" 
                            value={Math.max(-180, Math.min(180, rotation.y))} 
                            onChange={(e) => handleCameraChange('y', Number(e.target.value))}
                            className="w-full h-1 bg-neutral-800 rounded-full appearance-none cursor-pointer accent-neutral-400 hover:accent-cyan-400 transition-colors touch-none min-w-0"
                        />
                    </div>
                    
                    <div className="space-y-1">
                        <div className="flex justify-between text-[9px] text-neutral-500 font-bold uppercase tracking-wider">
                            <span>Zoom</span>
                            <span className="font-mono text-cyan-400">{zoom.toFixed(1)}x</span>
                        </div>
                        <input 
                            type="range" min="0.5" max="3" step="0.1" 
                            value={zoom} 
                            onChange={(e) => onZoomChange(Number(e.target.value))}
                            className="w-full h-1 bg-neutral-800 rounded-full appearance-none cursor-pointer accent-neutral-400 hover:accent-cyan-400 transition-colors touch-none min-w-0"
                        />
                    </div>
                </div>
            )}
        </div>

        {/* SECTION 4: MATERIAL COMPOSER */}
        <div className="bg-white/5 rounded-lg overflow-hidden border border-white/5">
             <button 
                onClick={() => toggleSection('materials')}
                className="w-full flex items-center justify-between p-3 hover:bg-white/5 transition-colors text-left"
            >
                <div className="flex items-center gap-2">
                    <div className={`w-1.5 h-1.5 rounded-full ${openSections.materials ? 'bg-cyan-400' : 'bg-neutral-600'}`} />
                    <span className="text-[10px] font-bold text-neutral-300 uppercase tracking-wider">Material Composer</span>
                </div>
                {openSections.materials ? <ChevronDown size={12} className="text-neutral-500"/> : <ChevronRight size={12} className="text-neutral-500"/>}
            </button>

            {openSections.materials && (
                <div className="p-3 pt-0 space-y-4 border-t border-white/5 mt-1">
                    
                    <div className="flex gap-3 mt-3">
                         <div 
                           draggable
                           onDragStart={(e) => handleDragStart(e, selectedColor)}
                           onTouchStart={(e) => onTouchDragStart(e, selectedColor)}
                           className="w-12 h-12 rounded-lg border border-white/20 shadow-lg overflow-hidden relative cursor-grab active:cursor-grabbing group shrink-0 touch-none"
                           title="Drag to Cube"
                         >
                           <div className="absolute inset-0 z-0 opacity-20" 
                                style={{ 
                                    backgroundImage: 'linear-gradient(45deg, #888 25%, transparent 25%), linear-gradient(-45deg, #888 25%, transparent 25%), linear-gradient(45deg, transparent 75%, #888 75%), linear-gradient(-45deg, transparent 75%, #888 75%)', 
                                    backgroundSize: '8px 8px'
                                }} 
                           />
                           <div className="absolute inset-0 z-10 transition-colors duration-100" style={{ backgroundColor: colorToString(selectedColor) }} />
                         </div>

                         <div className="flex-1 space-y-1.5 min-w-0">
                              {(['r', 'g', 'b'] as const).map((channel) => (
                                <div key={channel} className="flex items-center gap-2">
                                  <span className="text-[9px] uppercase font-bold w-2 text-neutral-500">{channel}</span>
                                  <input
                                    type="range" min="0" max="255"
                                    value={selectedColor[channel]}
                                    onChange={(e) => updateSelectedColor(channel, Number(e.target.value))}
                                    className="flex-1 h-1 bg-neutral-800 rounded-full appearance-none cursor-pointer accent-neutral-200 hover:accent-cyan-400 min-w-0"
                                  />
                                  <span className="text-[9px] font-mono text-neutral-400 w-6 text-right tabular-nums shrink-0">{selectedColor[channel]}</span>
                                </div>
                              ))}
                              <div className="flex items-center gap-2 pt-1">
                                  <span className="text-[9px] uppercase font-bold w-2 text-neutral-500">A</span>
                                  <input
                                    type="range" min="0" max="1" step="0.01"
                                    value={selectedColor.a}
                                    onChange={(e) => updateSelectedColor('a', Number(e.target.value))}
                                    className="flex-1 h-1 bg-neutral-800 rounded-full appearance-none cursor-pointer accent-neutral-200 hover:accent-cyan-400 min-w-0"
                                  />
                                  <span className="text-[9px] font-mono text-neutral-400 w-6 text-right tabular-nums shrink-0">{Math.round(selectedColor.a * 100)}%</span>
                              </div>
                         </div>
                    </div>

                    <button 
                        onClick={() => onApplyToBackground(selectedColor)}
                        className="w-full flex items-center justify-center gap-2 bg-white/5 hover:bg-cyan-500/10 border border-transparent hover:border-cyan-500/30 rounded py-1.5 text-[10px] text-neutral-400 hover:text-cyan-400 transition-all uppercase tracking-wider"
                    >
                        <Wallpaper size={12} /> Set As Background
                    </button>

                    <div className="h-px bg-white/5" />

                    <div className="space-y-2">
                        <div className="grid grid-cols-6 gap-1.5">
                            {palette.map((color, idx) => (
                              <div
                                key={idx}
                                draggable
                                onDragStart={(e) => handleDragStart(e, color)}
                                onTouchStart={(e) => onTouchDragStart(e, color)}
                                onClick={() => onSelectedColorChange(color)}
                                className={`aspect-square rounded border cursor-pointer hover:scale-105 transition-all relative overflow-hidden touch-none ${
                                    activeToolColor === color ? 'border-cyan-400 shadow-[0_0_10px_rgba(34,211,238,0.5)]' : 'border-neutral-700 hover:border-cyan-500/50'
                                }`}
                              >
                                 <div className="absolute inset-0 z-0 opacity-20" 
                                    style={{ 
                                        backgroundImage: 'linear-gradient(45deg, #555 25%, transparent 25%), linear-gradient(-45deg, #555 25%, transparent 25%), linear-gradient(45deg, transparent 75%, #555 75%), linear-gradient(-45deg, transparent 75%, #555 75%)', 
                                        backgroundSize: '4px 4px'
                                    }} 
                                 />
                                 <div className="absolute inset-0 z-10" style={{ backgroundColor: colorToString(color) }} />
                                 
                                 {idx < 10 && (
                                    <div className="absolute bottom-0 right-0 z-20 bg-black/60 text-white text-[8px] font-mono px-1 rounded-tl-md">
                                        {idx === 9 ? '0' : idx + 1}
                                    </div>
                                 )}
                              </div>
                            ))}
                            <button 
                               onClick={() => onPaletteChange([...palette, selectedColor])}
                               className="aspect-square rounded border border-dashed border-neutral-700 hover:border-cyan-500 text-neutral-600 hover:text-cyan-500 flex items-center justify-center transition-colors"
                               title="Save current"
                            >
                               <Plus size={10} />
                            </button>
                        </div>
                    </div>

                </div>
            )}
        </div>

      </div>
    </div>
  );
};

export default UnifiedControlPanel;