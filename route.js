// Distances are metres along the course's forward (-Z) axis.
export const ringCount = 30;
export const ringDistance = (i) => 204 + 235 * i;
export const finalGate = ringDistance(ringCount - 1);
export const ringOpacity = 0.9;
