require('dotenv').config({quiet:true});
const express = require('express');
const mongoose = require('mongoose');
const cors = require('cors');
const jwt = require('jsonwebtoken');
const bcrypt = require('bcryptjs');
const Link = require('./models/Link');
const User = require('./models/User');
const app = express();
app.disable('x-powered-by');
app.use(cors({origin: process.env.CLIENT_ORIGIN || 'http://localhost:5173'}));
app.use(express.json({limit: '16kb'}));

function auth(req, res, next) {
  try {
    const {id} = jwt.verify(req.get('x-auth-token'), process.env.JWT_SECRET, {algorithms:['HS256']});
    if (!mongoose.isObjectIdOrHexString(id)) throw new Error();
    req.owner = id;
  } catch {
    return res.status(401).json({message:'Please sign in again.'});
  }
  next();
}

app.get('/', (_req,res) => res.send('LinkHub is running'));
for (const action of ['register','login']) {
  app.post('/api/auth/'+action, async (req,res) => {
    const {email,password} = req.body || {};
    if (typeof email !== 'string' || typeof password !== 'string' ||
        !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim()) || email.length > 254 || !password)
      return res.status(400).json({message:'Enter a valid email and password.'});
    // Keep the original email casing so existing accounts remain accessible.
    const address = email.trim();
    let user;
    if (action === 'register') {
      if (password.length < 6 || Buffer.byteLength(password)>72)
        return res.status(400).json({message:'Use at least 6 characters and at most 72 bytes.'});
      user = await User.create({email:address, password:await bcrypt.hash(password,10)});
    } else {
      user = await User.findOne({email:address});
      if (!user || !await bcrypt.compare(password,user.password))
        return res.status(401).json({message:'Invalid credentials.'});
    }
    const token = jwt.sign({id:user.id},process.env.JWT_SECRET,{expiresIn:'1h'});
    res.status(action==='register'?201:200).json({token,user:{id:user.id,email:user.email}});
  });
}

const links = express.Router();
app.use('/api/links',auth,links);
links.param('id',(req,res,next,id)=>{
  if (!mongoose.isObjectIdOrHexString(id)) return res.status(400).json({message:'Invalid bookmark ID.'});
  req.filter = {_id:id,userId:req.owner};
  next();
});
function validate(req,res,next) {
  const input=req.body || {};
  const fields={};
  for (const [key,max] of Object.entries({name:200,url:4096,category:100,color:7})) {
    if (input[key]===undefined && (req.method==='PUT' || ['category','color'].includes(key))) continue;
    if (typeof input[key]!=='string' || !input[key].trim() || input[key].trim().length>max)
      return res.status(400).json({message:'Invalid '+key+'.'});
    fields[key]=input[key].trim();
  }
  if (!Object.keys(fields).length || (fields.color && !/^#[0-9a-f]{6}$/i.test(fields.color)))
    return res.status(400).json({message:'Check the bookmark fields.'});
  if (fields.url) {
    const url=URL.parse(fields.url);
    if (!url || !['http:','https:'].includes(url.protocol))
      return res.status(400).json({message:'Use an HTTP or HTTPS URL.'});
    fields.url=url.href;
  }
  req.fields=fields;
  next();
}
links.get('/', async(req,res)=>res.json(await Link.find({userId:req.owner}).lean()));
links.post('/',validate,async(req,res)=>{
  res.status(201).json(await Link.create({...req.fields,userId:req.owner}));
});
links.put('/:id',validate,async(req,res)=>{
  const link=await Link.findOneAndUpdate(req.filter,{$set:req.fields},{returnDocument:'after',runValidators:true});
  if (!link) return res.status(404).json({message:'Bookmark not found.'});
  res.json(link);
});
links.delete('/:id',async(req,res)=>{
  const result=await Link.deleteOne(req.filter);
  if (!result.deletedCount) return res.status(404).json({message:'Bookmark not found.'});
  res.json({message:'Bookmark deleted.'});
});
app.use((err,req,res,next)=>{
  if (res.headersSent) return next(err);
  if (err.code===11000) return res.status(409).json({message:'Account already exists.'});
  if (err.status===400 || err.status===413) return res.status(err.status).json({message:'Invalid request body.'});
  res.status(500).json({message:'Server error.'});
});
async function start() {
  if (!process.env.MONGO_URI || !process.env.JWT_SECRET) throw new Error('Set MONGO_URI and JWT_SECRET.');
  await mongoose.connect(process.env.MONGO_URI);
  await Promise.all([User.init(),Link.init()]);
  app.listen(process.env.PORT || 5001,()=>console.log('LinkHub ready'));
}
if (require.main === module) start().catch(err=>{console.error('Startup failed:',err.name);process.exit(1);});
module.exports=app;
