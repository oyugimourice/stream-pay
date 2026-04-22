/** @type {import('next').NextConfig} */
const nextConfig = {
  output: 'standalone',
  transpilePackages: ['@streampay/shared'],
}

module.exports = nextConfig
