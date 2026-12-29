# Veritas AI News

Veritas AI collects reports from news sites and public organizations, compares them, and uses a computer program to write news stories. Each story links to the reports it used.

The program can make mistakes. Check the original reports before relying on an important claim.

## What the site does

- Checks news sites for new reports every 15 minutes by default.
- Writes stories when it finds new reports.
- Shows links to the reports used for each story.
- Lets readers ask questions about a story. Answers use that story only and may be wrong.

## Put the site online

The site has two parts. Set them up on Render and Vercel.

1. **News service on Render**
   - Use the `backend/` folder.
   - Add `GROQ_API_KEY` in the service settings. Get a key from [console.groq.com/keys](https://console.groq.com/keys).
   - You can set `NEWS_REFRESH_INTERVAL_SECONDS` to change how often news sites are checked. The default is 900 seconds, or 15 minutes.
   - If your Render plan stops the service when it is idle, set up a regular visit to `/health`. The service cannot check for news while it is stopped.

2. **Website on Vercel**
   - Use the `frontend/` folder.
   - Set `NEXT_PUBLIC_API_BASE` to your Render service address, such as `https://your-render-app.onrender.com`.
   - The website looks for new stories every minute.

## Run the site on your computer

1. Start the news service:
   ```bash
   cd backend
   python -m pip install -r requirements.txt
   # Add GROQ_API_KEY=your_key to a .env file
   uvicorn main:app --reload --host 0.0.0.0 --port 8000
   ```

2. Start the website in a second terminal:
   ```bash
   cd frontend
   npm install
   npm run dev
   ```

Open `http://localhost:3000` to view the site.
