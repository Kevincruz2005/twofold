/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  webpack: (config, { webpack }) => {
    // Optional peer deps pulled in by WalletConnect / MetaMask SDK; not used in the browser bundle.
    config.externals.push("pino-pretty", "lokijs", "encoding");
    // wagmi's Base Account connector pulls in the Coinbase CDP SDK, which imports optional x402 payment
    // modules that aren't installed. Twofold uses neither, so skip them.
    config.plugins.push(new webpack.IgnorePlugin({ resourceRegExp: /^@x402\// }));
    // MetaMask SDK references React Native storage, which has no meaning in the browser.
    config.resolve.alias = { ...config.resolve.alias, "@react-native-async-storage/async-storage": false };
    return config;
  },
};

export default nextConfig;
