import { Global, Module, type DynamicModule } from '@nestjs/common';

/** Makes the validated config injectable everywhere under the given token. */
@Global()
@Module({})
export class ConfigModule {
  static register(token: symbol, config: object): DynamicModule {
    return {
      module: ConfigModule,
      providers: [{ provide: token, useValue: config }],
      exports: [token],
    };
  }
}
