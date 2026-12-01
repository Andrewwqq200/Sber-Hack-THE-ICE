module.exports = ({ config }) => {
  if (process.env.SMILE_DOCKER_WEB !== '1') return config;

  return { ...config, web: { ...config.web, output: 'single' } };
};
