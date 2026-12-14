import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  Patch,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import { CurrentUser, type AuthUser } from '../auth/current-user.decorator';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import type { LatencyPointDto } from '../checks/checks.service';
import type { LatencyRange } from '../checks/uptime';
import { ParseObjectIdPipe } from '../common/object-id.pipe';
import { ZodValidationPipe } from '../common/zod-validation.pipe';
import type { MonitorDto } from './monitor.dto';
import {
  createMonitorSchema,
  latencyQuerySchema,
  updateMonitorSchema,
  type CreateMonitorInput,
  type UpdateMonitorInput,
} from './monitor.schemas';
import { MonitorsService } from './monitors.service';

@Controller('monitors')
@UseGuards(JwtAuthGuard)
export class MonitorsController {
  constructor(private readonly monitors: MonitorsService) {}

  @Get()
  list(@CurrentUser() user: AuthUser): Promise<MonitorDto[]> {
    return this.monitors.list(user.userId);
  }

  @Post()
  create(
    @CurrentUser() user: AuthUser,
    @Body(new ZodValidationPipe(createMonitorSchema)) body: CreateMonitorInput,
  ): Promise<MonitorDto> {
    return this.monitors.create(user.userId, body);
  }

  @Get(':id')
  get(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseObjectIdPipe) id: string,
  ): Promise<MonitorDto> {
    return this.monitors.get(user.userId, id);
  }

  @Patch(':id')
  update(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseObjectIdPipe) id: string,
    @Body(new ZodValidationPipe(updateMonitorSchema)) body: UpdateMonitorInput,
  ): Promise<MonitorDto> {
    return this.monitors.update(user.userId, id, body);
  }

  @Delete(':id')
  @HttpCode(204)
  remove(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseObjectIdPipe) id: string,
  ): Promise<void> {
    return this.monitors.remove(user.userId, id);
  }

  @Get(':id/latency')
  latency(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseObjectIdPipe) id: string,
    @Query(new ZodValidationPipe(latencyQuerySchema))
    query: { range: LatencyRange },
  ): Promise<LatencyPointDto[]> {
    return this.monitors.latency(user.userId, id, query.range);
  }
}
