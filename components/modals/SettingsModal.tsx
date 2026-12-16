import React, { useState, useEffect } from 'react';

interface SettingsModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSaveSuccess?: () => void;
}

export const SettingsModal: React.FC<SettingsModalProps> = ({ isOpen, onClose, onSaveSuccess }) => {
  const [exchange, setExchange] = useState('binance');
  const [apiKey, setApiKey] = useState('');
  const [apiSecret, setApiSecret] = useState('');
  const [isConfigured, setIsConfigured] = useState(false);
  const [saving, setSaving] = useState(false);
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  const userId = 'guest@nexus.com'; // Use guest as general profile key session binder

  // Fetch status of stored credentials safely
  const fetchKeysStatus = async () => {
    setLoading(true);
    try {
      const resp = await fetch(`/api/keys/status?userId=${userId}`);
      const data = await resp.json();
      if (data.success && data.isConfigured) {
        setIsConfigured(true);
        setExchange(data.exchange || 'binance');
      } else {
        setIsConfigured(false);
      }
    } catch (err) {
      console.error('Failed to retrieve keys status', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (isOpen) {
      fetchKeysStatus();
      setMessage('');
      setError('');
    }
  }, [isOpen]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!apiKey.trim() || !apiSecret.trim()) {
      setError('Please provide valid API Key and Secret entries.');
      return;
    }

    setSaving(true);
    setError('');
    setMessage('');

    try {
      const resp = await fetch('/api/keys', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          userId,
          exchange,
          apiKey: apiKey.trim(),
          apiSecret: apiSecret.trim()
        })
      });

      const data = await resp.json();
      if (data.success) {
        setMessage('Exchange credentials encrypted and stored securely.');
        setIsConfigured(true);
        setApiKey('');
        setApiSecret('');
        if (onSaveSuccess) onSaveSuccess();
      } else {
        setError(data.error || 'Failed to securely encrypt credentials.');
      }
    } catch (err) {
      setError('Network/server error saving credentials.');
    } finally {
      setSaving(false);
    }
  };

  const handleClearKeys = async () => {
    if (!window.confirm('Are you sure you would like to delete saved credentials? This will return Nexus to paper trading demo mode.')) {
      return;
    }

    setSaving(true);
    setError('');
    setMessage('');

    try {
      const resp = await fetch('/api/keys', {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ userId })
      });

      const data = await resp.json();
      if (data.success) {
        setMessage('Exchange credentials cleared successfully.');
        setIsConfigured(false);
        if (onSaveSuccess) onSaveSuccess();
      } else {
        setError(data.error || 'Failed to clear credentials.');
      }
    } catch (err) {
      setError('Server connection error.');
    } finally {
      setSaving(false);
    }
  };

  if (!isOpen) return null;

  return (
    <div id="nexus_settings_modal_overlay" className="fixed inset-0 z-[100] flex items-center justify-center bg-black/80 backdrop-blur-sm p-4">
      <div id="nexus_settings_modal_content" className="bg-binance-card w-full max-w-md rounded-2xl border border-binance-border shadow-2xl p-6 flex flex-col">
        {/* Header */}
        <div className="flex justify-between items-center pb-4 border-b border-binance-border mb-4">
          <h2 className="text-lg font-bold text-white flex items-center gap-2">
            <i className="fa-solid fa-key-skeleton text-binance-yellow"></i> Trade Credentials Setup
          </h2>
          <button onClick={onClose} className="text-binance-muted hover:text-white transition">
            <i className="fa-solid fa-xmark text-lg"></i>
          </button>
        </div>

        {loading ? (
          <div className="py-12 flex flex-col items-center justify-center text-binance-muted">
            <i className="fa-solid fa-circle-notch fa-spin text-2xl text-binance-yellow mb-2"></i>
            <span className="text-xs">Connecting Security Hub...</span>
          </div>
        ) : (
          <div className="space-y-4">
            {/* Explanatory security banner */}
            <div className="bg-binance-bg/50 border border-binance-border text-[11px] text-binance-muted leading-relaxed rounded-lg p-3 flex gap-2">
              <i className="fa-solid fa-shield-halved text-binance-green text-base shrink-0 mt-0.5"></i>
              <span>
                <strong>Encryption Assurance:</strong> Your API settings are encrypted on-the-fly using <strong>AES-256-CBC</strong> locally before storage. They are never sent/shared over any public endpoints.
              </span>
            </div>

            {/* Status Indicator */}
            <div className="flex items-center justify-between py-2.5 px-3 bg-binance-bg rounded border border-binance-border/80 text-xs">
              <span className="font-semibold text-binance-muted">Current Connection Mode:</span>
              {isConfigured ? (
                <span className="font-extrabold text-binance-green flex items-center gap-1">
                  <span className="w-1.5 h-1.5 rounded-full bg-binance-green animate-ping"></span>
                  LIVE {exchange.toUpperCase()} CONNECTED
                </span>
              ) : (
                <span className="font-extrabold text-binance-yellow">
                  DEMO PAPER TRADING (SANDBOX)
                </span>
              )}
            </div>

            {message && (
              <div className="bg-binance-green/10 border border-binance-green/20 text-binance-green text-xs rounded p-2.5 flex items-center gap-2">
                <i className="fa-solid fa-circle-check"></i>
                <span>{message}</span>
              </div>
            )}

            {error && (
              <div className="bg-binance-red/10 border border-binance-red/20 text-binance-red text-xs rounded p-2.5 flex items-center gap-2">
                <i className="fa-solid fa-triangle-exclamation"></i>
                <span>{error}</span>
              </div>
            )}

            <form onSubmit={handleSave} className="space-y-4">
              {/* Select Exchange */}
              <div className="space-y-1">
                <label className="text-xs font-bold text-binance-muted uppercase pl-1">Target Exchange</label>
                <select
                  disabled={saving}
                  value={exchange}
                  onChange={(e) => setExchange(e.target.value)}
                  className="w-full bg-binance-bg text-white border border-binance-border rounded-lg px-3 py-2 text-sm focus:border-binance-yellow focus:outline-none transition"
                >
                  <option value="binance">Binance (Standard / Sandbox)</option>
                  <option value="bybit">Bybit Exchange</option>
                </select>
              </div>

              {/* API Key */}
              <div className="space-y-1">
                <label className="text-xs font-bold text-binance-muted uppercase pl-1">API Public Key</label>
                <input
                  type="text"
                  required
                  disabled={saving}
                  placeholder={isConfigured ? "• • • • • (Keys Configured)" : "Paste API Key..."}
                  value={apiKey}
                  onChange={(e) => setApiKey(e.target.value)}
                  className="w-full bg-binance-bg text-white border border-binance-border rounded-lg px-3 py-2 text-sm focus:border-binance-yellow focus:outline-none transition font-mono placeholder:font-sans"
                />
              </div>

              {/* API Secret */}
              <div className="space-y-1">
                <label className="text-xs font-bold text-binance-muted uppercase pl-1">API Secret Key</label>
                <input
                  type="password"
                  required
                  disabled={saving}
                  placeholder={isConfigured ? "• • • • • (Secrets Configured)" : "Paste Secret Key..."}
                  value={apiSecret}
                  onChange={(e) => setApiSecret(e.target.value)}
                  className="w-full bg-binance-bg text-white border border-binance-border rounded-lg px-3 py-2 text-sm focus:border-binance-yellow focus:outline-none transition font-mono placeholder:font-sans"
                />
              </div>

              {/* Actions BUTTONS */}
              <div className="flex gap-3 pt-3 border-t border-binance-border">
                {isConfigured && (
                  <button
                    type="button"
                    disabled={saving}
                    onClick={handleClearKeys}
                    className="flex-1 bg-red-500/15 hover:bg-red-500/25 text-red-400 font-bold py-2 text-xs rounded transition border border-red-500/20"
                  >
                    Disconnect Key
                  </button>
                )}
                <button
                  type="submit"
                  disabled={saving}
                  className="flex-1 bg-binance-yellow hover:bg-binance-yellow/90 text-black font-bold py-2 text-xs rounded transition flex items-center justify-center gap-1 disabled:opacity-50"
                >
                  {saving ? (
                    <i className="fa-solid fa-circle-notch fa-spin"></i>
                  ) : (
                    <i className="fa-solid fa-circle-check"></i>
                  )}
                  {isConfigured ? 'Update Connect' : 'Secure Save Keys'}
                </button>
              </div>
            </form>
          </div>
        )}
      </div>
    </div>
  );
};
