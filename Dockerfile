# CAFSO web — build the SPA, then serve the static bundle.
FROM node:22-slim AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci
COPY . .
RUN npm run build

FROM node:22-slim
WORKDIR /app
ENV NODE_ENV=production
COPY --from=build /app/server.js ./server.js
COPY --from=build /app/public ./public
EXPOSE 3000
CMD ["node", "server.js"]
