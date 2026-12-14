import { Injectable } from '@nestjs/common';
import { runHttpCheck, runTcpCheck, type CheckOutcome } from '@upwatch/checks';
import { MonitorType, type Monitor } from '@upwatch/entities';

/** Runs the right check for a monitor. A separate provider so tests can replace it. */
@Injectable()
export class CheckRunner {
  run(monitor: Monitor): Promise<CheckOutcome> {
    if (monitor.type === MonitorType.Http) {
      return runHttpCheck({
        url: monitor.url ?? '',
        expectedStatusCode: monitor.expectedStatusCode ?? 200,
        keyword: monitor.keyword,
        timeoutMs: monitor.timeoutMs,
      });
    }
    return runTcpCheck({
      host: monitor.host ?? '',
      port: monitor.port ?? 0,
      timeoutMs: monitor.timeoutMs,
    });
  }
}
