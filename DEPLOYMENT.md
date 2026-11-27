# Deploy the backend to Render

This repository is the Node/Express API. The React frontend is deployed separately to Vercel.

## Render setup

Create a Render **Blueprint** from this repository so Render reads `render.yaml`. The blueprint configures a Node web service, `npm ci`, `npm start`, and `/health` health checks. Alternatively, create a Web Service manually with those same build, start, and health-check settings.

Set these values in the Render service environment after creating it:

- `MONGODB_URI`: MongoDB Atlas connection string, including the database name, for example `mongodb+srv://USER:PASSWORD@CLUSTER/face_attendance?retryWrites=true&w=majority`.
- `JWT_SECRET`: a long, random secret. Generate a unique value for production; do not reuse the sample secret.
- `CLIENT_URL`: the exact Vercel production origin, such as `https://your-project.vercel.app` (no trailing slash). For multiple allowed origins, separate them with commas.
- `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, and `CLOUDINARY_API_SECRET`: credentials from your Cloudinary account.

The Blueprint marks sensitive and deployment-specific values as `sync: false`, so provide them in Render's environment settings. Render supplies `PORT` automatically. Do not commit real credentials or upload a `.env` file.

## MongoDB Atlas

Create a database user and allow network access from Render. Atlas commonly uses `0.0.0.0/0` for hosts with changing outbound IPs; use a database user with a strong password and restrict database permissions.

After deploy, verify `https://YOUR-RENDER-SERVICE.onrender.com/health` returns `{"status":"ok"}`. Then set the frontend's `VITE_API_URL` to `https://YOUR-RENDER-SERVICE.onrender.com/api` and redeploy the Vercel project. Update `CLIENT_URL` if the Vercel domain changes.
