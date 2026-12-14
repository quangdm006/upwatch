import { Module } from '@nestjs/common';
import { MonitorsModule } from '../monitors/monitors.module';
import { IncidentsController } from './incidents.controller';

@Module({
  imports: [MonitorsModule],
  controllers: [IncidentsController],
})
export class IncidentsModule {}
