# Library Management System (LMS)

## Tech Stack
- **Backend**: Node.js + Express.js
- **Database**: MongoDB via Mongoose
- **Auth**: JWT + RBAC
- **Frontend**: EJS Templating Engine

## Directory Structure
```
lms/
├── server.js                   # Entry point
├── config/
│   └── db.js                   # MongoDB connection
├── models/
│   ├── User.js
│   ├── Book.js
│   ├── Member.js
│   └── Transaction.js
├── middleware/
│   ├── authMiddleware.js
│   └── roleMiddleware.js
├── routes/
│   ├── authRoutes.js
│   ├── bookRoutes.js
│   ├── transactionRoutes.js
│   └── searchRoutes.js
├── controllers/
│   ├── authController.js
│   ├── bookController.js
│   ├── transactionController.js
│   └── searchController.js
├── views/
│   ├── login.ejs
│   ├── patron_view.ejs
│   └── librarian_dashboard.ejs
├── public/
│   └── css/
│       └── style.css
├── .env.example
└── package.json
```

## Setup
1. `npm install`
2. Copy `.env.example` to `.env` and fill values
3. `npm start`
