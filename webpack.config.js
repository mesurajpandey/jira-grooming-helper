const path = require('path');

module.exports = [
  {
    entry: './src-frontend/index.js',
    output: {
      filename: 'bundle.js',
      path: path.resolve(__dirname, 'static/panel'),
    },
    mode: 'production',
  },
  {
    entry: './static/config/config.js',
    output: {
      filename: 'config-bundle.js',
      path: path.resolve(__dirname, 'static/config'),
    },
    mode: 'production',
  }
];
