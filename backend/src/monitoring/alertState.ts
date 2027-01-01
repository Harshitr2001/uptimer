export interface AlertState {
  failures: number;
  alerted: boolean;
}

export type AlertEvent = 'down' | 'recovered';

/**
 * Decides whether one check result should notify anyone: once when a monitor has failed
 * `threshold` times in a row, and once when it works again. A threshold of 0 means never.
 */
export function nextAlertState(
  state: AlertState,
  up: boolean,
  threshold: number
): { state: AlertState; event: AlertEvent | null } {
  if (up) {
    return { state: { failures: 0, alerted: false }, event: state.alerted ? 'recovered' : null };
  }
  const failures = state.failures + 1;
  const shouldAlert = !state.alerted && threshold > 0 && failures >= threshold;
  return { state: { failures, alerted: state.alerted || shouldAlert }, event: shouldAlert ? 'down' : null };
}
