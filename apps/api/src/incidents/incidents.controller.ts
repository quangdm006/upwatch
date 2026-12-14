import { Controller, Get, Param, UseGuards } from '@nestjs/common';
import { EntityManager } from '@mikro-orm/mongodb';
import { Incident } from '@upwatch/entities';
import { CurrentUser, type AuthUser } from '../auth/current-user.decorator';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { ParseObjectIdPipe } from '../common/object-id.pipe';
import { MonitorsService } from '../monitors/monitors.service';

export interface IncidentDto {
  id: string;
  startedAt: string;
  resolvedAt: string | null;
  cause: string;
  /** Up to now for open incidents. */
  durationSeconds: number;
}

@Controller('monitors/:id/incidents')
@UseGuards(JwtAuthGuard)
export class IncidentsController {
  constructor(
    private readonly em: EntityManager,
    private readonly monitors: MonitorsService,
  ) {}

  /** The 50 most recent incidents of a monitor, newest first. */
  @Get()
  async list(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseObjectIdPipe) id: string,
  ): Promise<IncidentDto[]> {
    const monitor = await this.monitors.findOwned(user.userId, id);
    const incidents = await this.em.find(
      Incident,
      { monitor: monitor.id },
      { orderBy: { startedAt: 'desc' }, limit: 50 },
    );
    const now = Date.now();
    return incidents.map((incident) => ({
      id: incident.id,
      startedAt: incident.startedAt.toISOString(),
      resolvedAt: incident.resolvedAt?.toISOString() ?? null,
      cause: incident.cause,
      durationSeconds: Math.round(
        ((incident.resolvedAt?.getTime() ?? now) -
          incident.startedAt.getTime()) /
          1000,
      ),
    }));
  }
}
