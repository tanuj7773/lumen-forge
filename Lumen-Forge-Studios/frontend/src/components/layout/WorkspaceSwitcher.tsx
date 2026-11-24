import React from 'react';
import { useNavigate } from 'react-router-dom';
import { Shield, Trophy, LayoutDashboard, Gamepad2, Check, ChevronRight, Swords, Radio } from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import type { WorkspaceItem } from '../../types';

interface WorkspaceSwitcherProps {
  onClose?: () => void;
}

export const WorkspaceSwitcher: React.FC<WorkspaceSwitcherProps> = ({ onClose }) => {
  const { workspaces, activeWorkspace, switchWorkspace } = useAuth();
  const navigate = useNavigate();

  if (!workspaces || workspaces.length <= 1) {
    return null;
  }

  const handleSelect = (ws: WorkspaceItem) => {
    switchWorkspace(ws);
    if (onClose) onClose();

    if (ws.type === 'platform_admin') {
      navigate('/admin');
    } else if (ws.type === 'event_staff') {
      navigate('/staff/console');
    } else if (ws.type === 'organization') {
      navigate(ws.org_slug ? `/org/${ws.org_slug}/console` : `/dashboard`);
    } else if (ws.type === 'captain') {
      navigate('/player/hub?tab=squad');
    } else if (ws.type === 'broadcast_operator') {
      navigate('/dashboard');
    } else if (ws.type === 'player') {
      navigate('/player/hub');
    } else {
      navigate('/dashboard');
    }
  };

  const getIcon = (type: string) => {
    switch (type) {
      case 'platform_admin':
        return <Shield size={14} className="text-[#8B5CF6]" />;
      case 'event_staff':
        return <Shield size={14} className="text-orange-400" />;
      case 'organization':
        return <Trophy size={14} className="text-[#00F0FF]" />;
      case 'captain':
        return <Swords size={14} className="text-amber-400" />;
      case 'broadcast_operator':
        return <Radio size={14} className="text-rose-400" />;
      case 'player':
        return <Gamepad2 size={14} className="text-[#10B981]" />;
      default:
        return <LayoutDashboard size={14} className="text-[#C4B5FD]" />;
    }
  };

  return (
    <div className="py-2 border-t border-[#24212D]">
      <div className="px-4 py-1 text-[10px] font-bold uppercase tracking-wider text-[#96939F]">
        Active Workspaces
      </div>
      <div className="mt-1 space-y-0.5">
        {workspaces.map((ws) => {
          const isActive = activeWorkspace?.id === ws.id;
          return (
            <button
              key={ws.id}
              onClick={() => handleSelect(ws)}
              className={`w-full flex items-center justify-between px-4 py-2 text-xs transition-colors ${
                isActive
                  ? 'bg-[#7028E8]/20 text-white font-medium border-l-2 border-[#8B5CF6]'
                  : 'text-[#CBD5E1] hover:text-white hover:bg-[#181722]'
              }`}
            >
              <div className="flex items-center gap-2 truncate">
                {getIcon(ws.type)}
                <span className="truncate">{ws.name}</span>
                <span className="text-[9px] px-1.5 py-0.2 rounded bg-[#101016] text-[#A6A3AF] border border-[#24212D]">
                  {ws.role}
                </span>
              </div>
              {isActive ? (
                <Check size={13} className="text-[#8B5CF6] shrink-0" />
              ) : (
                <ChevronRight size={13} className="text-[#4E4B59] shrink-0" />
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
};
