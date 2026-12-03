<<<<<<< HEAD
# FarmDirect: Farmer-to-Customer Marketplace with Customer-Funded Farming

React + Node.js (Express) + MongoDB.

## Features in this version
- **Accounts and roles**: farmer, customer, admin (JWT login)
- **Verification**: farmers submit an ID; an admin approves or rejects. Unverified farmers cannot list products or accept funded-farming requests. Verified badges are shown everywhere.
- **Marketplace**: farmers list products (price, quantity, minimum order, organic flag); customers search and filter; orders with a status tracker (placed, accepted, shipped, delivered); stock is reserved atomically.
- **Distance-based delivery**: fee = base fee + per-km rate x estimated road distance (straight-line distance x 1.3), from farmer and customer coordinates. Configure in `server/.env`.
- **Customer-funded farming**: customer posts a requirement, a verified farmer accepts, the customer pays an advance, the farmer posts progress updates with photos, marks harvest, the customer pays the balance plus delivery.
- **Ratings**: customers review a farmer after a delivered order or a completed funded request (one review each); the farmer's average rating updates.

## Not included yet
- **Real payments**: payments are simulated (a reference is generated). Real payments need a gateway such as Razorpay, with webhook verification and an escrow or refund policy.
- **Sample requests and bulk-order negotiation**, and farmer-customer chat.
- **Automatic ID validation**: the admin checks IDs by hand.

## Run it
Needs Node 18+ and MongoDB (local, or a free Atlas cluster).

```bash
# 1. Backend
cd server
cp .env.example .env        # set MONGO_URI and JWT_SECRET
npm install
npm run seed                # demo users and products
npm start                   # http://localhost:5000

# 2. Frontend (new terminal)
cd client
npm install
npm run dev                 # http://localhost:5173
```

Demo logins (from the seed):

| Role | Email | Password |
|---|---|---|
| Admin | admin@farmdirect.test | admin123 |
| Farmer (verified) | farmer@farmdirect.test | farmer123 |
| Customer | customer@farmdirect.test | customer123 |

## Try the funded-farming flow
1. Log in as the **customer**, open Funded Farming and post a requirement, e.g. 100 kg organic paddy at 40/kg.
2. Log in as the **farmer**, open the requirement and accept it.
3. Customer pays the advance.
4. Farmer posts updates (with a photo), then marks it harvested.
5. Customer pays the balance and leaves a review.

## Structure
```
server/  models/ (User, Product, Order, FundingRequest, Review)
         routes/ (auth, products, orders, funding, reviews, admin)
         middleware/auth.js  utils/delivery.js (distance and fee)
client/  src/pages/  src/components/ui.jsx  src/api.js  src/AuthContext.jsx
```

## Status
The code has been syntax-checked and the delivery calculation tested. It has **not been run end to end**, because the build environment blocked package installs and had no MongoDB. Expect to fix small issues on first run, and tell me what you see.
=======
# farm_direct
this project about farmar and customer direct service to support the farmars
>>>>>>> df2d876979492060ef4b28e0df8d36d842be36d8
