import { useEffect, useState } from "react";
import { connectToBackground } from "@infrastructure/chrome/messaging.ts";
import type {
  ArbitrageOpportunity,
  BookmakerStatus,
} from "@domain/types.ts";
import type { ArbitrageOpportunitiesResponseMessage } from "@shared/messages.ts";

interface ArbitrageState {
  opportunities: ArbitrageOpportunity[];
  activeBookmakers: Array<{
    slug: string;
    status: BookmakerStatus;
    tabId: number;
    lastScrapedAt: number | null;
  }>;
  isConnected: boolean;
}

export function useArbitrageOpportunities(): ArbitrageState {
  const [state, setState] = useState<ArbitrageState>({
    opportunities: [],
    activeBookmakers: [],
    isConnected: false,
  });

  useEffect(() => {
    const port = connectToBackground();

    port.onMessage.addListener((msg: unknown) => {
      const message = msg as ArbitrageOpportunitiesResponseMessage;
      if (message.type === "ARBITRAGE_OPPORTUNITIES_RESPONSE") {
        setState({
          opportunities: message.payload.opportunities,
          activeBookmakers: message.payload.activeBookmakers,
          isConnected: true,
        });
      }
    });

    port.onDisconnect.addListener(() => {
      setState((prev) => ({ ...prev, isConnected: false }));
    });

    port.postMessage({ type: "GET_ARBITRAGE_OPPORTUNITIES" });

    return () => port.disconnect();
  }, []);

  return state;
}
