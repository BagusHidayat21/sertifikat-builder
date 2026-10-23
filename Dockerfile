# Install dependencies
FROM node:24-slim AS deps
WORKDIR /app

COPY package*.json ./
RUN npm install

# Build the app
FROM node:24-slim AS builder
WORKDIR /app

COPY . .
COPY --from=deps /app/node_modules ./node_modules

RUN npm run build

# Run the app
FROM node:24-slim AS runner
WORKDIR /app

ENV NODE_ENV=production
ENV PORT=3019

COPY --from=builder /app ./

EXPOSE 3019

CMD ["npm", "start"]
