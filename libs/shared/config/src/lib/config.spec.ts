import {
  baseEnvSchema,
  ConfigError,
  loadConfig,
  mongoEnvSchema,
  rabbitmqEnvSchema,
} from './config.js';

const schema = baseEnvSchema
  .extend(mongoEnvSchema.shape)
  .extend(rabbitmqEnvSchema.shape);

describe('loadConfig', () => {
  it('parses a valid environment and applies defaults', () => {
    const config = loadConfig(schema, {
      PORT: '3000',
      MONGO_URL: 'mongodb://user:pass@localhost:27017/upwatch',
      RABBITMQ_URL: 'amqp://user:pass@localhost:5672',
    });

    expect(config).toEqual({
      NODE_ENV: 'development',
      LOG_LEVEL: 'info',
      PORT: 3000,
      MONGO_URL: 'mongodb://user:pass@localhost:27017/upwatch',
      RABBITMQ_URL: 'amqp://user:pass@localhost:5672',
    });
  });

  it('lists every invalid variable', () => {
    expect.assertions(3);
    try {
      loadConfig(schema, { PORT: 'abc', MONGO_URL: 'http://localhost' });
    } catch (error) {
      expect(error).toBeInstanceOf(ConfigError);
      const issues = (error as ConfigError).issues.map((i) => i.split(':')[0]);
      expect(issues).toEqual(
        expect.arrayContaining(['PORT', 'MONGO_URL', 'RABBITMQ_URL']),
      );
      expect((error as ConfigError).message).not.toContain('localhost');
    }
  });
});
