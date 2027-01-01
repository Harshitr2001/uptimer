import type { NextConfig } from 'next';

const serverUrl = process.env.NEXT_PUBLIC_HTTP_SERVER_URL || 'http://localhost:5000';

const nextConfig: NextConfig = {
  distDir: 'build',
  poweredByHeader: false,
  turbopack: { root: import.meta.dirname },
  // The browser calls /graphql on this site, so the login cookie belongs to this site.
  // Safari blocks cookies that come from another domain.
  async rewrites() {
    return [{ source: '/graphql', destination: `${serverUrl}/graphql` }];
  },
  async redirects() {
    return [
      { source: '/uptime', destination: '/status', permanent: false },
      { source: '/uptime/view', destination: '/status', permanent: false }
    ];
  }
};

export default nextConfig;
