FROM node:24-bookworm
WORKDIR /srv
COPY package*.json ./
COPY apps/api/package.json apps/api/
COPY apps/web/package.json apps/web/
RUN npm ci
COPY apps/ ./apps/
RUN npm run build
USER node
EXPOSE 3001
CMD ["sh", "-ec", "(cd apps/api && ../../node_modules/.bin/prisma migrate deploy) && node apps/api/dist/seed.js && exec node apps/api/dist/server.js"]
