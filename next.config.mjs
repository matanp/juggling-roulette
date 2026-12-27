/** @type {import('next').NextConfig} */
const nextConfig = {
  // Stop `next dev` writing an AGENTS.md into the repo.
  agentRules: false,
  experimental: { agentUpgrade: false },
};

export default nextConfig;
