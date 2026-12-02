# ==============================================================================
# Giai đoạn 1: Biên dịch ứng dụng React + Vite (Builder Stage)
# ==============================================================================
FROM node:22-alpine AS builder

WORKDIR /app

COPY package*.json ./

RUN npm ci

COPY . .

# Cho phép truyền địa chỉ API khi build image (mặc định dùng đường dẫn tương đối /api qua Nginx proxy hoặc localhost)
ARG VITE_API_BASE_URL=/api
ENV VITE_API_BASE_URL=${VITE_API_BASE_URL}

RUN npm run build

# ==============================================================================
# Giai đoạn 2: Máy chủ Nginx phục vụ SPA & Reverse Proxy (Production Runner)
# ==============================================================================
FROM nginx:alpine AS runner

COPY --from=builder /app/dist /usr/share/nginx/html
COPY nginx.conf /etc/nginx/conf.d/default.conf

EXPOSE 80

HEALTHCHECK --interval=30s --timeout=5s --start-period=10s --retries=3 \
  CMD wget -q --spider http://127.0.0.1:80/ || exit 1

CMD ["nginx", "-g", "daemon off;"]
