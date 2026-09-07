FROM node:22-alpine
WORKDIR /app
COPY stdio-server ./stdio-server
USER node
CMD ["node", "stdio-server/index.mjs"]
