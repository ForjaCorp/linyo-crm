const requiredWorkers = [
  "whatsapp-outbound",
  "incoming-webhooks",
  "outgoing-webhooks",
  "crm-automations",
] as const;

export type WorkerName = (typeof requiredWorkers)[number];

const readyWorkers = new Set<WorkerName>();

export function setWorkerReady(name: WorkerName, ready: boolean): void {
  if (ready) {
    readyWorkers.add(name);
  } else {
    readyWorkers.delete(name);
  }
}

export function areWorkersReady(): boolean {
  return requiredWorkers.every((name) => readyWorkers.has(name));
}
