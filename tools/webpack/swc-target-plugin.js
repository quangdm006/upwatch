// Nx's swc-loader rule sets `loose: true` and no target, so swc falls back to ES5 in
// loose mode. An app's .swcrc only applies to files inside that app, so code bundled from
// libs/ would still be down-levelled, and loose ES5 breaks spreading a Map or Set
// (`[...map]`). This plugin sets one modern target for every file in the bundle.
// Add it after NxAppWebpackPlugin, which adds the rule when it is applied.
class SwcTargetPlugin {
  constructor(target = 'es2022') {
    this.target = target;
  }

  apply(compiler) {
    const rules = compiler.options.module.rules;
    const swcRules = rules.filter(
      (rule) =>
        rule &&
        typeof rule.loader === 'string' &&
        rule.loader.includes('swc-loader'),
    );
    if (swcRules.length === 0) {
      throw new Error('SwcTargetPlugin: no swc-loader rule found');
    }
    for (const rule of swcRules) {
      rule.options.jsc = {
        ...rule.options.jsc,
        target: this.target,
        loose: false,
        keepClassNames: true,
      };
    }
  }
}

module.exports = { SwcTargetPlugin };
