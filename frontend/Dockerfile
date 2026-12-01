FROM node:24-bookworm-slim AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --no-audit --no-fund
COPY . .
ARG EXPO_PUBLIC_DGIS_API_KEY
ENV CI=1 EXPO_NO_TELEMETRY=1 SMILE_DOCKER_WEB=1 EXPO_PUBLIC_API_BASE_URL=/
RUN npm exec -- expo export --platform web

FROM nginx:stable-alpine
COPY nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /app/dist/ /usr/share/nginx/html/
