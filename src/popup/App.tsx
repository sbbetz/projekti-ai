import { useState } from "react";
import { Header } from "./components/Header.tsx";
import { StatusIndicator } from "./components/StatusIndicator.tsx";
import { ArbitrageList } from "./components/ArbitrageList.tsx";
import { SettingsPanel } from "./components/SettingsPanel.tsx";
import { useArbitrageOpportunities } from "./hooks/useArbitrageOpportunities.ts";
import { useSettings } from "./hooks/useSettings.ts";

export function App() {
  const { opportunities, activeBookmakers, isConnected } =
    useArbitrageOpportunities();
  const { settings, updateSettings } = useSettings();
  const [showSettings, setShowSettings] = useState(false);

  // Filter: show all non-arb markets, but only arbs above min ROI threshold
  const filteredOpportunities = opportunities.filter(
    (opp) => !opp.isArbitrage || opp.roiPercent >= settings.minRoiPercent
  );

  return (
    <div className="w-[420px] min-h-[500px] max-h-[600px] flex flex-col bg-gray-950 text-gray-100">
      <Header
        isConnected={isConnected}
        onSettingsClick={() => setShowSettings(!showSettings)}
      />
      <StatusIndicator bookmakers={activeBookmakers} />

      {showSettings ? (
        <SettingsPanel
          settings={settings}
          onUpdate={updateSettings}
          onClose={() => setShowSettings(false)}
        />
      ) : (
        <ArbitrageList
          opportunities={filteredOpportunities}
          totalStake={settings.totalStake}
          oddsFormat={settings.oddsFormat}
        />
      )}
    </div>
  );
}
