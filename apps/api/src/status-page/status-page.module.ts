import { Module } from '@nestjs/common';
import { ChecksModule } from '../checks/checks.module';
import { StatusPageController } from './status-page.controller';

@Module({
  imports: [ChecksModule],
  controllers: [StatusPageController],
})
export class StatusPageModule {}
