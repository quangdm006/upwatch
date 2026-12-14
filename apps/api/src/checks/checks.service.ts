import { Injectable } from '@nestjs/common';
import { EntityManager, ObjectId } from '@mikro-orm/mongodb';
import { CheckResult, CheckStatus } from '@upwatch/entities';
import {
  DAY_MS,
  RANGE_SETTINGS,
  toPercent,
  type LatencyRange,
  type UptimeDto,
} from './uptime';

export interface LatencyPointDto {
  /** Start of the time bucket. */
  ts: string;
  /** Average latency of successful checks in the bucket; null if all failed. */
  avgLatencyMs: number | null;
  checks: number;
  failures: number;
}

interface UptimeRow {
  _id: ObjectId;
  total24: number;
  up24: number;
  total7: number;
  up7: number;
  total30: number;
  up30: number;
}

interface LatencyRow {
  _id: Date;
  avgLatencyMs: number | null;
  checks: number;
  failures: number;
}

/** Read side of check results: uptime percentages and latency charts (aggregations). */
@Injectable()
export class ChecksService {
  constructor(private readonly em: EntityManager) {}

  async uptime(
    monitorIds: string[],
    now = new Date(),
  ): Promise<Map<string, UptimeDto>> {
    const result = new Map<string, UptimeDto>();
    if (monitorIds.length === 0) return result;

    const since = (ms: number) => new Date(now.getTime() - ms);
    const isUp = { $eq: ['$status', CheckStatus.Up] };
    const countIf = (condition: object) => ({
      $sum: { $cond: [condition, 1, 0] },
    });
    const newerThan = (ms: number) => ({ $gte: ['$ts', since(ms)] });

    const rows: UptimeRow[] = await this.em.aggregate(CheckResult, [
      {
        $match: {
          monitorId: { $in: monitorIds.map((id) => new ObjectId(id)) },
          ts: { $gte: since(30 * DAY_MS) },
        },
      },
      {
        $group: {
          _id: '$monitorId',
          total30: { $sum: 1 },
          up30: countIf(isUp),
          total7: countIf(newerThan(7 * DAY_MS)),
          up7: countIf({ $and: [newerThan(7 * DAY_MS), isUp] }),
          total24: countIf(newerThan(DAY_MS)),
          up24: countIf({ $and: [newerThan(DAY_MS), isUp] }),
        },
      },
    ]);

    for (const id of monitorIds)
      result.set(id, { h24: null, d7: null, d30: null });
    for (const row of rows) {
      result.set(row._id.toHexString(), {
        h24: toPercent(row.up24, row.total24),
        d7: toPercent(row.up7, row.total7),
        d30: toPercent(row.up30, row.total30),
      });
    }
    return result;
  }

  async latency(
    monitorId: string,
    range: LatencyRange,
    now = new Date(),
  ): Promise<LatencyPointDto[]> {
    const { durationMs, unit, binSize } = RANGE_SETTINGS[range];
    const rows: LatencyRow[] = await this.em.aggregate(CheckResult, [
      {
        $match: {
          monitorId: new ObjectId(monitorId),
          ts: { $gte: new Date(now.getTime() - durationMs) },
        },
      },
      {
        $group: {
          _id: { $dateTrunc: { date: '$ts', unit, binSize } },
          // $avg skips nulls, so failed checks (timeouts) do not distort latency.
          avgLatencyMs: {
            $avg: {
              $cond: [{ $eq: ['$status', CheckStatus.Up] }, '$latencyMs', null],
            },
          },
          checks: { $sum: 1 },
          failures: {
            $sum: { $cond: [{ $eq: ['$status', CheckStatus.Down] }, 1, 0] },
          },
        },
      },
      { $sort: { _id: 1 } },
    ]);

    return rows.map((row) => ({
      ts: row._id.toISOString(),
      avgLatencyMs:
        row.avgLatencyMs === null ? null : Math.round(row.avgLatencyMs),
      checks: row.checks,
      failures: row.failures,
    }));
  }
}
