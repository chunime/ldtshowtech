FROM node:20-alpine
WORKDIR /app

# Copy package files and install dependencies
COPY package*.json ./
RUN apk add --no-cache python3 make g++ && npm install --production

# Copy all source files
COPY . .

# Grant permissions for database and uploads directory
# Note: we use mkdir -p to ensure directories exist before chmod
RUN mkdir -p ./db ./public/uploads && \
    chmod -R 777 ./db && \
    chmod -R 777 ./public/uploads

EXPOSE 3000

CMD ["npm", "start"]
