const mongoose = require('mongoose');
const {randomUUID} = require('node:crypto');
exports.open = async () => {
  const uri=process.env.TEST_MONGO_URI || 'mongodb://127.0.0.1:27017';
  if (!/^mongodb:\/\/(127\.0\.0\.1|localhost)(:\d+)?\/?$/.test(uri))
    throw new Error('Use a local MongoDB URL without a database path.');
  await mongoose.connect(uri,{dbName:'linkhub_fixture_'+randomUUID(),serverSelectionTimeoutMS:5000});
};
exports.close = async () => {
  if (mongoose.connection.name?.startsWith('linkhub_fixture_')) await mongoose.connection.dropDatabase();
  await mongoose.disconnect();
};
