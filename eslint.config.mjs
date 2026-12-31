import next from "eslint-config-next/core-web-vitals";
const config = [
  ...next,
  { ignores: [".next/**", "next-env.d.ts", "node_modules/**", ".vercel/**"] },
];
export default config;
