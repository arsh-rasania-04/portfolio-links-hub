const db=require('./fixture');
const mongoose=require('mongoose');
async function run(){
  await db.open();
  try {
    const bookmarks=mongoose.connection.collection('links');
    const owners=Array.from({length:100},()=>new mongoose.Types.ObjectId());
    await bookmarks.insertMany(Array.from({length:10000},(_,i)=>({
      userId:owners[i%100],name:'Bookmark '+i,url:'https://example.org/'+i,category:'Saved'
    })));
    async function examine(){
      const {executionStats:s}=await bookmarks.find({userId:owners[0]}).explain('executionStats');
      if (s.nReturned!==100) throw new Error('Unexpected result count');
      return {returned:s.nReturned,documents:s.totalDocsExamined,keys:s.totalKeysExamined};
    }
    const before=await examine();
    await bookmarks.createIndex({userId:1});
    const after=await examine();
    console.table({before,after});
  } finally {await db.close()}
}
run().catch(e=>{console.error(e);process.exitCode=1});
