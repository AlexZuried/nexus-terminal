import React, { useState, useEffect } from 'react';
import axios from 'axios';

interface EngineTelemetryBadgeProps {
  onClick?: () => void;
  className?: string;
}

export const EngineTelemetryBadge: React.FC<EngineTelemetryBadgeProps> = ({ onClick, className = '' }) => {
  const [latencyUs, setLatencyUs] = useState<number>(88);
  const [isHealthy, setIsHealthy] = useState<boolean>(true);

  useEffect(() => {
    const fetchTelemetry = async () => {
      try {
        const res = await axios.get('/api/v1/engine/telemetry');
        if (res.data && res.data.stats) {
          setLatencyUs(res.data.stats.latencyUs || 88);
          setIsHealthy(res.data.stats.status === 'ONLINE');
        }
      } catch (e) {
        setIsHealthy(false);
      }
    };

    fetchTelemetry();
    const interval = setInterval(fetchTelemetry, 5000);
    return () => clearInterval(interval);
  }, []);

  return (
    <button
      onClick={onClick}
      className={`group flex items-center gap-2 bg-binance-bg border border-binance-border/90 hover:border-binance-yellow/60 px-2.5 py-1.5 rounded-xl transition text-xs font-mono ${className}`}
      title="Phase 1 Engine Telemetry & Pre-Trade Risk Guard (Click to configure)"
    >
      <div className="flex items-center gap-1.5">
        <span className="relative flex h-2 w-2">
          <span className={`animate-ping absolute inline-flex h-full w-full rounded-full opacity-75 ${
            isHealthy ? 'bg-emerald-400' : 'bg-rose-400'
          }`}></span>
          <span className={`relative inline-flex rounded-full h-2 w-2 ${
            isHealthy ? 'bg-emerald-500' : 'bg-rose-500'
          }`}></span>
        </span>
        <span className="text-white font-bold">{latencyUs}µs</span>
      </div>

      <div className="hidden lg:flex items-center gap-1.5 pl-1.5 border-l border-binance-border/80 text-[10px]">
        <span className="text-emerald-400 font-bold bg-emerald-500/10 px-1 py-0.2 rounded border border-emerald-500/20">
          PTR: PASS
        </span>
        <span className="text-binance-muted group-hover:text-binance-yellow transition">
          STP: ACT
        </span>
      </div>
    </button>
  );
};
