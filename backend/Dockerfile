# Backend image: Node.js + Express REST API.
FROM node:22-alpine

WORKDIR /app

# Copy only the dependency files first. Docker caches this layer, so
# `npm ci` reruns only when package.json or package-lock.json change.
COPY package.json package-lock.json ./
RUN npm ci --omit=dev && npm cache clean --force

COPY src ./src

ENV NODE_ENV=production \
    PORT=3000

# Run as the unprivileged "node" user that the base image provides, not as root.
USER node

EXPOSE 3000

HEALTHCHECK --interval=10s --timeout=3s --start-period=10s --retries=3 \
  CMD wget -qO- http://127.0.0.1:3000/api/health || exit 1

CMD ["node", "src/server.js"]
