const { override, addWebpackModuleRule } = require('customize-cra');

module.exports = override(
  (config) => {
    // Fix the allowedHosts issue
    if (config.devServer) {
      config.devServer.allowedHosts = 'all';
    }
    return config;
  }
);
