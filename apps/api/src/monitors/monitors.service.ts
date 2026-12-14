import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { EntityManager } from '@mikro-orm/mongodb';
import { CheckResult, Incident, Monitor, MonitorType } from '@upwatch/entities';
import { ChecksService } from '../checks/checks.service';
import type { LatencyPointDto } from '../checks/checks.service';
import { NO_UPTIME, type LatencyRange } from '../checks/uptime';
import { toMonitorDto, type MonitorDto } from './monitor.dto';
import {
  createMonitorSchema,
  type CreateMonitorInput,
  type UpdateMonitorInput,
} from './monitor.schemas';

/** Hard cap so one account cannot flood the check queue. */
export const MAX_MONITORS_PER_USER = 100;

@Injectable()
export class MonitorsService {
  constructor(
    private readonly em: EntityManager,
    private readonly checks: ChecksService,
  ) {}

  async list(userId: string): Promise<MonitorDto[]> {
    const monitors = await this.em.find(
      Monitor,
      { owner: userId },
      { orderBy: { createdAt: 'asc' } },
    );
    const uptime = await this.checks.uptime(monitors.map((m) => m.id));
    return monitors.map((m) => toMonitorDto(m, uptime.get(m.id) ?? NO_UPTIME));
  }

  async get(userId: string, id: string): Promise<MonitorDto> {
    return this.toDto(await this.findOwned(userId, id));
  }

  async create(userId: string, input: CreateMonitorInput): Promise<MonitorDto> {
    if (
      (await this.em.count(Monitor, { owner: userId })) >= MAX_MONITORS_PER_USER
    ) {
      throw new BadRequestException(
        `You can have at most ${MAX_MONITORS_PER_USER} monitors`,
      );
    }
    const monitor = this.em.create(Monitor, {
      owner: userId,
      name: input.name,
      type: input.type as MonitorType,
      intervalSeconds: input.intervalSeconds,
      nextCheckAt: new Date(),
    });
    applyInput(monitor, input);
    await this.em.flush();
    return this.toDto(monitor);
  }

  async update(
    userId: string,
    id: string,
    changes: UpdateMonitorInput,
  ): Promise<MonitorDto> {
    const monitor = await this.findOwned(userId, id);
    // Re-validate the whole monitor so type-specific rules still hold after the change.
    const merged = createMonitorSchema.safeParse({
      ...toInput(monitor),
      ...changes,
    });
    if (!merged.success) {
      throw new BadRequestException({
        statusCode: 400,
        error: 'Bad Request',
        message: 'Validation failed',
        issues: merged.error.issues.map((i) => ({
          path: i.path.join('.'),
          message: i.message,
        })),
      });
    }
    applyInput(monitor, merged.data);
    // Check right away with the new settings.
    monitor.nextCheckAt = new Date();
    await this.em.flush();
    return this.toDto(monitor);
  }

  async remove(userId: string, id: string): Promise<void> {
    const monitor = await this.findOwned(userId, id);
    await this.em.nativeDelete(Incident, { monitor: monitor.id });
    await this.em.nativeDelete(CheckResult, { monitor: monitor.id });
    await this.em.remove(monitor).flush();
  }

  async latency(
    userId: string,
    id: string,
    range: LatencyRange,
  ): Promise<LatencyPointDto[]> {
    const monitor = await this.findOwned(userId, id);
    return this.checks.latency(monitor.id, range);
  }

  /** 404 (not 403) for other users' monitors: do not reveal that they exist. */
  async findOwned(userId: string, id: string): Promise<Monitor> {
    const monitor = await this.em.findOne(Monitor, { id, owner: userId });
    if (!monitor) throw new NotFoundException('Monitor not found');
    return monitor;
  }

  private async toDto(monitor: Monitor): Promise<MonitorDto> {
    const uptime = await this.checks.uptime([monitor.id]);
    return toMonitorDto(monitor, uptime.get(monitor.id) ?? NO_UPTIME);
  }
}

function toInput(monitor: Monitor): Record<string, unknown> {
  const common = {
    name: monitor.name,
    intervalSeconds: monitor.intervalSeconds,
    timeoutMs: monitor.timeoutMs,
    enabled: monitor.enabled,
  };
  return monitor.type === MonitorType.Http
    ? {
        type: 'http',
        ...common,
        url: monitor.url,
        expectedStatusCode: monitor.expectedStatusCode,
        keyword: monitor.keyword,
      }
    : { type: 'tcp', ...common, host: monitor.host, port: monitor.port };
}

function applyInput(monitor: Monitor, input: CreateMonitorInput): void {
  monitor.name = input.name;
  monitor.intervalSeconds = input.intervalSeconds;
  monitor.timeoutMs = input.timeoutMs;
  monitor.enabled = input.enabled;
  if (input.type === 'http') {
    monitor.url = input.url;
    monitor.expectedStatusCode = input.expectedStatusCode;
    monitor.keyword = input.keyword;
    monitor.host = undefined;
    monitor.port = undefined;
  } else {
    monitor.host = input.host;
    monitor.port = input.port;
    monitor.url = undefined;
    monitor.expectedStatusCode = undefined;
    monitor.keyword = undefined;
  }
}
