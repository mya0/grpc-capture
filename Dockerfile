ARG NODE_VERSION=22
FROM node:${NODE_VERSION}-alpine

WORKDIR /app

COPY package*.json ./

RUN npm ci --only=production

COPY . .

RUN npm run build

EXPOSE 50051 3000

CMD ["npm", "run", "start:prod"]