import { INCIDENT_FAILURE_THRESHOLD, MonitorStatus } from '@upwatch/entities';

export type IncidentEvent = 'opened' | 'resolved';

export interface MonitorState {
  status: MonitorStatus;
  consecutiveFailures: number;
}

export interface Evaluation extends MonitorState {
  /** Set when this check opens or resolves an incident. */
  event: IncidentEvent | null;
}

/**
 * Incident state machine.
 * - A success resets the failure count; DOWN -> UP resolves the open incident.
 * - A failure increments it; reaching the threshold (2 in a row) turns the monitor DOWN
 *   and opens an incident. A single failure does not change the status (no flapping).
 */
export function evaluateCheck(
  state: MonitorState,
  ok: boolean,
  threshold = INCIDENT_FAILURE_THRESHOLD,
): Evaluation {
  if (ok) {
    return {
      status: MonitorStatus.Up,
      consecutiveFailures: 0,
      event: state.status === MonitorStatus.Down ? 'resolved' : null,
    };
  }

  const consecutiveFailures = state.consecutiveFailures + 1;
  if (consecutiveFailures >= threshold && state.status !== MonitorStatus.Down) {
    return { status: MonitorStatus.Down, consecutiveFailures, event: 'opened' };
  }
  return { status: state.status, consecutiveFailures, event: null };
}
