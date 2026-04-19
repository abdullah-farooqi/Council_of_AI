/**
 * webpack.config.js for Council of AI Extension
 */
const path = require('path');

/**@type {import('webpack').Configuration}*/
module.exports = {
  mode: 'development',
  entry: {
    extension: './src/extension.ts'
  },
  output: {
    filename: '[name].js',
    path: path.resolve(__dirname, 'dist'),
    libraryTarget: 'commonjs'
  },
  externals: {
    vscode: 'commonjs vscode',
    '@xenova/transformers': 'commonjs @xenova/transformers',
  },
  target: 'node',
  resolve: {
    extensions: ['.ts', '.js']
  },
  module: {
    rules: [
      {
        test: /\.ts$/,
        exclude: /node_modules/,
        use: [
          {
            loader: 'ts-loader',
            options: {
              compilerOptions: {
                module: 'ES2022',
                moduleResolution: 'node'
              }
            }
          }
        ]
      }
    ]
  },
  devtool: 'nosources-source-map',
};
