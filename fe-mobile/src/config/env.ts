export type AppEnv = 'development' | 'staging' | 'production';

interface EnvConfig {
  apiUrl: string;
  env: AppEnv;
}

// Must be read as a literal `process.env.EXPO_PUBLIC_*`: Expo inlines these at build
// time, so a dynamic `process.env[key]` is undefined in release builds.
const apiUrl = process.env.EXPO_PUBLIC_API_URL ?? 'http://localhost:5085';

function resolveAppEnv(): AppEnv {
  const raw = process.env.EXPO_PUBLIC_ENV ?? 'development';
  if (raw === 'development' || raw === 'staging' || raw === 'production') {
    return raw;
  }
  return 'development';
}

export const env: EnvConfig = {
  apiUrl,
  env: resolveAppEnv(),
};

export const isProduction = env.env === 'production';
export const isDevelopment = env.env === 'development';
