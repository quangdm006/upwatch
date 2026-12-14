import { Controller, Get, NotFoundException, Param } from '@nestjs/common';
import { EntityManager } from '@mikro-orm/mongodb';
import { Monitor, User, type MonitorStatus } from '@upwatch/entities';
import { ChecksService } from '../checks/checks.service';
import { NO_UPTIME, type UptimeDto } from '../checks/uptime';
import { overallStatus, type OverallStatus } from './overall-status';

export interface StatusPageDto {
  slug: string;
  overall: OverallStatus;
  monitors: {
    id: string;
    name: string;
    status: MonitorStatus;
    lastCheckedAt: string | null;
    uptime: UptimeDto;
  }[];
}

/**
 * Public, unauthenticated status page. Exposes only monitor names, states and uptime:
 * never URLs, hosts or the owner's email.
 */
@Controller('status')
export class StatusPageController {
  constructor(
    private readonly em: EntityManager,
    private readonly checks: ChecksService,
  ) {}

  @Get(':slug')
  async get(@Param('slug') slug: string): Promise<StatusPageDto> {
    const user = /^[a-z0-9-]{1,40}$/.test(slug)
      ? await this.em.findOne(User, { statusSlug: slug })
      : null;
    if (!user) throw new NotFoundException('Status page not found');

    const monitors = await this.em.find(
      Monitor,
      { owner: user.id, enabled: true },
      { orderBy: { name: 'asc' } },
    );
    const uptime = await this.checks.uptime(monitors.map((m) => m.id));
    return {
      slug,
      overall: overallStatus(monitors.map((m) => m.status)),
      monitors: monitors.map((m) => ({
        id: m.id,
        name: m.name,
        status: m.status,
        lastCheckedAt: m.lastCheckedAt?.toISOString() ?? null,
        uptime: uptime.get(m.id) ?? NO_UPTIME,
      })),
    };
  }
}
