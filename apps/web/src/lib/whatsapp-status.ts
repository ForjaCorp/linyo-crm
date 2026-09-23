function hasConnectedStatus(account: unknown): boolean {
  if (typeof account === "string") {
    return account === "CONNECTED";
  }

  return (
    account !== null &&
    typeof account === "object" &&
    "status" in account &&
    account.status === "CONNECTED"
  );
}

export function isWhatsAppConnected(response: unknown): boolean {
  if (typeof response === "string") {
    return hasConnectedStatus(response);
  }

  if (Array.isArray(response)) {
    return response.some(hasConnectedStatus);
  }

  if (response !== null && typeof response === "object") {
    if ("items" in response && Array.isArray(response.items)) {
      return response.items.some(hasConnectedStatus);
    }

    return hasConnectedStatus(response);
  }

  return false;
}
