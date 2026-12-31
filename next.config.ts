import type { NextConfig } from "next";
const prefix = process.env.NEXT_PUBLIC_BASE_PATH || "";
const config: NextConfig = {
  devIndicators: false,
  poweredByHeader: false,
  basePath: prefix,
  ...(process.env.STATIC_EXPORT === "1"
    ? {
        output: "export",
        pageExtensions: ["tsx"],
        env: { NEXT_PUBLIC_STATIC: "1" },
      }
    : {}),
};
export default config;
