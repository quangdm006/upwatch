import { BadRequestException } from '@nestjs/common';
import { z } from 'zod';
import { ZodValidationPipe } from './zod-validation.pipe';

describe('ZodValidationPipe', () => {
  const pipe = new ZodValidationPipe(z.object({ age: z.number().int() }));

  it('returns parsed data', () => {
    expect(pipe.transform({ age: 3 })).toEqual({ age: 3 });
  });

  it('throws 400 with the failing paths', () => {
    let error: unknown;
    try {
      pipe.transform({ age: 'x' });
    } catch (e) {
      error = e;
    }
    expect(error).toBeInstanceOf(BadRequestException);
    const body = (error as BadRequestException).getResponse() as {
      issues: { path: string }[];
    };
    expect(body.issues.map((i) => i.path)).toEqual(['age']);
  });
});
