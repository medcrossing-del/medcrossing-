
/** @type {import('next').NextConfig} */
const nextConfig = {
  experimental: {
    esmExternals: true,
  },
  env: {
    NEXT_PUBLIC_GEMINI_API_KEY: process.env.NEXT_PUBLIC_GEMINI_API_KEY ,
  },
  webpack: (config, { isServer }) => {
    if (!isServer) {
      // Don't resolve Node.js modules on the client side
      config.resolve.fallback = {
        ...config.resolve.fallback,
        fs: false,
        net: false,
        dns: false,
        tls: false,
        http2: false,
        child_process: false,
        'googleapis': false,
        'google-auth-library': false,
        'node:buffer': false,
        'node:fs': false,
        'node:https': false,
        'node:http': false,
        'node:net': false,
        'node:path': false,
        'node:process': false,
        'node:stream/web': false,
        'node:stream': false,
        'node:url': false,
        'node:util': false,
        'node:zlib': false,
        buffer: false,
        https: false,
        http: false,
        path: false,
        process: false,
        stream: false,
        url: false,
        util: false,
        zlib: false,
      };

      // Exclude googleapis and related packages from client bundle
      config.externals = config.externals || [];
      config.externals.push({
        'googleapis': 'commonjs googleapis',
        'google-auth-library': 'commonjs google-auth-library',
        'node-fetch': 'commonjs node-fetch',
        'gaxios': 'commonjs gaxios',
      });
    }

    return config;
  },
  images: {
    unoptimized: true,
  },
  trailingSlash: false,
  reactStrictMode: false,
};

module.exports = nextConfig;
