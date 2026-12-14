const { NxAppWebpackPlugin } = require('@nx/webpack/app-plugin');
const { join } = require('path');
// Build tooling shared by the Nest apps, not app code, so the module-boundary rule does not apply.
// eslint-disable-next-line @nx/enforce-module-boundaries
const { SwcTargetPlugin } = require('../../tools/webpack/swc-target-plugin');

module.exports = {
  output: {
    path: join(__dirname, 'dist'),
    clean: true,
    ...(process.env.NODE_ENV !== 'production' && {
      devtoolModuleFilenameTemplate: '[absolute-resource-path]',
    }),
  },
  plugins: [
    new NxAppWebpackPlugin({
      target: 'node',
      // swc: fast, and avoids ts-loader's rootDir check that breaks on Windows when the
      // drive letter casing differs. Type checking is the separate `typecheck` target.
      compiler: 'swc',
      main: './src/main.ts',
      tsConfig: './tsconfig.app.json',
      assets: ['./src/assets'],
      optimization: false,
      outputHashing: 'none',
      generatePackageJson: false,
      sourceMap: true,
    }),
    new SwcTargetPlugin(),
  ],
};
