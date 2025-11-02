const express = require('express');
const { MongoClient, ServerApiVersion, ObjectId } = require('mongodb');

const cors = require('cors');
const app = express();
const port = 3000;

//middleware
app.use(cors());
app.use(express.json());


const uri = "mongodb+srv://smartDbUser:YaCirTLGdRBApAI2@sohansdb.zvnqwhl.mongodb.net/?appName=SohansDB";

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

    app.get('/products/:id', async (req, res) => {
      const id = req.params.id;
      const query = {_id: new ObjectId(id)};
      const result = await productsCollection.findOne(query);
      res.send(result);
    })

    app.post('/products', async (req, res) => {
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

    //Bids api

    app.get('/bids', async (req, res) => {
      const email = req.query.email;
      const query = {}
      if (email) {
        query.buyer_email = email;
      }

      const cursor = bidsCollection.find(query);
      const result = await cursor.toArray();
      res.send(result);
    })

    app.get('/bids/:id', async (req, res) => {
      const id = req.params.id;
      const query = {_id: new ObjectId(id)};
      const result = await bidsCollection.findOne(query);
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