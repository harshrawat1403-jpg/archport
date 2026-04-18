// ═══════════════════════════════════════════════════════
//  Archport v2 – server.js

require("dotenv").config();
// ═══════════════════════════════════════════════════════
const express  = require("express");
const mongoose = require("mongoose");
const multer   = require("multer");
const bcrypt   = require("bcryptjs");
const jwt      = require("jsonwebtoken");
const path     = require("path");
const fs       = require("fs");

const app  = express();
const PORT = 3000;
const JWT_SECRET = "archport_jwt_secret_change_in_production";

const uploadsDir = path.join(__dirname, "uploads");
const avatarsDir = path.join(__dirname, "uploads", "avatars");
[uploadsDir, avatarsDir].forEach(d => { if (!fs.existsSync(d)) fs.mkdirSync(d, { recursive: true }); });

mongoose.connect(process.env.MONGO_URI)
.then(() => console.log("✅ MongoDB Connected"))
.catch(e => console.error("❌ MongoDB:", e));

// ── Schemas ─────────────────────────────────────────────
const userSchema = new mongoose.Schema({
  name:      { type: String, required: true, trim: true },
  email:     { type: String, required: true, unique: true, lowercase: true, trim: true },
  password:  { type: String, required: true },
  bio:       { type: String, default: "" },
  avatar:    { type: String, default: "" },
  location:  { type: String, default: "" },
  website:   { type: String, default: "" },
  followers: [{ type: mongoose.Schema.Types.ObjectId, ref: "User" }],
  following: [{ type: mongoose.Schema.Types.ObjectId, ref: "User" }],
  bookmarks: [{ type: mongoose.Schema.Types.ObjectId, ref: "Project" }],
  createdAt: { type: Date, default: Date.now },
});
const User = mongoose.model("User", userSchema);

const commentSchema = new mongoose.Schema({
  user:       { type: mongoose.Schema.Types.ObjectId, ref: "User" },
  userName:   { type: String, required: true },
  userAvatar: { type: String, default: "" },
  text:       { type: String, required: true },
  createdAt:  { type: Date, default: Date.now },
});

const ratingSchema = new mongoose.Schema({
  user:  { type: mongoose.Schema.Types.ObjectId, ref: "User" },
  value: { type: Number, min: 1, max: 5 },
});

const projectSchema = new mongoose.Schema({
  title:        { type: String, required: true, trim: true },
  description:  { type: String, default: "" },
  tags:         [{ type: String }],
  workNotes:    { type: String, default: "" },
  author:       { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
  authorName:   { type: String, required: true },
  filename:     { type: String, required: true },
  originalName: { type: String, required: true },
  mimetype:     { type: String, required: true },
  likes:        [{ type: mongoose.Schema.Types.ObjectId, ref: "User" }],
  comments:     [commentSchema],
  ratings:      [ratingSchema],
  views:        { type: Number, default: 0 },
  createdAt:    { type: Date, default: Date.now },
});
const Project = mongoose.model("Project", projectSchema);

const groupSchema = new mongoose.Schema({
  name:        { type: String, required: true, trim: true },
  description: { type: String, default: "" },
  creator:     { type: mongoose.Schema.Types.ObjectId, ref: "User" },
  members:     [{ type: mongoose.Schema.Types.ObjectId, ref: "User" }],
  posts: [{
    user:       { type: mongoose.Schema.Types.ObjectId, ref: "User" },
    userName:   String,
    userAvatar: String,
    text:       String,
    createdAt:  { type: Date, default: Date.now },
  }],
  createdAt: { type: Date, default: Date.now },
});
const Group = mongoose.model("Group", groupSchema);

// ── Multer ──────────────────────────────────────────────
const makeStorage = dest => multer.diskStorage({
  destination: (_, __, cb) => cb(null, dest),
  filename:    (_, f, cb)  => cb(null, Date.now() + "-" + Math.round(Math.random()*1e9) + path.extname(f.originalname)),
});
const uploadFile   = multer({ storage: makeStorage(uploadsDir), limits: { fileSize: 50*1024*1024 } });
const uploadAvatar = multer({ storage: makeStorage(avatarsDir), limits: { fileSize: 5*1024*1024 } });

// ── Middleware ──────────────────────────────────────────
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(express.static(path.join(__dirname, "public")));
app.use("/uploads", express.static(uploadsDir));

function auth(req, res, next) {
  const h = req.headers.authorization;
  if (!h || !h.startsWith("Bearer ")) return res.status(401).json({ error: "Unauthorized" });
  try { req.user = jwt.verify(h.slice(7), JWT_SECRET); next(); }
  catch { res.status(401).json({ error: "Invalid token" }); }
}
function optAuth(req, res, next) {
  const h = req.headers.authorization;
  if (h && h.startsWith("Bearer ")) try { req.user = jwt.verify(h.slice(7), JWT_SECRET); } catch {}
  next();
}

function enrich(p, uid) {
  const likes = Array.isArray(p.likes) ? p.likes : [];
  const ratings = Array.isArray(p.ratings) ? p.ratings : [];
  return {
    ...p,
    likeCount:  likes.length,
    avgRating:  ratings.length ? (ratings.reduce((s,r)=>s+r.value,0)/ratings.length).toFixed(1) : "0",
    userLiked:  uid ? likes.some(id => id.toString() === uid) : false,
    userRating: uid ? (ratings.find(r => r.user && r.user.toString()===uid)?.value || 0) : 0,
  };
}

// ── Auth Routes ─────────────────────────────────────────
app.post("/signup", async (req, res) => {
  try {
    const { name, email, password } = req.body;
    if (!name || !email || !password) return res.status(400).json({ error: "All fields required." });
    if (password.length < 6) return res.status(400).json({ error: "Password must be 6+ characters." });
    if (await User.findOne({ email })) return res.status(409).json({ error: "Email already registered." });
    const hashed = await bcrypt.hash(password, 10);
    const user = await User.create({ name: name.trim(), email, password: hashed });
    const token = jwt.sign({ id: user._id, name: user.name, email: user.email }, JWT_SECRET, { expiresIn: "30d" });
    res.status(201).json({ token, user: { _id: user._id, name: user.name, email: user.email, avatar: user.avatar } });
  } catch(e) { console.error(e); res.status(500).json({ error: "Server error." }); }
});

app.post("/login", async (req, res) => {
  try {
    const { email, password } = req.body;
    if (!email || !password) return res.status(400).json({ error: "Email and password required." });
    const user = await User.findOne({ email });
    if (!user || !(await bcrypt.compare(password, user.password)))
      return res.status(401).json({ error: "Invalid credentials." });
    const token = jwt.sign({ id: user._id, name: user.name, email: user.email }, JWT_SECRET, { expiresIn: "30d" });
    res.json({ token, user: { _id: user._id, name: user.name, email: user.email, avatar: user.avatar } });
  } catch(e) { console.error(e); res.status(500).json({ error: "Server error." }); }
});

app.get("/me", auth, async (req, res) => {
  try {
    const user = await User.findById(req.user.id).select("-password");
    if (!user) return res.status(404).json({ error: "User not found." });
    res.json(user);
  } catch(e) { res.status(500).json({ error: "Server error." }); }
});

// ── User Routes ─────────────────────────────────────────
app.get("/users/:id", async (req, res) => {
  try {
    const user = await User.findById(req.params.id).select("-password -email");
    if (!user) return res.status(404).json({ error: "User not found." });
    const projects = await Project.find({ author: user._id }).sort({ createdAt: -1 }).lean();
    res.json({ user, projects: projects.map(p => enrich(p, null)) });
  } catch(e) { res.status(500).json({ error: "Server error." }); }
});

app.patch("/users/me", auth, uploadAvatar.single("avatar"), async (req, res) => {
  try {
    const { name, bio, location, website } = req.body;
    const update = {};
    if (name)               update.name     = name.trim();
    if (bio      !== undefined) update.bio      = bio;
    if (location !== undefined) update.location = location;
    if (website  !== undefined) update.website  = website;
    if (req.file) update.avatar = "avatars/" + req.file.filename;
    const user = await User.findByIdAndUpdate(req.user.id, update, { new: true }).select("-password");
    res.json(user);
  } catch(e) { console.error(e); res.status(500).json({ error: "Server error." }); }
});

app.post("/follow/:id", auth, async (req, res) => {
  try {
    if (req.params.id === req.user.id) return res.status(400).json({ error: "Cannot follow yourself." });
    const target = await User.findById(req.params.id);
    const me     = await User.findById(req.user.id);
    if (!target) return res.status(404).json({ error: "User not found." });
    const isFollowing = me.following.map(x=>x.toString()).includes(req.params.id);
    if (isFollowing) { me.following.pull(target._id); target.followers.pull(me._id); }
    else             { me.following.addToSet(target._id); target.followers.addToSet(me._id); }
    await me.save(); await target.save();
    res.json({ following: !isFollowing, followersCount: target.followers.length });
  } catch(e) { console.error(e); res.status(500).json({ error: "Server error." }); }
});

// ── Project Routes ──────────────────────────────────────
app.post("/projects", auth, uploadFile.single("projectFile"), async (req, res) => {
  try {
    const { title, description, tags, workNotes } = req.body;
    if (!title || !req.file) return res.status(400).json({ error: "Title and file required." });
    const tagArr = tags ? tags.split(",").map(t=>t.trim()).filter(Boolean) : [];
    const project = await Project.create({
      title: title.trim(), description: description||"", tags: tagArr, workNotes: workNotes||"",
      author: req.user.id, authorName: req.user.name,
      filename: req.file.filename, originalName: req.file.originalname, mimetype: req.file.mimetype,
    });
    res.status(201).json({ message: "Uploaded!", project });
  } catch(e) { console.error(e); res.status(500).json({ error: "Server error." }); }
});

app.get("/projects", optAuth, async (req, res) => {
  try {
    const { q, tag, sort, author } = req.query;
    const filter = {};
    if (author) filter.author = author;
    if (tag)    filter.tags   = tag;
    if (q)      filter.$or    = [
      { title:      { $regex: q, $options:"i" } },
      { description:{ $regex: q, $options:"i" } },
      { tags:       { $regex: q, $options:"i" } },
      { authorName: { $regex: q, $options:"i" } },
    ];
    let projects = await Project.find(filter).sort({ createdAt: -1 }).lean();
    if (sort === "liked")  projects.sort((a,b) => b.likes.length - a.likes.length);
    if (sort === "rated")  projects.sort((a,b) => {
      const avg = p => p.ratings.length ? p.ratings.reduce((s,r)=>s+r.value,0)/p.ratings.length : 0;
      return avg(b)-avg(a);
    });
    res.json(projects.map(p => enrich(p, req.user?.id)));
  } catch(e) { console.error(e); res.status(500).json({ error: "Server error." }); }
});

app.get("/projects/:id", optAuth, async (req, res) => {
  try {
    const project = await Project.findByIdAndUpdate(req.params.id, { $inc: { views:1 } }, { new:true }).lean();
    if (!project) return res.status(404).json({ error: "Not found." });
    res.json(enrich(project, req.user?.id));
  } catch(e) { res.status(500).json({ error: "Server error." }); }
});

app.delete("/projects/:id", auth, async (req, res) => {
  try {
    const project = await Project.findOne({ _id: req.params.id, author: req.user.id });
    if (!project) return res.status(404).json({ error: "Not found or not your project." });
    const fp = path.join(uploadsDir, project.filename);
    if (fs.existsSync(fp)) fs.unlinkSync(fp);
    await project.deleteOne();
    res.json({ message: "Deleted." });
  } catch(e) { res.status(500).json({ error: "Server error." }); }
});

app.post("/projects/:id/like", auth, async (req, res) => {
  try {
    const project = await Project.findById(req.params.id);
    if (!project) return res.status(404).json({ error: "Not found." });
    const liked = project.likes.map(x=>x.toString()).includes(req.user.id);
    liked ? project.likes.pull(req.user.id) : project.likes.addToSet(req.user.id);
    await project.save();
    res.json({ liked: !liked, likeCount: project.likes.length });
  } catch(e) { res.status(500).json({ error: "Server error." }); }
});

app.post("/projects/:id/comment", auth, async (req, res) => {
  try {
    const { text } = req.body;
    if (!text || !text.trim()) return res.status(400).json({ error: "Comment text required." });
    const user    = await User.findById(req.user.id).select("avatar");
    const project = await Project.findById(req.params.id);
    if (!project) return res.status(404).json({ error: "Not found." });
    project.comments.push({ user: req.user.id, userName: req.user.name, userAvatar: user?.avatar||"", text: text.trim() });
    await project.save();
    res.status(201).json(project.comments[project.comments.length-1]);
  } catch(e) { res.status(500).json({ error: "Server error." }); }
});

app.post("/projects/:id/rate", auth, async (req, res) => {
  try {
    const value = parseInt(req.body.value);
    if (!value || value<1||value>5) return res.status(400).json({ error: "Rating 1-5 required." });
    const project = await Project.findById(req.params.id);
    if (!project) return res.status(404).json({ error: "Not found." });
    const existing = project.ratings.find(r => r.user && r.user.toString()===req.user.id);
    if (existing) existing.value = value;
    else project.ratings.push({ user: req.user.id, value });
    await project.save();
    const avg = (project.ratings.reduce((s,r)=>s+r.value,0)/project.ratings.length).toFixed(1);
    res.json({ avgRating: avg, userRating: value });
  } catch(e) { res.status(500).json({ error: "Server error." }); }
});

app.post("/projects/:id/bookmark", auth, async (req, res) => {
  try {
    const user = await User.findById(req.user.id);
    const bookmarked = user.bookmarks.map(x=>x.toString()).includes(req.params.id);
    bookmarked ? user.bookmarks.pull(req.params.id) : user.bookmarks.addToSet(req.params.id);
    await user.save();
    res.json({ bookmarked: !bookmarked });
  } catch(e) { res.status(500).json({ error: "Server error." }); }
});

app.get("/bookmarks", auth, async (req, res) => {
  try {
    const user = await User.findById(req.user.id).populate("bookmarks");
    res.json((user.bookmarks||[]).map(p => p.toObject ? enrich(p.toObject(),req.user.id) : p));
  } catch(e) { res.status(500).json({ error: "Server error." }); }
});

app.get("/trending", async (req, res) => {
  try {
    const projects = await Project.find().lean();
    projects.sort((a,b) => (b.likes.length + b.views) - (a.likes.length + a.views));
    res.json(projects.slice(0,6).map(p => enrich(p,null)));
  } catch(e) { res.status(500).json({ error: "Server error." }); }
});

// ── Group Routes ────────────────────────────────────────
app.get("/groups", async (req, res) => {
  try {
    const groups = await Group.find().sort({ createdAt:-1 }).lean();
    res.json(groups.map(g => ({ ...g, memberCount: g.members.length, postCount: g.posts.length })));
  } catch(e) { res.status(500).json({ error: "Server error." }); }
});

app.post("/groups", auth, async (req, res) => {
  try {
    const { name, description } = req.body;
    if (!name) return res.status(400).json({ error: "Group name required." });
    const group = await Group.create({ name: name.trim(), description: description||"", creator: req.user.id, members: [req.user.id] });
    res.status(201).json(group);
  } catch(e) { res.status(500).json({ error: "Server error." }); }
});

app.get("/groups/:id", optAuth, async (req, res) => {
  try {
    const group = await Group.findById(req.params.id);
    if (!group) return res.status(404).json({ error: "Not found." });
    res.json({ ...group.toJSON(), isMember: req.user ? group.members.map(x=>x.toString()).includes(req.user.id) : false });
  } catch(e) { res.status(500).json({ error: "Server error." }); }
});

app.post("/groups/:id/join", auth, async (req, res) => {
  try {
    const group = await Group.findById(req.params.id);
    if (!group) return res.status(404).json({ error: "Not found." });
    const isMember = group.members.map(x=>x.toString()).includes(req.user.id);
    isMember ? group.members.pull(req.user.id) : group.members.addToSet(req.user.id);
    await group.save();
    res.json({ isMember: !isMember, memberCount: group.members.length });
  } catch(e) { res.status(500).json({ error: "Server error." }); }
});

app.post("/groups/:id/post", auth, async (req, res) => {
  try {
    const { text } = req.body;
    if (!text||!text.trim()) return res.status(400).json({ error: "Text required." });
    const user  = await User.findById(req.user.id).select("avatar");
    const group = await Group.findById(req.params.id);
    if (!group) return res.status(404).json({ error: "Not found." });
    if (!group.members.map(x=>x.toString()).includes(req.user.id))
      return res.status(403).json({ error: "Join group first." });
    group.posts.push({ user: req.user.id, userName: req.user.name, userAvatar: user?.avatar||"", text: text.trim() });
    await group.save();
    res.status(201).json(group.posts[group.posts.length-1]);
  } catch(e) { res.status(500).json({ error: "Server error." }); }
});

app.listen(PORT, () => console.log("🚀 Archport v2 → http://localhost:"+PORT));
