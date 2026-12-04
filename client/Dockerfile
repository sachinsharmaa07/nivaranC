# Stage 1: build the React app
FROM node:22-alpine AS build

WORKDIR /app
COPY package*.json ./
RUN npm ci

COPY . .
# "/" makes the app call the API (and Socket.io) on the same origin it was loaded from,
# so this one image works on localhost and on any domain.
ENV VITE_API_URL=/
RUN npm run build

# Stage 2: nginx serves the built files and proxies /api, /socket.io, /uploads to the backend
FROM nginx:stable-alpine
COPY nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /app/dist /usr/share/nginx/html
