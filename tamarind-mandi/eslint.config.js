const expoConfig = require('eslint-config-expo/flat');

module.exports = [
  ...expoConfig,
  {
    ignores: [
      'node_modules/**',
      'dist/**',
      'android/**',
      'ios/**',
      '.expo/**',
      'coverage/**',
      'dist-web/**',
      'android/**',
      'ios/**',
    ],
  },
  {
    rules: {
      // Data-loading effects are intentional in this offline SQLite app
      'react-hooks/set-state-in-effect': 'off',
      'react/no-unescaped-entities': 'off',
    },
  },
];
