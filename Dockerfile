# Feedbaq app image (Next.js standalone build)
FROM node:22-alpine AS deps
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci

FROM node:22-alpine AS build
WORKDIR /app
COPY --from=deps /app/node_modules ./node_modules
COPY . .
# Pages built ahead of time carry the domain, so the build needs to know it.
ARG APP_URL DASHBOARD_URL APP_HOST MARKETING_HOST PRODUCT_ROOT NEXT_PUBLIC_CONTACT_EMAIL
# Readable whatever the umask of the server that copied the files.
RUN npm run build && chmod -R a+rX public .next

FROM node:22-alpine
WORKDIR /app
ENV NODE_ENV=production PORT=3000 HOSTNAME=0.0.0.0
COPY --from=build /app/.next/standalone ./
COPY --from=build /app/.next/static ./.next/static
COPY --from=build /app/public ./public
USER node
EXPOSE 3000
CMD ["node", "server.js"]
