# Start from an official Node.js runtime image.
FROM node:22-alpine

# Use /app as the working directory inside the image.
WORKDIR /app

# Copy package metadata first so dependency installation can be cached.
COPY package*.json ./

# Install the application's dependencies.
RUN npm install

# Copy the application source code.
COPY . .

# Document the port used by the Express application.
EXPOSE 3000

# Start the Node.js server when a container starts.
CMD ["node", "server.js"]
