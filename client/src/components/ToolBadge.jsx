import React from 'react';
import { BookOpen, ShieldCheck, FileWarning, Scale, Sparkles, HelpCircle } from 'lucide-react';

const TOOL_CONFIG = {
  'lore-dialogue': { icon: BookOpen, label: 'Lore Dialogue', class: 'badge-lore-dialogue' },
  'lore-checker': { icon: ShieldCheck, label: 'Lore Check', class: 'badge-lore-checker' },
  'crash-analyzer': { icon: FileWarning, label: 'Crash Analysis', class: 'badge-crash-analyzer' },
  'balance-flagger': { icon: Scale, label: 'Balance Review', class: 'badge-balance-flagger' },
  'general': { icon: Sparkles, label: 'General', class: 'badge-general' }
};

export default function ToolBadge({ tool, confidence }) {
  if (!tool) return null;

  const config = TOOL_CONFIG[tool] || TOOL_CONFIG['general'];
  const IconComponent = config.icon;

  return (
    <div className={`tool-badge ${config.class}`} id={`tool-badge-${tool}`}>
      <IconComponent size={13} className="tool-badge-icon" />
      <span>{config.label}</span>
      {confidence === 'medium' && (
        <HelpCircle size={12} title="Medium Confidence" style={{ marginLeft: '4px', opacity: 0.7 }} />
      )}
    </div>
  );
}
