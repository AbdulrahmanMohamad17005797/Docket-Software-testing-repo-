# One image for the whole system: the React app is built, then served by the Express backend.
# Build:  docker build -t docket .
# Run:    docker run -p 5000:5000 -e MONGO_URI="mongodb+srv://..." -e JWT_SECRET="a-long-random-text" docket

# 1) Build the front end
FROM node:20-alpine AS frontend
WORKDIR /app/frontend
COPY frontend/package*.json ./
RUN npm ci
COPY frontend/ ./
ARG VITE_DEMO_ACCOUNTS=true
ENV VITE_DEMO_ACCOUNTS=$VITE_DEMO_ACCOUNTS
RUN npm run build

# 2) The backend, with the built front end next to it (config.frontendDist = ../../frontend/dist)
FROM node:20-alpine
ENV NODE_ENV=production
WORKDIR /app/backend
COPY backend/package*.json ./
RUN npm ci --omit=dev
COPY backend/src ./src
COPY --from=frontend /app/frontend/dist /app/frontend/dist
EXPOSE 5000
HEALTHCHECK CMD wget -qO- http://localhost:${PORT:-5000}/api/health || exit 1
CMD ["node", "src/server.js"]
