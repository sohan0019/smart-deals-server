const express = require('express');
const { MongoClient, ServerApiVersion, ObjectId } = require('mongodb');

const cors = require('cors');
const app = express();
const port = 3000;
require('dotenv').config()

const jwt = require('jsonwebtoken');
const admin = require("firebase-admin");

const serviceAccount = require("./smart-deeals-firebase-admin-key.json");
const { UserInfo } = require('firebase-admin/auth');

admin.initializeApp({
  credential: admin.credential.cert(serviceAccount)
});


//middleware
app.use(cors());
app.use(express.json());

const logger = (req, res, next) => {
  console.log('Logging info');
  next();
}

const verifyFirebaseToken = async (req, res, next) => {
  // console.log('In the verified middleware', req.headers.authorization);
  if(!req.headers.authorization){
    return res.status(401).send({message: 'Unauthorized Access'});
  }

  const token = req.headers.authorization.split(' ')[1];
  console.log(token);

  if(!token){
    return res.send(401).send({message: 'Unauthorized Access'});
  }

  //Verify Token
  try{
    const userInfo = await admin.auth().verifyIdToken(token);
    req.token_email = userInfo.email;
    console.log('After token verification', userInfo);
    next();
  }
  catch{
    console.log("Invalid Token");
    return res.send(401).send({message: 'Unauthorized Access'});
  }

}

const verifyJWTToken = (req, res, next) => {
  // console.log('In middlewire', req.headers);
  const authorization = req.headers.authorization;
  if(!authorization){
    return res.status(401).send({message: 'Unauthorized Access not authorized'});
  }

  const token = authorization.split(' ')[1];
  console.log(token);

  if(!token){
    return res.status(401).send({message: 'Unauthorized Access no token'});
  }

  //Put it in the right place
  jwt.verify(token, process.env.JWT_SECRET, (err, decoded) => {
    if(err) {
      return res.status(401).send({message: 'Unauthorized Access'});
    }
    console.log('After decoded', decoded);
    req.token_email = decoded.email;
    next();
  })
}

// console.log(process.env);
// const uri = "mongodb+srv://smartDbUser:YaCirTLGdRBApAI2@sohansdb.zvnqwhl.mongodb.net/?appName=SohansDB";

const uri = `mongodb+srv://${process.env.DB_USER}:${process.env.DB_PASS}@sohansdb.zvnqwhl.mongodb.net/?appName=SohansDB`;

const client = new MongoClient(uri, {
  serverApi: {
    version: ServerApiVersion.v1,
    strict: true,
    deprecationErrors: true,
  }
});


app.get('/', (req, res) => {
  res.send('Smart server is running.');
})

async function run () {
  try{
    await client.connect();

    const db = client.db('smart_db');
    const productsCollection = db.collection('products');
    const bidsCollection = db.collection('bids');
    const usersCollection = db.collection('users');


    //JWT related APIS
    app.post('/getToken', (req, res) => {
      const loggedUser = req.body;
      const token = jwt.sign(loggedUser, process.env.JWT_SECRET, {expiresIn: '1h'})
      res.send({token: token})
    })


    //Users API
    app.post('/users', async (req, res) => {
      const newUser = req.body;

      const email = req.body.email;
      const query = {email: email};
      const existingUser = await usersCollection.findOne(query);
      if (existingUser) {
        res.send({message: 'User Already Exist.'});
      } else {
         const result = await usersCollection.insertOne(newUser);
        res.send(result);
      }
    })

    //Products APIs
    app.get('/products', async (req, res) => {
      // const projectFileds = {title: 1, price_min: 1, price_max: 1, image: 1}
      // const cursor = productsCollection.find().sort({price_min: -1}).limit(5).project(projectFileds);

      const email = req.query.email;
      const query ={};
      if(email) {
        query.email = email;
      }

      const cursor = productsCollection.find(query);
      const result = await cursor.toArray();
      res.send(result);
    })

    app.get('/latest-products', async (req, res) => {
      const cursor = productsCollection.find().sort({created_at: -1}).limit(6);
      const result = await cursor.toArray();
      res.send(result);
    })

    app.get('/productDetails/:id', async (req, res) => {
      const id = req.params.id;
      const query = {_id: new ObjectId(id)};
      const result = await productsCollection.findOne(query);
      res.send(result);
    }) 

    app.post('/products', verifyFirebaseToken, async (req, res) => {
      console.log('Headers in the post', req.headers);
      const newProduct = req.body;
      const result = await productsCollection.insertOne(newProduct);
      res.send(result);
    })
 
    app.patch('/products/:id', async (req, res) => {
      const id = req.params.id;
      const updatedProduct = req.body;
      const query = {_id: new ObjectId(id)};
      const update = {
        $set: {
          name: updatedProduct.name,
          price: updatedProduct.price,
        }
      }
      const result = await productsCollection.updateOne(query, update);
      res.send(result);
    })

    app.delete('/products/:id', async (req, res) => {
      const id = req.params.id;
      const query = {_id: new ObjectId(id)};
      const result = await productsCollection.deleteOne(query);
      res.send(result);
    })

    //Bids api with firebase token verify

    app.get('/bids', logger, verifyFirebaseToken, async (req, res) => {
      console.log('headers', req);
      const email = req.query.email;
      const query = {}
      if (email) {
        if(email !== req.token_email){
          return res.status(403).send({message: "Forbidden Access"})
        }

        query.buyer_email = email;
      }

      const cursor = bidsCollection.find(query);
      const result = await cursor.toArray();
      res.send(result);
    })

    // app.get('/bids', verifyJWTToken, async(req, res) => {
    //   console.log('Headers', req.headers);
    //   const email = req.query.email;
    //   const query = {};
    //   if(email) {
    //     query.buyer_email = email;
    //   }

    //   //verify user have access to see the data 
    //   if(email !== req.token_email) {
    //     return res.status(403).send({message: 'Forbidden access'})
    //   }

    //   const cursor = bidsCollection.find(query);
    //   const result = await cursor.toArray();
    //   res.send(result);
    // })

    app.get('/bids/:id', async (req, res) => {
      const id = req.params.id;
      const query = {_id: new ObjectId(id)};
      const result = await bidsCollection.findOne(query);
      res.send(result); 
    })

    app.get('/products/bids/:productId', verifyFirebaseToken,  async (req, res) => {
      const productId = req.params.productId;
      const query = {product: productId};
      const cursor = bidsCollection.find(query).sort({bid_price: 1})
      const result = await cursor.toArray();
      res.send(result);
    })

    app.post('/bids', async (req, res) => {
      const newBid = req.body;
      const result = await bidsCollection.insertOne(newBid);
      res.send(result);
    })

    app.delete('/bids/:id', async (req, res) => {
      const id = req.params.id;
      const query = {_id: new ObjectId(id)};
      const result = await bidsCollection.deleteOne(query);
      res.send(result);
    })


    await client.db("admin").command({ ping: 1 });
    console.log("Pinged your deployment. You successfully connected to MongoDB!");
  } 
  finally{

  }
}

run().catch(console.dir);

app.listen(port, ()=> {
  console.log(`Smart server is running on port: ${port}`);
})

// client.connect()
//   .then(() => {
//     app.listen(port, () => {
//       console.log(`Smart server is running now on port: ${port}`);
//     })
//   })
//   .catch(console.dir);