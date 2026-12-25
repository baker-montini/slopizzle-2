import React from 'react';
import { ColorData } from '../types';
import { Settings2 } from 'lucide-react';

interface Props {
  color: ColorData;
  onChange: (c: ColorData) => void;
}

const BaseStylePanel: React.FC<Props> = ({ color, onChange }) => {
  const handleChange = (key: keyof ColorData, value: number) => {
    onChange({ ...color, [key]: value });
  };

  return (
    <div className="bg-neutral-900/80 backdrop-blur-xl border border-neutral-700/50 p-4 rounded-xl w-56 shadow-[0_0_30px_rgba(0,0,0,0.5)]">
      <div className="flex items-center gap-2 border-b border-neutral-800 pb-2 mb-3">
        <Settings2 size={14} className="text-neutral-400" />
        <h2 className="text-[10px] font-bold text-neutral-300 uppercase tracking-widest">Base Structure</h2>
      </div>

      <div className="space-y-3">
        {/* RGB Sliders */}
        {(['r', 'g', 'b'] as const).map(c => (
             <div key={c} className="flex items-center gap-2">
                <span className="text-[9px] uppercase font-bold w-3 text-neutral-500">{c}</span>
                <input 
                    type="range" min="0" max="255" 
                    value={color[c]} 
                    onChange={(e) => handleChange(c, Number(e.target.value))}
                    className="flex-1 h-1 bg-neutral-800 rounded-full appearance-none cursor-pointer accent-neutral-400 hover:accent-cyan-400 transition-colors"
                />
             </div>
        ))}
        {/* Alpha */}
        <div className="flex items-center gap-2 pt-2 border-t border-neutral-800 mt-1">
            <span className="text-[9px] uppercase font-bold w-3 text-neutral-500">A</span>
            <input 
                type="range" min="0" max="1" step="0.01"
                value={color.a} 
                onChange={(e) => handleChange('a', Number(e.target.value))}
                className="flex-1 h-1 bg-neutral-800 rounded-full appearance-none cursor-pointer accent-neutral-200 hover:accent-cyan-400 transition-colors"
            />
            <span className="text-[9px] font-mono text-cyan-400 w-6 text-right">{Math.round(color.a * 100)}%</span>
        </div>
      </div>
    </div>
  );
};

export default BaseStylePanel;