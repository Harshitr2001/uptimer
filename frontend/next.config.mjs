const serverUrl = process.env.NEXT_PUBLIC_HTTP_SERVER_URL || 'http://localhost:5000';

/** @type {import('next').NextConfig} */
const nextConfig = {
  distDir: 'build',
  // The browser calls /graphql on this site, so the login cookie belongs to this site.
  // Safari blocks cookies that come from another domain.
  async rewrites() {
    return [{ source: '/graphql', destination: `${serverUrl}/graphql` }];
  },
  images: {
    remotePatterns: [
      {
        protocol: 'https',
        hostname: '**'
      }
    ]
  }
};

export default nextConfig;
