import type { UserSettings, OddsFormat } from "@domain/types.ts";

interface SettingsPanelProps {
  settings: UserSettings;
  onUpdate: (settings: UserSettings) => void;
  onClose: () => void;
}

export function SettingsPanel({ settings, onUpdate, onClose }: SettingsPanelProps) {
  const update = (partial: Partial<UserSettings>) => {
    onUpdate({ ...settings, ...partial });
  };

  return (
    <div className="flex-1 overflow-y-auto p-4 space-y-4">
      <div className="flex items-center justify-between">
        <h2 className="text-sm font-bold text-gray-200">Settings</h2>
        <button
          onClick={onClose}
          className="text-xs text-gray-500 hover:text-gray-300 transition-colors"
        >
          Close
        </button>
      </div>

      <div className="space-y-3">
        <div>
          <label className="block text-xs text-gray-500 mb-1">
            Default Total Stake
          </label>
          <input
            type="number"
            min={1}
            value={settings.totalStake}
            onChange={(e) =>
              update({ totalStake: Number(e.target.value) || 100 })
            }
            className="w-full px-3 py-2 text-sm bg-gray-800 border border-gray-700 rounded-lg text-white font-mono focus:outline-none focus:border-emerald-500"
          />
        </div>

        <div>
          <label className="block text-xs text-gray-500 mb-1">Currency</label>
          <select
            value={settings.currency}
            onChange={(e) => update({ currency: e.target.value })}
            className="w-full px-3 py-2 text-sm bg-gray-800 border border-gray-700 rounded-lg text-white focus:outline-none focus:border-emerald-500"
          >
            <option value="EUR">EUR</option>
            <option value="GBP">GBP</option>
            <option value="USD">USD</option>
            <option value="SEK">SEK</option>
            <option value="NOK">NOK</option>
          </select>
        </div>

        <div>
          <label className="block text-xs text-gray-500 mb-1">
            Odds Format
          </label>
          <select
            value={settings.oddsFormat}
            onChange={(e) =>
              update({ oddsFormat: e.target.value as OddsFormat })
            }
            className="w-full px-3 py-2 text-sm bg-gray-800 border border-gray-700 rounded-lg text-white focus:outline-none focus:border-emerald-500"
          >
            <option value="decimal">Decimal (2.10)</option>
            <option value="american">American (+110)</option>
            <option value="fractional">Fractional (11/10)</option>
          </select>
        </div>

        <div>
          <label className="block text-xs text-gray-500 mb-1">
            Minimum ROI (%)
          </label>
          <input
            type="number"
            min={0}
            step={0.1}
            value={settings.minRoiPercent}
            onChange={(e) =>
              update({ minRoiPercent: Number(e.target.value) || 0 })
            }
            className="w-full px-3 py-2 text-sm bg-gray-800 border border-gray-700 rounded-lg text-white font-mono focus:outline-none focus:border-emerald-500"
          />
        </div>

        <div className="flex items-center justify-between">
          <label className="text-xs text-gray-400">
            Enable Notifications
          </label>
          <button
            onClick={() =>
              update({ enableNotifications: !settings.enableNotifications })
            }
            className={`w-10 h-5 rounded-full transition-colors relative ${
              settings.enableNotifications ? "bg-emerald-600" : "bg-gray-700"
            }`}
          >
            <span
              className={`absolute top-0.5 w-4 h-4 rounded-full bg-white transition-transform ${
                settings.enableNotifications
                  ? "translate-x-5"
                  : "translate-x-0.5"
              }`}
            />
          </button>
        </div>
      </div>
    </div>
  );
}
