const requiredOrigins = [
  'https://attend-ease-gules.vercel.app',
  'http://localhost:5173',
  'http://localhost:5300',
];

export function createCorsOptions(clientUrl = '') {
  const allowedOrigins = new Set([
    ...requiredOrigins,
    ...clientUrl.split(',').map(origin => origin.trim()).filter(Boolean),
  ]);

  return {
    origin(origin, callback) {
      callback(null, !origin || allowedOrigins.has(origin));
    },
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization'],
    optionsSuccessStatus: 204,
  };
}
