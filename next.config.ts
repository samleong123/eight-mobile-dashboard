import type { NextConfig } from "next";

const isDev = process.env.NODE_ENV === "development";

const nextConfig: NextConfig = {
	output: isDev ? undefined : "export",
	allowedDevOrigins: isDev
		? ["localhost", "127.0.0.1", "192.168.1.12"]
		: undefined,
	async rewrites() {
		if (!isDev) return [];
		return [
			{
				source: "/api/v1/:path*",
				destination: "https://account.eight.com.sg/api/v1/:path*",
			},
		];
	},
};

export default nextConfig;
