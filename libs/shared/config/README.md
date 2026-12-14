# @upwatch/config

Typed configuration from environment variables (zod). Each app composes the schemas it
needs (`baseEnvSchema`, `mongoEnvSchema`, `rabbitmqEnvSchema`) and calls `loadConfig()`,
which fails fast with a list of invalid variables (values are never printed).
