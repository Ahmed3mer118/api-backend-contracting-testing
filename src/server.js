import app from './app.js';
import config from './config/index.js';

app.listen(config.port, () => {
  console.log(`Construction module API running on port ${config.port}`);
  console.log(`Environment: ${config.nodeEnv}`);
});
