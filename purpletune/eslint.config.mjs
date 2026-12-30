import next from "eslint-config-next/core-web-vitals";
import ts from "eslint-config-next/typescript";

const config = [
  ...next,
  ...ts,
  { ignores: [".next/**", "public/**", "next-env.d.ts"] },
  // Thumbnails come straight from YouTube's CDN; they must not be proxied or re-stored.
  { rules: { "@next/next/no-img-element": "off" } },
];
export default config;
