# ==========================================
# Stage 1: Build Frontend (React + Vite)
# ==========================================
FROM node:20-bookworm-slim AS frontend-builder

WORKDIR /app/frontend

COPY frontend/package*.json ./
RUN npm ci

COPY frontend/ ./
RUN npm run build

# ==========================================
# Stage 2: Build Rust Backend (with embedded frontend/dist)
# ==========================================
FROM rust:1-bookworm AS backend-builder

RUN apt-get update && apt-get install -y --no-install-recommends \
    pkg-config \
    libssl-dev \
    libgtk-3-dev \
    && rm -rf /var/lib/apt/lists/*

WORKDIR /app/backend-rust

# Copy frontend dist so rust-embed (#[folder = "../frontend/dist/"]) bundles it
COPY --from=frontend-builder /app/frontend/dist /app/frontend/dist

COPY backend-rust/ ./
RUN cargo build --release --bin backend-rust

# ==========================================
# Stage 3: Minimal Runtime Image (Hugging Face Spaces / Docker)
# ==========================================
FROM debian:bookworm-slim

RUN apt-get update && apt-get install -y --no-install-recommends \
    ca-certificates \
    libssl3 \
    libgtk-3-0 \
    tzdata \
    && ln -snf /usr/share/zoneinfo/Asia/Ho_Chi_Minh /etc/localtime \
    && echo "Asia/Ho_Chi_Minh" > /etc/timezone \
    && rm -rf /var/lib/apt/lists/*

WORKDIR /app

COPY --from=backend-builder /app/backend-rust/target/release/backend-rust /app/backend-rust

# Hugging Face Spaces runs as non-root user (UID 1000), ensure data dir is writable
RUN mkdir -p /app/data/uploads /app/data/backups /app/data/tts_cache \
    && chmod -R 777 /app/data

ENV TZ=Asia/Ho_Chi_Minh
ENV LYANG_DATA_DIR=/app/data
ENV HOST=0.0.0.0
ENV PORT=7860
ENV RUST_LOG=backend_rust=info,tower_http=info

EXPOSE 7860

CMD ["/app/backend-rust"]

