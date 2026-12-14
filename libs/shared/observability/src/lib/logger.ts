import type { LoggerService } from '@nestjs/common';
import winston from 'winston';

export type LogLevel = 'error' | 'warn' | 'info' | 'http' | 'verbose' | 'debug';

/** JSON logger (one object per line on stdout), ready for any log collector. */
export function createLogger(service: string, level: LogLevel): winston.Logger {
  return winston.createLogger({
    level,
    defaultMeta: { service },
    format: winston.format.combine(
      winston.format.timestamp(),
      winston.format.errors({ stack: true }),
      winston.format.json(),
    ),
    transports: [new winston.transports.Console()],
  });
}

/** Adapts winston to Nest's LoggerService so framework logs are JSON too. */
export class WinstonLoggerService implements LoggerService {
  constructor(private readonly logger: winston.Logger) {}

  log(message: unknown, context?: string): void {
    this.write('info', message, context);
  }

  error(message: unknown, stackOrContext?: string, context?: string): void {
    // Nest calls error(message, stack, context) or error(message, context).
    if (context !== undefined) {
      this.write('error', message, context, stackOrContext);
    } else {
      this.write('error', message, stackOrContext);
    }
  }

  warn(message: unknown, context?: string): void {
    this.write('warn', message, context);
  }

  debug(message: unknown, context?: string): void {
    this.write('debug', message, context);
  }

  verbose(message: unknown, context?: string): void {
    this.write('verbose', message, context);
  }

  private write(
    level: LogLevel,
    message: unknown,
    context?: string,
    stack?: string,
  ): void {
    if (message instanceof Error) {
      this.logger.log(level, message.message, {
        context,
        stack: stack ?? message.stack,
      });
    } else if (typeof message === 'object' && message !== null) {
      this.logger.log(level, '', { context, ...message });
    } else {
      this.logger.log(level, String(message), { context, stack });
    }
  }
}
