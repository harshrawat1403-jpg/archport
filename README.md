# Archport v2 — Portfolio Platform for Architects

A full-stack platform for architects to showcase work, connect, and collaborate.

## Tech Stack
- **Frontend:** HTML, CSS, Vanilla JS
- **Backend:** Node.js + Express
- **Database:** MongoDB (Mongoose)
- **Auth:** JWT + bcrypt
- **File Upload:** Multer

## Setup

### 1. Prerequisites
- Node.js (v16+)
- MongoDB running locally

### 2. Install & Run
```bash
npm install
node server.js
```

Open → http://localhost:3000

### 3. MongoDB
Make sure MongoDB is running before starting the server:
- **Mac/Linux:** `mongod`
- **Windows:** Start MongoDB from Services, or run `mongod` in a separate terminal

## Folder Structure
```
archport/
├── public/
│   ├── index.html        # Home / landing page
│   ├── login.html        # Login & signup
│   ├── portfolio.html    # Upload & manage your projects
│   ├── profile.html      # Public user profile
│   ├── explore.html      # Search & browse all projects
│   ├── project.html      # Standalone shareable project page
│   ├── groups.html       # Community groups list
│   ├── group.html        # Individual group feed
│   ├── script.js         # Shared frontend JS
│   └── style.css         # Premium dark theme
├── uploads/              # Auto-created, stores uploaded files
├── server.js             # Express backend + all API routes
├── package.json
└── README.md
```

## Features
- JWT authentication (signup / login / persistent sessions)
- Project upload (PDF, image, DWG, ZIP, etc.)
- Like, comment, rate projects
- Follow / unfollow users
- Bookmark projects
- Community groups with feed posts
- Explore with search, tag filters, sort
- Shareable project links + WhatsApp share
- Trending section on homepage
- Dark premium UI (Clash Display + Satoshi fonts)
