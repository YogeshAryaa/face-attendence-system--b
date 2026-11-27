import mongoose from 'mongoose';

const connectDB = async () => {
  if (!process.env.MONGODB_URI) throw new Error('MONGODB_URI is not defined');
  mongoose.set('strictQuery', true);
  await mongoose.connect(process.env.MONGODB_URI, { autoIndex: true });

  // Remove unique indexes left by older schemas. The current models use
  // `employee` and `employeeId` is no longer a User field; stale indexes on
  // those fields can reject valid employee or attendance records.
  const legacyIndexes = [
    { collection: 'users', matches: (index) => index.key?.employeeId === 1 },
    {
      collection: 'attendances',
      matches: (index) => index.key?.userId === 1 && index.key?.date === 1,
    },
  ];
  for (const legacy of legacyIndexes) {
    const collection = mongoose.connection.collection(legacy.collection);
    try {
      const indexes = await collection.indexes();
      const obsolete = indexes.filter((index) => index.unique && legacy.matches(index));
      for (const index of obsolete) {
        await collection.dropIndex(index.name);
        console.log(`[db] removed obsolete ${legacy.collection}.${index.name} unique index`);
      }
    } catch (err) {
      // Fresh databases may not have created these collections yet.
      if (err.code !== 26 && err.codeName !== 'NamespaceNotFound') throw err;
    }
  }

  console.log(`[db] MongoDB connected: ${mongoose.connection.host}`);
};

export default connectDB;
