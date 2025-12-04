/** @type {import('next').NextConfig} */
const nextConfig = {
  experimental: {
    serverComponentsExternalPackages: [
      "@ffmpeg-installer/ffmpeg",
      "fluent-ffmpeg",
      "sharp",
    ],
  },
  webpack(config) {
    config.module.rules.push({
      test: /\.svg$/,
      use: ["@svgr/webpack"],
    });

    config.externals = config.externals || [];
    config.externals.push({
      "@ffmpeg-installer/ffmpeg": "commonjs @ffmpeg-installer/ffmpeg",
      "fluent-ffmpeg": "commonjs fluent-ffmpeg",
      sharp: "commonjs sharp",
    });

    return config;
  },
};

export default nextConfig;
