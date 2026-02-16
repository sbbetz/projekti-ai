import type { ExtensionMessage } from "@shared/messages.ts";
import { POPUP_PORT_NAME } from "@shared/constants.ts";

// ---- Content Script Side ----

export function sendToBackground(message: ExtensionMessage): void {
  chrome.runtime.sendMessage(message);
}

export function onMessageFromBackground(
  handler: (message: ExtensionMessage) => void
): void {
  chrome.runtime.onMessage.addListener((msg: ExtensionMessage) => {
    handler(msg);
  });
}

// ---- Background Worker Side ----

export function onMessageFromContentScript(
  handler: (
    message: ExtensionMessage,
    sender: chrome.runtime.MessageSender
  ) => void
): void {
  chrome.runtime.onMessage.addListener(
    (msg: ExtensionMessage, sender: chrome.runtime.MessageSender) => {
      handler(msg, sender);
    }
  );
}

export function sendToTab(tabId: number, message: ExtensionMessage): void {
  chrome.tabs.sendMessage(tabId, message);
}

const popupPorts: Set<chrome.runtime.Port> = new Set();

export function onPopupConnect(
  handler: (port: chrome.runtime.Port) => void
): void {
  chrome.runtime.onConnect.addListener((port) => {
    if (port.name === POPUP_PORT_NAME) {
      popupPorts.add(port);
      port.onDisconnect.addListener(() => popupPorts.delete(port));
      handler(port);
    }
  });
}

export function broadcastToPopup(message: ExtensionMessage): void {
  for (const port of popupPorts) {
    port.postMessage(message);
  }
}

// ---- Popup Side ----

export function connectToBackground(): chrome.runtime.Port {
  return chrome.runtime.connect({ name: POPUP_PORT_NAME });
}
