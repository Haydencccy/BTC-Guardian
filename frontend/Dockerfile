# ── Stage 1: Build ──────────────────────────────────────────────────────────
FROM node:20-alpine AS builder
WORKDIR /app

# Copy package files and install deps
COPY package.json package-lock.json* ./
RUN npm ci --legacy-peer-deps

# Copy source and build
COPY . .
# .env is mounted or baked in at build time via --build-arg
ARG VITE_STARKNET_RPC
ARG VITE_GUARDIAN_VAULT_ADDRESS
ARG VITE_PRICE_ORACLE_ADDRESS
ARG VITE_MOCK_BTC_ADDRESS
ARG VITE_MOCK_USDC_ADDRESS
ARG VITE_JEDISWAP_ADAPTER_ADDRESS
ARG VITE_JEDISWAP_ROUTER_ADDRESS
ARG VITE_JEDISWAP_FACTORY_ADDRESS
ARG VITE_JEDISWAP_NFT_MANAGER_ADDRESS

RUN npm run build

# ── Stage 2: Serve ───────────────────────────────────────────────────────────
FROM nginx:1.27-alpine AS production
COPY --from=builder /app/dist /usr/share/nginx/html
COPY nginx.conf /etc/nginx/conf.d/default.conf
EXPOSE 80
CMD ["nginx", "-g", "daemon off;"]
