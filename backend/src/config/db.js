const mongoose = require("mongoose");

// Fail fast instead of hanging a request for 10–30s when Atlas is unreachable
// or rejects the credentials.
mongoose.set("bufferTimeoutMS", 8000);

// One shared connection attempt. index.js calls connectDB() for the arena
// seed, the local server and every API request; without this, concurrent
// mongoose.connect() calls race each other on a cold start.
let connectionPromise = null;

const connectDB = async () => {
  const state = mongoose.connection.readyState; // 0 disconnected, 1 connected, 2 connecting, 3 disconnecting

  if (state === 1) {
    return;
  }

  if (!process.env.MONGO_URI) {
    throw new Error(
      "MONGO_URI is not set. Add it to backend/.env (see backend/.env.example).",
    );
  }

  // A promise that resolved earlier says nothing about now: on Vercel a frozen
  // function can thaw with its connection dropped. Only reuse the promise while
  // a connection attempt is actually in flight.
  if (state !== 2) {
    connectionPromise = null;
  }

  if (!connectionPromise) {
    connectionPromise = mongoose
      .connect(process.env.MONGO_URI, { serverSelectionTimeoutMS: 8000 })
      .then(() => {
        console.log("MongoDB connected");
      })
      .catch((error) => {
        // Allow the next request to retry instead of caching the failure.
        connectionPromise = null;
        console.error("Error connecting to MongoDB:", error.message);
        throw error;
      });
  }

  return connectionPromise;
};

module.exports = connectDB;
