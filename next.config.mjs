import { networkInterfaces } from 'node:os';

// Lets a phone on the same network use `next dev`. These are this machine's exact addresses,
// because a wildcard such as 192.168.*.* would also match public hostnames.
const ownAddresses = Object.values(networkInterfaces())
  .flat()
  .filter((address) => address.family === 'IPv4' && !address.internal)
  .map((address) => address.address);

/** @type {import('next').NextConfig} */
const nextConfig = {
  agentRules: false,
  allowedDevOrigins: ownAddresses,
};

export default nextConfig;
