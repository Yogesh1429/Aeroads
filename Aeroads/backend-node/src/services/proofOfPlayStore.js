const proofLogs = [];

export function addProofLog(log) {
  const item = {
    proofId: Date.now(),
    campaignId: log.campaignId,
    screenCode: log.screenCode,
    playedAt: new Date().toISOString(),
    durationSeconds: log.durationSeconds || 0,
    status: log.status || "Played"
  };

  proofLogs.unshift(item);
  return item;
}

export function getProofLogs() {
  return proofLogs;
}