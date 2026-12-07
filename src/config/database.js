const mongoose = require('mongoose');

/**
 * Connects to MongoDB using Mongoose and logs connection status.
 * Exits the process on initial connection failure so orchestration fails fast.
 */
const connectDatabase = async () => {
  const mongoUri = process.env.MONGO_URI || process.env.MONGO_URL;

  if (!mongoUri) {
    throw new Error('MONGO_URI (or MONGO_URL) environment variable is required');
  }

  const connection = await mongoose.connect(mongoUri, {
    autoIndex: true,
    serverSelectionTimeoutMS: 10000,
  });

  console.log(`MongoDB connected: ${connection.connection.host}/${connection.connection.name}`);
  return connection;
};

module.exports = connectDatabase;
