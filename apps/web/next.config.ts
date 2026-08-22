import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Preserve the project-specific AGENTS.md instructions during local development.
  agentRules: false,
};

export default nextConfig;
